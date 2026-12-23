// =========================================================
// PHILLIZ — BEAUTY FILTER for the try-on
// Smooths the skin (face only, not eyes / brows / lips) and adds soft,
// warm light. Runs on the graphics chip. The frame is drawn on top after,
// so it stays sharp.
//   Beauty.apply(sourceCanvas, lm68, strength 0..1)  -> canvas to draw
// =========================================================
'use strict';

var Beauty = (function () {
  var gl = null, cv = null, prog = null, texSrc = null, texMask = null, ok = null;
  var mask = document.createElement('canvas'), mg = mask.getContext('2d');
  var MW = 256;                                  // mask is drawn small and stretched (it is soft anyway)

  var VS = 'attribute vec2 p; varying vec2 uv; void main(){ uv = vec2(p.x * .5 + .5, .5 - p.y * .5); gl_Position = vec4(p, 0., 1.); }';
  var FS = [
    'precision mediump float;',
    'varying vec2 uv; uniform sampler2D src, msk; uniform vec2 px; uniform float amt, rad, light;',
    'vec3 at(vec2 o){ return texture2D(src, uv + o * px).rgb; }',
    'void main(){',
    '  vec3 c = at(vec2(0.));',
    '  float m = texture2D(msk, uv).r * amt;',
    '  vec3 sum = c; float wsum = 1.;',
    // edge-preserving blur: neighbours that look like the centre count more (skin smooths, edges stay)
    '  for (int i = 0; i < 16; i++) {',
    '    float a = float(i) * 2.399963;',            // golden-angle spiral
    '    float r = rad * sqrt((float(i) + .5) / 16.);',
    '    vec3 s = at(vec2(cos(a), sin(a)) * r);',
    '    vec3 d = s - c; float w = exp(-dot(d, d) * 55.);',
    '    sum += s * w; wsum += w;',
    '  }',
    '  vec3 sm = sum / wsum;',
    '  vec3 o = mix(c, sm, m * .92);',
    '  o += (c - sm) * m * .08;',                    // keep a little real texture so it does not look plastic
    // soft light: lift shadows, a touch of warmth (whole picture, gently)
    '  o = pow(max(o, 0.), vec3(1. - .14 * light));',
    '  o *= vec3(1. + .025 * light, 1. + .01 * light, 1. - .015 * light);',
    '  o = mix(o, o * 1.06 + .02, m * .6);',        // skin a little brighter
    '  gl_FragColor = vec4(clamp(o, 0., 1.), 1.);',
    '}'].join('\n');

  function init() {
    if (ok !== null) return ok;
    try {
      cv = document.createElement('canvas');
      gl = cv.getContext('webgl', { premultipliedAlpha: false, preserveDrawingBuffer: true });
      if (!gl) return (ok = false);
      function sh(t, s) { var o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; }
      prog = gl.createProgram(); gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error('link');
      gl.useProgram(prog);
      var b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
      var loc = gl.getAttribLocation(prog, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
      function tex(unit) { var t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return t; }
      texSrc = tex(0); texMask = tex(1);
      gl.uniform1i(gl.getUniformLocation(prog, 'src'), 0); gl.uniform1i(gl.getUniformLocation(prog, 'msk'), 1);
      return (ok = true);
    } catch (e) { if (window.console) console.warn('Beauty filter off:', e); return (ok = false); }
  }

  function poly(g, pts, k) { g.beginPath(); pts.forEach(function (p, i) { if (i) g.lineTo(p.x * k, p.y * k); else g.moveTo(p.x * k, p.y * k); }); g.closePath(); }
  function grow(pts, f) { var cx = 0, cy = 0; pts.forEach(function (p) { cx += p.x; cy += p.y; }); cx /= pts.length; cy /= pts.length; return pts.map(function (p) { return { x: cx + (p.x - cx) * f, y: cy + (p.y - cy) * f }; }); }

  // skin mask: face outline (with forehead) minus eyes, brows and lips; soft edges
  function drawMask(w, h, lm) {
    var k = MW / w, mh = Math.round(h * k);
    if (mask.width !== MW || mask.height !== mh) { mask.width = MW; mask.height = mh; }
    mg.setTransform(1, 0, 0, 1, 0, 0); mg.clearRect(0, 0, MW, mh); mg.fillStyle = '#000'; mg.fillRect(0, 0, MW, mh);
    var eye = Math.hypot(lm[45].x - lm[36].x, lm[45].y - lm[36].y);
    // forehead: lift the brow line up by ~0.55 of the eye-to-eye width, following the face tilt
    var ux = (lm[27].x - lm[8].x), uy = (lm[27].y - lm[8].y), ul = Math.hypot(ux, uy) || 1; ux /= ul; uy /= ul;
    var top = [];
    for (var i = 26; i >= 17; i--) top.push({ x: lm[i].x + ux * eye * 0.55, y: lm[i].y + uy * eye * 0.55 });
    var outline = lm.slice(0, 17).concat(top);
    var blur = Math.max(2, eye * k * 0.18);
    // soft edge: draw the shape off-canvas and keep only its blurred shadow (works in every browser)
    mg.save(); mg.shadowColor = '#fff'; mg.shadowBlur = blur; mg.shadowOffsetX = MW * 4; mg.fillStyle = '#fff';
    mg.translate(-MW * 4, 0); poly(mg, grow(outline, 0.97), k); mg.fill(); mg.restore();
    // holes: eyes, brows, lips (black, soft)
    mg.save(); mg.shadowColor = '#000'; mg.shadowBlur = blur * 0.6; mg.shadowOffsetX = MW * 4; mg.fillStyle = '#000'; mg.translate(-MW * 4, 0);
    [grow(lm.slice(36, 42), 1.9), grow(lm.slice(42, 48), 1.9), grow(lm.slice(17, 22), 1.35), grow(lm.slice(22, 27), 1.35), grow(lm.slice(48, 60), 1.15)].forEach(function (p) { poly(mg, p, k); mg.fill(); });
    mg.restore();
  }

  function apply(src, lm, strength) {
    if (!init()) return src;
    var w = src.width, h = src.height;
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    gl.viewport(0, 0, w, h);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, texSrc);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, src);
    var hasFace = lm && lm.length >= 68;
    if (hasFace) drawMask(w, h, lm); else { mask.width = 2; mask.height = 2; mg.fillStyle = '#000'; mg.fillRect(0, 0, 2, 2); }
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, texMask);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, mask);
    var eye = hasFace ? Math.hypot(lm[45].x - lm[36].x, lm[45].y - lm[36].y) : w * 0.1;
    gl.uniform2f(gl.getUniformLocation(prog, 'px'), 1 / w, 1 / h);
    gl.uniform1f(gl.getUniformLocation(prog, 'amt'), Math.min(1, strength));
    gl.uniform1f(gl.getUniformLocation(prog, 'rad'), Math.max(2, eye * 0.09));    // blur size follows face size
    gl.uniform1f(gl.getUniformLocation(prog, 'light'), Math.min(1, 0.4 + strength * 0.6));
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    return cv;
  }

  return { apply: apply, available: function () { return init(); } };
})();
