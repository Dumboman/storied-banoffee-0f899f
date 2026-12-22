// =========================================================
// PHILLIZ — find and hide the glasses a person is already wearing
// Works on a canvas and the 68 face points from face-api.
// 1) check(canvas, pts68)  -> { score, on }   (are glasses there?)
// 2) remove(src, dst, pts68) paints the old frame away on dst
// Everything runs on the device.
// =========================================================
'use strict';

var NoGlasses = (function () {
  var ED = 96;                         // eye distance in the working patch (px)
  var PW = 320, PH = 200;              // working patch size
  var EYE_Y = 104;                     // eye line in the patch
  var CX = PW / 2;

  var work = document.createElement('canvas'); work.width = PW; work.height = PH;
  var wg = work.getContext('2d', { willReadFrequently: true });

  function avg(a) { var x = 0, y = 0; a.forEach(function (p) { x += p.x; y += p.y; }); return { x: x / a.length, y: y / a.length }; }

  // face -> patch transform (eyes level, eye distance = ED)
  function frameOf(lm) {
    var L = avg(lm.slice(36, 42)), R = avg(lm.slice(42, 48));
    var ang = Math.atan2(R.y - L.y, R.x - L.x), d = Math.hypot(R.x - L.x, R.y - L.y), k = ED / d;
    var m = { x: (L.x + R.x) / 2, y: (L.y + R.y) / 2 }, c = Math.cos(-ang), s = Math.sin(-ang);
    function to(p) { var x = p.x - m.x, y = p.y - m.y; return { x: CX + (x * c - y * s) * k, y: EYE_Y + (x * s + y * c) * k }; }
    return { ang: ang, k: k, m: m, to: to, pts: lm.map(to) };
  }
  function grab(src, f) {
    wg.setTransform(1, 0, 0, 1, 0, 0); wg.clearRect(0, 0, PW, PH);
    wg.translate(CX, EYE_Y); wg.scale(f.k, f.k); wg.rotate(-f.ang); wg.translate(-f.m.x, -f.m.y);
    wg.drawImage(src, 0, 0);
    wg.setTransform(1, 0, 0, 1, 0, 0);
    return wg.getImageData(0, 0, PW, PH);
  }
  function grayOf(d) {
    var n = PW * PH, g = new Float32Array(n), a = d.data;
    for (var i = 0; i < n; i++) g[i] = a[i * 4] * .299 + a[i * 4 + 1] * .587 + a[i * 4 + 2] * .114;
    return g;
  }
  function blur3(g) {            // small box blur, kills sensor noise
    var t = new Float32Array(g.length), o = new Float32Array(g.length), x, y, i;
    for (y = 0; y < PH; y++) for (x = 1; x < PW - 1; x++) { i = y * PW + x; t[i] = (g[i - 1] + g[i] + g[i + 1]) / 3; }
    for (y = 1; y < PH - 1; y++) for (x = 0; x < PW; x++) { i = y * PW + x; o[i] = (t[i - PW] + t[i] + t[i + PW]) / 3; }
    return o;
  }
  // max / min filter over a (2r+1) square, separable
  function rank(g, r, isMax) {
    var t = new Float32Array(g.length), o = new Float32Array(g.length), x, y, j, v, b;
    for (y = 0; y < PH; y++) for (x = 0; x < PW; x++) {
      b = isMax ? -1e9 : 1e9;
      for (j = Math.max(0, x - r); j <= Math.min(PW - 1, x + r); j++) { v = g[y * PW + j]; b = isMax ? (v > b ? v : b) : (v < b ? v : b); }
      t[y * PW + x] = b;
    }
    for (x = 0; x < PW; x++) for (y = 0; y < PH; y++) {
      b = isMax ? -1e9 : 1e9;
      for (j = Math.max(0, y - r); j <= Math.min(PH - 1, y + r); j++) { v = t[j * PW + x]; b = isMax ? (v > b ? v : b) : (v < b ? v : b); }
      o[y * PW + x] = b;
    }
    return o;
  }
  function median(a) { if (!a.length) return 0; a.sort(function (p, q) { return p - q; }); return a[a.length >> 1]; }
  function pct(a, q) { if (!a.length) return 0; a.sort(function (p, q2) { return p - q2; }); return a[Math.min(a.length - 1, Math.floor(a.length * q))]; }

  // strength of a horizontal line in a box: for each column the biggest up/down step.
  // Returns the middle value, scaled by how straight the line is (glasses make one steady line).
  function hLine(g, x0, x1, y0, y1) {
    var cols = [], at = [];
    for (var x = Math.round(x0); x <= Math.round(x1); x++) {
      var b = 0, by = 0;
      for (var y = Math.max(1, Math.round(y0)) + 1; y < Math.min(PH - 2, Math.round(y1)); y++) { var v = Math.abs(g[(y + 1) * PW + x] - g[(y - 1) * PW + x]); if (v > b) { b = v; by = y; } }
      cols.push(b); at.push(by);
    }
    var mid = median(at.slice()), steady = 0, prev = null, jumps = 0;
    at.forEach(function (y) { if (Math.abs(y - mid) <= 6) steady++; if (prev !== null && Math.abs(y - prev) > 3) jumps++; prev = y; });
    return { v: median(cols), steady: steady / Math.max(1, at.length), smooth: 1 - jumps / Math.max(1, at.length - 1) };
  }
  function vLine(g, x0, x1, y0, y1) {
    var rows = [];
    for (var y = Math.max(1, Math.round(y0)); y <= Math.min(PH - 2, Math.round(y1)); y++) {
      var b = 0;
      for (var x = Math.max(1, Math.round(x0)) + 1; x < Math.min(PW - 2, Math.round(x1)); x++) { var v = Math.abs(g[y * PW + x + 1] - g[y * PW + x - 1]); if (v > b) b = v; }
      rows.push(b);
    }
    return median(rows);
  }

  function features(src, lm) {
    var f = frameOf(lm), d = grab(src, f), g = blur3(grayOf(d)), P = f.pts;
    var eL = avg(P.slice(36, 42)), eR = avg(P.slice(42, 48));
    var inL = P[39].x, inR = P[42].x, mid = (inL + inR) / 2, half = Math.max(6, (inR - inL) * .3);
    // the eyes are always there: their edges tell how sharp / contrasty this picture is
    var eyeRef = Math.max(6, (hLine(g, P[36].x + 4, P[39].x - 4, EYE_Y - 12, EYE_Y + 12).v + hLine(g, P[42].x + 4, P[45].x - 4, EYE_Y - 12, EYE_Y + 12).v) / 2);
    // bridge: between the eyes, a little above the eye line (under the brow creases)
    var br = hLine(g, mid - half, mid + half, EYE_Y - ED * .3, EYE_Y + ED * .06);
    // lower rim: under each eye, below the lower lid
    var lidL = Math.max(P[40].y, P[41].y), lidR = Math.max(P[46].y, P[47].y), noseY = P[30].y;
    var lL = hLine(g, eL.x - 24, eL.x + 20, lidL + 7, Math.min(noseY + 4, lidL + 46));
    var lR = hLine(g, eR.x - 20, eR.x + 24, lidR + 7, Math.min(noseY + 4, lidR + 46));
    // outer rim: beside each outer eye corner
    var oL = vLine(g, P[36].x - 30, P[36].x - 6, EYE_Y - 16, EYE_Y + 20);
    var oR = vLine(g, P[45].x + 6, P[45].x + 30, EYE_Y - 16, EYE_Y + 20);
    var bridge = br.v * (0.4 + 0.6 * br.steady) / eyeRef;
    var low = Math.min(lL.v * (0.5 + 0.5 * lL.smooth), lR.v * (0.5 + 0.5 * lR.smooth)) / eyeRef;
    var out = Math.min(oL, oR) / eyeRef;
    var turned = Math.abs((P[30].x - P[0].x) / Math.max(1, P[16].x - P[0].x) - .5) > .25;
    return { bridge: bridge, low: low, out: out, eyeRef: eyeRef, turned: turned, raw: [br.v, br.steady, lL.v, lR.v, oL, oR] };
  }

  var W = { bridge: 1, low: .6, out: .3 }, LIMIT = 1.0;
  function scoreOf(ft) { return W.bridge * ft.bridge + W.low * ft.low + W.out * ft.out; }
  function check(src, lm) {
    var ft = features(src, lm), s = scoreOf(ft) / LIMIT;
    return { score: s, on: (s > 1 || ft.bridge > .6) && !ft.turned, ft: ft };
  }

  // ---------- removal ----------
  function inEllipse(x, y, cx, cy, rx, ry) { var a = (x - cx) / rx, b = (y - cy) / ry; return a * a + b * b <= 1; }
  function inPoly(x, y, poly) {
    var c = false;
    for (var i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      var a = poly[i], b = poly[j];
      if (((a.y > y) !== (b.y > y)) && (x < (b.x - a.x) * (y - a.y) / (b.y - a.y) + a.x)) c = !c;
    }
    return c;
  }
  function grow(poly, px) { var c = avg(poly); return poly.map(function (p) { var dx = p.x - c.x, dy = p.y - c.y, l = Math.hypot(dx, dy) || 1; return { x: p.x + dx / l * px, y: p.y + dy / l * px }; }); }
  function dilate(m, r) {
    var o = new Uint8Array(m.length), x, y, i, j;
    var t = new Uint8Array(m.length);
    for (y = 0; y < PH; y++) for (x = 0; x < PW; x++) { if (!m[y * PW + x]) continue; for (j = Math.max(0, x - r); j <= Math.min(PW - 1, x + r); j++) t[y * PW + j] = 1; }
    for (x = 0; x < PW; x++) for (y = 0; y < PH; y++) { if (!t[y * PW + x]) continue; for (j = Math.max(0, y - r); j <= Math.min(PH - 1, y + r); j++) o[j * PW + x] = 1; }
    return o;
  }

  function maskOf(d, P) {
    var g = blur3(grayOf(d));
    var R = 5;
    var close = rank(rank(g, R, true), R, false);      // fills thin dark lines
    var open = rank(rank(g, R, false), R, true);       // removes thin bright lines
    var eL = avg(P.slice(36, 42)), eR = avg(P.slice(42, 48));
    var eyeL = grow(P.slice(36, 42), 7), eyeR = grow(P.slice(42, 48), 7);
    var browL = grow(P.slice(17, 22), 6), browR = grow(P.slice(22, 27), 6);
    var rx = ED * .72, ry = ED * .55, yOff = ED * .06;
    var inL = P[39].x, inR = P[42].x, browY = Math.min(P[21].y, P[22].y);
    var jawL = P[0].x, jawR = P[16].x, noseTip = P[33].y;
    // zone where a frame can be
    var zone = new Uint8Array(PW * PH), m = new Uint8Array(PW * PH), x, y, i, vals = [];
    for (y = 0; y < PH; y++) for (x = 0; x < PW; x++) {
      i = y * PW + x;
      var z = inEllipse(x, y, eL.x - ED * .04, eL.y + yOff, rx, ry) || inEllipse(x, y, eR.x + ED * .04, eR.y + yOff, rx, ry) ||
        (x > inL - 4 && x < inR + 4 && y > browY && y < EYE_Y + ED * .25) ||
        (y > EYE_Y - ED * .42 && y < EYE_Y + ED * .12 && x > jawL - 6 && x < jawR + 6);        // end pieces + arms toward ears
      if (!z || y > noseTip) continue;
      if (inPoly(x, y, eyeL) || inPoly(x, y, eyeR)) continue;
      zone[i] = 1;
      vals.push(close[i] - g[i], g[i] - open[i]);
    }
    // only the strongest lines count: the frame is the darkest / brightest thin thing here
    var top = pct(vals.slice(), .985);
    var tDark = Math.max(11, top * .34), tLight = Math.max(16, top * .5);
    for (i = 0; i < PW * PH; i++) {
      if (!zone[i]) continue;
      var dk = close[i] - g[i], lt = g[i] - open[i];
      if (dk > tDark || lt > tLight) m[i] = 1;
    }
    // keep the brows (they sit under the top rim; painting them away looks odd)
    for (y = 0; y < PH; y++) for (x = 0; x < PW; x++) { i = y * PW + x; if (m[i] && (inPoly(x, y, browL) || inPoly(x, y, browR))) m[i] = 0; }
    // the frame is one big joined shape: drop small specks (skin, lashes, creases)
    var lab = new Int32Array(PW * PH), sizes = [0], stack = [], big = 0;
    for (i = 0; i < PW * PH; i++) {
      if (!m[i] || lab[i]) continue;
      var id = sizes.length, n = 0; lab[i] = id; stack.push(i);
      while (stack.length) {
        var q = stack.pop(); n++;
        var qx = q % PW, qy = (q / PW) | 0;
        for (var dy = -1; dy <= 1; dy++) for (var dx = -1; dx <= 1; dx++) {
          var nx2 = qx + dx, ny2 = qy + dy; if (nx2 < 0 || ny2 < 0 || nx2 >= PW || ny2 >= PH) continue;
          var r2 = ny2 * PW + nx2; if (m[r2] && !lab[r2]) { lab[r2] = id; stack.push(r2); }
        }
      }
      sizes.push(n); if (n > big) big = n;
    }
    var keep = Math.max(60, big * .12);
    for (i = 0; i < PW * PH; i++) if (m[i] && sizes[lab[i]] < keep) m[i] = 0;
    return { m: dilate(m, 2), zone: zone };
  }

  // fill the masked pixels from their neighbours (pull-push over an image pyramid)
  function fill(d, m) {
    var levels = [], w = PW, h = PH, a = d.data, n = w * h, i;
    var cur = { w: w, h: h, c: new Float32Array(n * 3), wt: new Float32Array(n) };
    for (i = 0; i < n; i++) { var k = m[i] ? 0 : 1; cur.wt[i] = k; cur.c[i * 3] = a[i * 4] * k; cur.c[i * 3 + 1] = a[i * 4 + 1] * k; cur.c[i * 3 + 2] = a[i * 4 + 2] * k; }
    levels.push(cur);
    while (cur.w > 2 && cur.h > 2) {
      var nw = Math.ceil(cur.w / 2), nh = Math.ceil(cur.h / 2), nx = { w: nw, h: nh, c: new Float32Array(nw * nh * 3), wt: new Float32Array(nw * nh) };
      for (var y = 0; y < cur.h; y++) for (var x = 0; x < cur.w; x++) {
        var s = y * cur.w + x, t = (y >> 1) * nw + (x >> 1);
        nx.wt[t] += cur.wt[s]; nx.c[t * 3] += cur.c[s * 3]; nx.c[t * 3 + 1] += cur.c[s * 3 + 1]; nx.c[t * 3 + 2] += cur.c[s * 3 + 2];
      }
      for (i = 0; i < nw * nh; i++) { if (nx.wt[i] > 1) { var q = 1 / nx.wt[i]; nx.c[i * 3] *= q; nx.c[i * 3 + 1] *= q; nx.c[i * 3 + 2] *= q; nx.wt[i] = 1; } }
      levels.push(nx); cur = nx;
    }
    // push back down: normalise, then fill gaps from the level above (bilinear)
    for (var L = levels.length - 1; L >= 0; L--) {
      var lv = levels[L];
      for (i = 0; i < lv.w * lv.h; i++) if (lv.wt[i] > 0 && lv.wt[i] !== 1) { var r = 1 / lv.wt[i]; lv.c[i * 3] *= r; lv.c[i * 3 + 1] *= r; lv.c[i * 3 + 2] *= r; lv.wt[i] = 1; }
      if (L === levels.length - 1) continue;
      var up = levels[L + 1];
      for (var yy = 0; yy < lv.h; yy++) for (var xx = 0; xx < lv.w; xx++) {
        var j = yy * lv.w + xx, wv = lv.wt[j]; if (wv >= 1) continue;
        var fx = Math.min(up.w - 1, Math.max(0, xx / 2 - .25)), fy = Math.min(up.h - 1, Math.max(0, yy / 2 - .25));
        var x0 = Math.floor(fx), y0 = Math.floor(fy), x1 = Math.min(up.w - 1, x0 + 1), y1 = Math.min(up.h - 1, y0 + 1), ax = fx - x0, ay = fy - y0;
        for (var ch = 0; ch < 3; ch++) {
          var v = (up.c[(y0 * up.w + x0) * 3 + ch] * (1 - ax) + up.c[(y0 * up.w + x1) * 3 + ch] * ax) * (1 - ay) +
                  (up.c[(y1 * up.w + x0) * 3 + ch] * (1 - ax) + up.c[(y1 * up.w + x1) * 3 + ch] * ax) * ay;
          lv.c[j * 3 + ch] = lv.c[j * 3 + ch] + v * (1 - wv);
        }
        lv.wt[j] = 1;
      }
    }
    return levels[0].c;
  }

  // works out the cleaned skin over the old frame. Returns a patch that drawPatch() lays over the picture.
  // canvas: optional canvas to keep the patch in (reused for the live camera)
  function makePatch(src, lm, canvas) {
    var f = frameOf(lm), d = grab(src, f), mk = maskOf(d, f.pts), c = fill(d, mk.m);
    var soft = new Float32Array(PW * PH), x, y, i;
    for (i = 0; i < PW * PH; i++) soft[i] = mk.m[i];
    for (var pass = 0; pass < 2; pass++) {             // soft edge so the patch blends in
      var t = new Float32Array(soft.length);
      for (y = 1; y < PH - 1; y++) for (x = 1; x < PW - 1; x++) { i = y * PW + x; t[i] = (soft[i] * 4 + soft[i - 1] + soft[i + 1] + soft[i - PW] + soft[i + PW]) / 8; }
      for (i = 0; i < soft.length; i++) soft[i] = Math.max(soft[i] * (mk.m[i] ? 1 : 0), t[i]);
    }
    var cv = canvas || document.createElement('canvas'); cv.width = PW; cv.height = PH;
    var cg = cv.getContext('2d'), o = cg.createImageData(PW, PH), od = o.data;
    for (i = 0; i < PW * PH; i++) {
      if (soft[i] <= 0.01) continue;
      var gr = (Math.random() - .5) * 6;               // a little grain so the skin is not too smooth
      od[i * 4] = c[i * 3] + gr; od[i * 4 + 1] = c[i * 3 + 1] + gr; od[i * 4 + 2] = c[i * 3 + 2] + gr;
      od[i * 4 + 3] = Math.round(Math.min(1, soft[i] * 1.6) * 255);
    }
    cg.putImageData(o, 0, 0);
    return { c: cv, f: f, mask: mk };
  }
  function drawPatch(dst, patch) {
    var g2 = dst.getContext('2d'), f = patch.f;
    g2.save();
    g2.translate(f.m.x, f.m.y); g2.rotate(f.ang); g2.scale(1 / f.k, 1 / f.k); g2.translate(-CX, -EYE_Y);
    g2.drawImage(patch.c, 0, 0);
    g2.restore();
  }
  // one go: copy src to dst with the glasses painted away
  function remove(src, dst, lm) {
    var p = makePatch(src, lm);
    if (dst !== src) dst.getContext('2d').drawImage(src, 0, 0, dst.width, dst.height);
    drawPatch(dst, p);
    return p.mask;
  }

  return { check: check, makePatch: makePatch, drawPatch: drawPatch, remove: remove, features: features, _patch: function (src, lm) { var f = frameOf(lm); return { d: grab(src, f), f: f }; }, _mask: maskOf, PW: PW, PH: PH };
})();
