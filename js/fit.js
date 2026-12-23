// =========================================================
// PHILLIZ — TRY ON & FIT CHECK  (fit.html?id=PZ1001)
// Ported from the Frame Fit Check app.
// Puts the frame on a face (live camera or photo) and compares
// the frame's front width with the face width.
// Everything runs on the device; nothing is uploaded.
// =========================================================
'use strict';

var END_PIECES = 14;   // mm added for the two end pieces
var SEAT = 0.3;        // how far down the nose the frame sits
var FIT_MM = 6;        // within 6 mm  = likely fits
var POOR_MM = 12;      // within 12 mm = a little wide / narrow

var stage = $('stage'), ctx = stage.getContext('2d');
// fit.html?measure=1: only measure the face (no frame on it), then send them back to the list
var MEASURING = document.body.dataset.page === 'fit' && !!params.get('measure');
var st = { source: null, w: 600, h: 720, pts: null, frame: null, live: null, ratio: null };

// ---------- which frame ----------
function sizeOf(p) {
  if (p.fit) return p.fit;
  var m = /(\d+)\D+(\d+)\D+(\d+)/.exec(p.size || '');
  return m ? { lens: +m[1], bridge: +m[2], temple: +m[3] } : { lens: 52, bridge: 18, temple: 145 };
}
function frontMm(f) { return 2 * f.lens + f.bridge + END_PIECES; }

var fitProduct = PRODUCTS.find(function (p) { return p.id === params.get('id'); }) ||
              PRODUCTS.find(function (p) { return p.id === 'KN6085'; }) || PRODUCTS[0];
var fitColour = fitProduct.colours[0];

// ---------- frame picture ----------
// KNANI: hand-drawn from the real frame photo. Others: front photo if there is one, else the site drawing.
function drawKnani(lens, bridge) {
  var s = 6, w = (2 * lens + bridge + END_PIECES) * s, lw = lens * s, lh = lw * .86, h = Math.round(lh + 60);
  var c = document.createElement('canvas'); c.width = w; c.height = h;
  var g = c.getContext('2d'), cy = h / 2 + 6, rx = lw / 2, ry = lh / 2, cxs = [7 * s + rx, w - 7 * s - rx];
  function lensPath(cx, grow) { grow = grow || 0; g.beginPath(); for (var i = 0; i <= 96; i++) { var t = i / 96 * Math.PI * 2, sn = Math.sin(t), y = (ry + grow) * sn * (sn < 0 ? .93 : 1), x = (rx + grow) * Math.cos(t); i ? g.lineTo(cx + x, cy + y) : g.moveTo(cx + x, cy + y); } g.closePath(); }
  function arc(cx, a, b, grow, col, lw2) { g.beginPath(); for (var i = 0; i <= 24; i++) { var t = a + (b - a) * i / 24, sn = Math.sin(t), y = (ry + grow) * sn * (sn < 0 ? .93 : 1), x = (rx + grow) * Math.cos(t); i ? g.lineTo(cx + x, cy + y) : g.moveTo(cx + x, cy + y); } g.strokeStyle = col; g.lineWidth = lw2; g.lineCap = 'round'; g.stroke(); }
  // end pieces
  [[cxs[0], -1], [cxs[1], 1]].forEach(function (a) { var cx = a[0], d = a[1], ex = cx + d * rx, ey = cy - ry * .62;
    g.fillStyle = 'rgba(84,74,58,.95)'; g.beginPath(); g.moveTo(ex - d * 48, ey - 34); g.quadraticCurveTo(ex + d * 26, ey - 26, ex + d * 38, ey - 8); g.quadraticCurveTo(ex + d * 30, ey + 40, ex - d * 12, ey + 64); g.closePath(); g.fill();
    g.fillStyle = '#d9b98e'; g.beginPath(); g.arc(ex + d * 10, ey + 4, 6, 0, 7); g.fill(); });
  // rims with crystal streaks
  cxs.forEach(function (cx, n) { lensPath(cx); g.fillStyle = 'rgba(226,236,208,.05)'; g.fill();
    lensPath(cx); g.strokeStyle = 'rgba(108,94,76,.88)'; g.lineWidth = 21; g.stroke();
    lensPath(cx, 10); g.strokeStyle = 'rgba(224,216,198,.3)'; g.lineWidth = 2.5; g.stroke();
    var seed = 11 + n * 7; function rnd() { return (seed = (seed * 16807) % 2147483647) / 2147483647; }
    for (var i = 0; i < 26; i++) { var a = rnd() * 6.28, b = a + .12 + rnd() * .5, dark = rnd() > .45;
      arc(cx, a, b, (rnd() - .5) * 15, dark ? 'rgba(62,52,40,' + (.22 + rnd() * .3) + ')' : 'rgba(238,230,212,' + (.14 + rnd() * .26) + ')', 2 + rnd() * 3); } });
  // rose gold bridge and nose pads
  var metal = g.createLinearGradient(cxs[0] + rx, 0, cxs[1] - rx, 0); metal.addColorStop(0, '#c99a7c'); metal.addColorStop(.5, '#f0d3bc'); metal.addColorStop(1, '#c99a7c');
  var by = cy - ry * .42, mx = w / 2, gap = cxs[1] - rx - mx;
  g.strokeStyle = metal; g.lineWidth = 8; g.lineCap = 'round'; g.beginPath(); g.moveTo(mx - gap - 2, by + 12); g.quadraticCurveTo(mx - gap * .6, by - 6, mx, by - 5); g.quadraticCurveTo(mx + gap * .6, by - 6, mx + gap + 2, by + 12); g.stroke();
  [-1, 1].forEach(function (d) { var ax = mx + d * gap, py = cy + ry * .2, px = mx + d * gap * .62;
    g.strokeStyle = metal; g.lineWidth = 4; g.beginPath(); g.moveTo(ax + d * 2, cy - ry * .02); g.quadraticCurveTo(ax - d * gap * .22, cy + 8, px, py - 26); g.stroke();
    g.save(); g.translate(px, py); g.rotate(d * .32); g.fillStyle = 'rgba(220,205,190,.16)'; g.strokeStyle = 'rgba(120,100,84,.3)'; g.lineWidth = 1.5; g.beginPath(); g.ellipse(0, 0, 11, 26, 0, 0, 7); g.fill(); g.stroke(); g.restore(); });
  return c.toDataURL('image/png');
}

function frameImageURL(p, size, colour) {
  if (p.drawing === 'knani') return drawKnani(size.lens, size.bridge);
  var ph = photosFor(p, colour);
  if (ph.fit) return ph.fit;        // front-only picture made for try-on
  if (ph.front) return ph.front;
  // site drawing, cropped to the frame front
  var svg = frameSVG(p, colour)
    .replace('<svg class="frame-svg" viewBox="0 0 300 120"', '<svg xmlns="http://www.w3.org/2000/svg" viewBox="20 8 260 104" width="1040" height="416"')
    .replace(/fill="#CFDCE6" opacity="0.35"/g, 'fill="#CFDCE6" opacity="0.08"')   // clear lenses on the face
    .replace(/<ellipse[^>]*opacity="0.07"\/>/, '');                             // no floor shadow on a face
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
}

function loadFrame(p, colour) {
  var size = sizeOf(p);
  var img = new Image();
  img.onload = render;
  img.src = frameImageURL(p, size, colour);
  var ph = (p.photos || {})[colour] || {};
  st.frame = { p: p, size: size, img: img, colour: colour, model3d: ph.model3d || null };
  frame3D();
}

// ---------- sample face (shown before camera/photo) ----------
function drawSampleFace() {
  var c = document.createElement('canvas'); c.width = 600; c.height = 720; var g = c.getContext('2d');
  g.fillStyle = '#EAF5FC'; g.fillRect(0, 0, 600, 720);
  g.fillStyle = '#8fa5b1'; g.beginPath(); g.moveTo(90, 720); g.quadraticCurveTo(110, 560, 235, 530); g.lineTo(365, 530); g.quadraticCurveTo(490, 560, 510, 720); g.fill();
  g.fillStyle = '#e6c9ae'; g.fillRect(245, 470, 110, 90);
  g.beginPath(); g.ellipse(148, 335, 18, 40, 0, 0, 7); g.ellipse(452, 335, 18, 40, 0, 0, 7); g.fill();
  g.beginPath(); g.ellipse(300, 320, 152, 212, 0, 0, 7); g.fill();
  g.fillStyle = '#2b2f33'; g.beginPath(); g.ellipse(300, 190, 160, 100, 0, Math.PI, 0); g.quadraticCurveTo(380, 170, 300, 160); g.quadraticCurveTo(210, 170, 140, 190); g.fill();
  [232, 368].forEach(function (x) { g.fillStyle = '#fff'; g.beginPath(); g.ellipse(x, 320, 26, 12, 0, 0, 7); g.fill(); g.fillStyle = '#3b2c20'; g.beginPath(); g.arc(x, 320, 11, 0, 7); g.fill();
    g.strokeStyle = '#2b2f33'; g.lineWidth = 7; g.lineCap = 'round'; g.beginPath(); g.moveTo(x - 34, 284); g.quadraticCurveTo(x, 270, x + 34, 284); g.stroke(); });
  g.strokeStyle = '#b8927a'; g.lineWidth = 4; g.beginPath(); g.moveTo(300, 330); g.lineTo(286, 405); g.quadraticCurveTo(300, 416, 314, 405); g.stroke();
  g.strokeStyle = '#a0614f'; g.lineWidth = 6; g.beginPath(); g.moveTo(255, 462); g.quadraticCurveTo(300, 484, 345, 462); g.stroke();
  return { source: c, w: 600, h: 720, pts: { eyeL: { x: 232, y: 320 }, eyeR: { x: 368, y: 320 }, jawL: { x: 148, y: 330 }, jawR: { x: 452, y: 330 }, nose: { x: 300, y: 400 }, bridge: { x: 300, y: 320 } } };
}

// ---------- measuring ----------
function dist(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }
function clampPd() { var v = parseFloat($('pd').value); return v >= 50 && v <= 75 ? v : 63; }
function faceMm() {
  // wr = width ÷ eye distance with the distance effect removed (3D tracker); else the plain picture ratio
  var raw = st.pts.wr || dist(st.pts.jawL, st.pts.jawR) / dist(st.pts.eyeL, st.pts.eyeR);
  var ratio = st.live ? (st.locked || st.ratio || raw) : raw;
  return ratio * clampPd();
}
// ---------- measure page: face outline (everyone stands at about the same distance) ----------
// Sized for a face about 35 cm from the camera — the distance the sizes are scaled to.
function outlineBox() { var u = Math.min(st.w, st.h * 1.25); return { cx: st.w / 2, cy: st.h * 0.47, rx: u * 0.175, ry: u * 0.245 }; }
function outlineState(p) {
  var o = outlineBox(), mid = { x: (p.eyeL.x + p.eyeR.x) / 2, y: (p.eyeL.y + p.eyeR.y) / 2 }, wd = dist(p.jawL, p.jawR) / (2 * o.rx);
  if (Math.abs(mid.x - o.cx) > o.rx * 0.45 || mid.y < o.cy - o.ry * 0.6 || mid.y > o.cy + o.ry * 0.2) return 'out';
  return wd < 0.72 ? 'far' : wd > 1.02 ? 'near' : 'ok';
}
function drawOutline() {
  var o = outlineBox(), good = st.locked || (st.facing && st.distState === 'ok'), u = st.w / 600;
  ctx.save();
  ctx.beginPath(); ctx.rect(0, 0, st.w, st.h); ctx.ellipse(o.cx, o.cy, o.rx, o.ry, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(11,42,91,.35)'; ctx.fill('evenodd');                 // dim outside the face
  ctx.beginPath(); ctx.ellipse(o.cx, o.cy, o.rx, o.ry, 0, 0, Math.PI * 2);
  ctx.setLineDash(good ? [] : [12 * u, 9 * u]); ctx.lineWidth = 4 * u; ctx.strokeStyle = good ? '#2fbf71' : '#ffffff'; ctx.stroke();
  ctx.restore();
}
// live camera: is the face at a good distance? (only known with the 3D tracker)
function distState(p) { return !p || !p.dist ? 'ok' : p.dist < 30 ? 'near' : p.dist > 70 ? 'far' : 'ok'; }
// each live reading while facing the camera. When the size stays steady (~2 s) it locks.
function noteWidth(p) {
  st.distState = MEASURING ? outlineState(p) : distState(p);
  if (st.distState !== 'ok' || st.locked) return;
  var r = p.wr || dist(p.jawL, p.jawR) / dist(p.eyeL, p.eyeR);
  st.ratio = st.ratio ? st.ratio * .85 + r * .15 : r; st.ratioN++;
  var h = st.hist || (st.hist = []); h.push(r); if (h.length > 40) h.shift();
  if (h.length < 40) return;
  var lo = Math.min.apply(null, h), hi = Math.max.apply(null, h);
  if ((hi - lo) * clampPd() <= 4 || st.ratioN >= 150) st.locked = h.slice().sort(function (a, b) { return a - b; })[20];   // middle reading
}
function resetMeasure() { st.locked = null; st.hist = []; st.ratio = null; st.ratioN = 0; shapeAcc = null; saveKey = ''; }
function isBestFit(p, face) {
  var list = PRODUCTS.filter(function (q) { return q.type === p.type; })
    .sort(function (a, b) { return Math.abs(frontMm(sizeOf(a)) - face) - Math.abs(frontMm(sizeOf(b)) - face); });
  return list.indexOf(p) > -1 && list.indexOf(p) < 3;
}
function rate(f) {
  var gap = frontMm(f) - faceMm(), a = Math.abs(gap);
  if (a > FIT_MM && st.frame && isBestFit(st.frame.p, faceMm())) return { gap: gap, cls: 'good', label: 'Best fit for you' };
  return { gap: gap, cls: a <= FIT_MM ? 'good' : a <= POOR_MM ? 'warn' : 'bad',
    label: a <= FIT_MM ? 'Fits you' : gap < 0 ? (a <= POOR_MM ? 'A little narrow' : 'Too narrow') : (a <= POOR_MM ? 'A little wide' : 'Too wide') };
}

// ---------- drawing ----------
function drawBracket(a, b, label, off) {
  var ang = Math.atan2(b.y - a.y, b.x - a.x), nx = -Math.sin(ang) * off, ny = Math.cos(ang) * off, u = st.w / 600;
  ctx.save(); ctx.lineWidth = 2 * u; ctx.strokeStyle = '#fff'; ctx.shadowColor = '#000'; ctx.shadowBlur = 3 * u;
  ctx.beginPath(); ctx.moveTo(a.x + nx, a.y + ny); ctx.lineTo(b.x + nx, b.y + ny);
  var tx = -Math.sin(ang) * 9 * u, ty = Math.cos(ang) * 9 * u;
  [a, b].forEach(function (e) { ctx.moveTo(e.x + nx - tx, e.y + ny - ty); ctx.lineTo(e.x + nx + tx, e.y + ny + ty); }); ctx.stroke();
  ctx.font = '600 ' + (15 * u) + 'px Inter, sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#fff';
  ctx.fillText(label, (a.x + b.x) / 2 + nx, (a.y + b.y) / 2 + ny - 7 * u); ctx.restore();
}

function render() {
  if (stage.width !== st.w || stage.height !== st.h) { stage.width = st.w; stage.height = st.h; }
  var srcImg = shownSource();
  if (beautyOn() && st.lm && window.Beauty) srcImg = Beauty.apply(srcImg, st.lm, beautyAmt());   // soft skin first, frame drawn on top
  ctx.drawImage(srcImg, 0, 0, st.w, st.h);
  if (MEASURING) { if (st.live) drawOutline(); return; }
  var fr = st.frame; if (!fr || !st.pts) return;
  var f = fr.size, p = st.pts, im = fr.img;
  var eyeMid = { x: (p.eyeL.x + p.eyeR.x) / 2, y: (p.eyeL.y + p.eyeR.y) / 2 }, down = { x: p.nose.x - eyeMid.x, y: p.nose.y - eyeMid.y };
  var mid = { x: eyeMid.x + down.x * SEAT, y: eyeMid.y + down.y * SEAT };
  var sa = dist(eyeMid, p.jawL), sb = dist(eyeMid, p.jawR), squeeze = .72 + .28 * Math.min(sa, sb) / Math.max(sa, sb);
  var eye = dist(p.eyeL, p.eyeR) / Math.max(.72, squeeze), pxmm = eye / clampPd();
  var ang = Math.atan2(p.eyeR.y - p.eyeL.y, p.eyeR.x - p.eyeL.x), w = frontMm(f) * pxmm;
  if (use3D()) {
    var gl = t3.render(st.mat, st.w, st.h, { pdMm: clampPd(), frontMm: frontMm(f), lift: parseFloat($('lift').value) / 100, live: !!st.live });
    ctx.drawImage(gl, 0, 0, st.w, st.h);
  } else if (im.complete && im.naturalWidth) {
    var h = w * im.naturalHeight / im.naturalWidth, lift = -parseFloat($('lift').value) / 100 * eye;
    drawArms(p, mid, ang, squeeze, w, h, lift, eye, sa, sb);   // arms go behind the frame front
    ctx.save(); ctx.translate(mid.x, mid.y); ctx.rotate(ang); ctx.scale(squeeze, 1);
    ctx.shadowColor = 'rgba(30,20,12,.5)'; ctx.shadowBlur = eye * .07; ctx.shadowOffsetY = eye * .05;
    ctx.drawImage(im, -w / 2, -h / 2 + lift, w, h); ctx.restore();
  }
  if ($('guides').checked) {
    var c = Math.cos(ang), s = Math.sin(ang), d = w / 2, oy = -eye * .62;
    drawBracket({ x: mid.x - c * d, y: mid.y - s * d }, { x: mid.x + c * d, y: mid.y + s * d }, 'frame ' + frontMm(f) + ' mm', oy);
    drawBracket(p.jawL, p.jawR, 'face ' + Math.round(faceMm()) + ' mm', eye * 1.05);
  }
}


// ---------- arms (temples) ----------
// Looking straight: only a short piece shows at each hinge (the arm runs back along the head).
// Turning: the arm on the side facing the camera shows all the way to the ear; the far one hides.
var ARM_COLOURS = {
  'Tortoise': ['#24150A', '#8A5A2B'], 'Black': ['#141414', '#3A3A3A'], 'Navy': ['#132649', '#2C4C82'],
  'Gold': ['#9C7A2E', '#E6CB7A'], 'Silver': ['#7E868F', '#D3D8DD'], 'Crystal Grey': ['#8C949D', '#C8CED5'], 'Rose': ['#B9817A', '#EBC4BC'], 'Brown': ['#2E1F15', '#5C4130']
};
// a colour added in the admin page has no arm shades yet: make a dark + light shade from its dot colour
function armFromHex(hex) {
  var m = /^#?([0-9a-f]{6})$/i.exec(hex || ''); if (!m) return null;
  var n = parseInt(m[1], 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255;
  function mix(k) { return 'rgb(' + [r, g, b].map(function (v) { return Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k); }).join(',') + ')'; }
  return [mix(-0.45), mix(0.25)];
}
function drawArms(p, mid, ang, squeeze, w, h, lift, eye, sa, sb) {
  var col = ARM_COLOURS[st.frame.colour] || armFromHex(COLOURS[st.frame.colour]) || ARM_COLOURS['Black'];
  var c = Math.cos(ang), s = Math.sin(ang);
  var eyeY = (p.eyeL.y + p.eyeR.y) / 2;
  [[-1, p.jawL, sa, sb], [1, p.jawR, sb, sa]].forEach(function (a) {
    var d = a[0], jaw = a[1], mine = a[2], other = a[3];
    var r = mine / other;                         // > 1: this side faces the camera
    if (r < 0.82) return;                         // far side: hidden behind the head
    var show = Math.max(0.32, Math.min(1, (r - 0.92) / 0.35));
    // hinge: outer top corner of the frame front (frame-local coords → canvas)
    var hg = st.frame.p.hinge || [0.439, 0.312];      // hinge pins, per frame (set in data.js)
    var lx = d * w * hg[0], ly = -h * hg[1] + lift;
    var hx = mid.x + (lx * squeeze) * c - ly * s, hy = mid.y + (lx * squeeze) * s + ly * c;
    // ear: just above the top of the jaw line, a little behind it
    var ex = jaw.x + d * eye * 0.06, ey = jaw.y + (eyeY - jaw.y) * 0.25 + eye * 0.08;
    var tx = hx + (ex - hx) * show, ty = hy + (ey - hy) * show;
    var thick = Math.max(2.5, eye * 0.075);
    ctx.save(); ctx.lineCap = 'round';
    ctx.shadowColor = 'rgba(30,20,12,.35)'; ctx.shadowBlur = eye * .04; ctx.shadowOffsetY = eye * .02;
    ctx.strokeStyle = col[0]; ctx.lineWidth = thick;
    ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(tx, ty); ctx.stroke();
    ctx.shadowColor = 'transparent';
    // pattern streaks so tortoise / crystal looks like the frame
    ctx.strokeStyle = col[1]; ctx.globalAlpha = .55; ctx.lineWidth = thick * .45;
    ctx.setLineDash([thick * 1.4, thick * 1.1]);
    ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(tx, ty); ctx.stroke();
    ctx.restore();
  });
}

var infoKey = '';
function renderInfo() {
  var fr = st.frame; if (!fr || !st.pts) return;
  var f = fr.size, r = rate(f), P = $('vPill');
  P.textContent = r.label; P.className = 'fit-pill ' + r.cls; P.hidden = !st.real;   // no verdict for the sample face
  var size = f.lens + '□' + f.bridge + '-' + f.temple, abs = Math.round(Math.abs(r.gap));
  $('vText').textContent = r.cls === 'good' ? 'Size ' + size + ' is within ' + FIT_MM + ' mm of this face width.'
    : 'Size ' + size + ' is about ' + abs + ' mm ' + (r.gap < 0 ? 'narrower' : 'wider') + ' than this face.';
  $('nFrame').textContent = frontMm(f) + ' mm';
  $('nFace').textContent = Math.round(faceMm()) + ' mm';
  $('nGap').textContent = (r.gap >= 0 ? '+' : '−') + abs + ' mm';
}
function refresh() {
  render(); noteShape(); renderSave(); autoSave(); if (!st.pts || !st.frame) return;
  var k = [st.frame.p.id, Math.round(faceMm())].join();
  if (k !== infoKey) { infoKey = k; renderInfo(); }
}


// ---------- save my size (for "Best fit" on the listing pages) ----------
// Only the face width number is saved, in this browser. Needs a real face, facing the camera.
var saveKey = '', justSaved = false;
function measureState() {
  if (st.live) {
    if (!st.pts) return { ok: false, msg: 'Look at the camera to measure your face.' };
    if (!st.facing) return { ok: false, msg: 'Face the camera straight on.' };
    if (!st.locked && st.distState === 'out') return { ok: false, msg: 'Put your face inside the outline.' };
    if (!st.locked && st.distState === 'near') return { ok: false, msg: 'Move back a little.' };
    if (!st.locked && st.distState === 'far') return { ok: false, msg: MEASURING ? 'Come closer to fill the outline.' : 'Come a bit closer.' };
    if (!st.locked) return { ok: false, msg: 'Good. Hold still, measuring…' };
    return { ok: true };
  }
  if (st.sample && st.source !== st.sample.source) {
    return st.photoOk ? { ok: true } : { ok: false, msg: 'Use a closer, front-facing photo to save your size.' };
  }
  return { ok: false, msg: 'Start the camera or use a photo to measure your face.' };
}
function backList() {
  var b = params.get('back');
  if (b === 'frames.html' || b === 'sunglasses.html') return b;
  return st.frame && st.frame.p.type === 'sunglasses' ? 'sunglasses.html' : 'frames.html';
}
function renderSave() {
  if (!BEST_FIT_ON) { document.querySelectorAll('.myfit-save').forEach(function (e) { e.hidden = true; }); return; }
  var btn = $('saveFit'), note = $('saveNote'); if (!btn) return;
  var m = measureState(), saved = myFit(), face = m.ok ? Math.round(faceMm()) : 0;
  var k = [m.ok, m.msg, face, saved && saved.face, justSaved, faceShape(), bridgeGuess()].join('|');
  if (k === saveKey) return; saveKey = k;
  btn.disabled = !m.ok;
  btn.textContent = saved ? 'Update my saved size' : 'Save my face size';
  if (MEASURING) {
    var sh = faceShape(), type = backList() === 'sunglasses.html' ? 'sunglasses' : 'frame', box = $('sizeResult');
    btn.textContent = m.ok ? 'See ' + (type === 'sunglasses' ? 'sunglasses' : 'frames') + ' in my size →' : 'Measuring…';
    if (box) {
      box.hidden = !m.ok;
      if (m.ok) box.innerHTML = '<div class="sz-line">' + sizeFor(face, bridgeGuess()).html + '</div>' +
        '<div class="sz-legend"><span>lens width</span><span>bridge</span><span>arm length</span></div>' +
        '<p class="sz-suits">suits your face' + (sh ? ' · <b>' + FACE_NAMES[sh].toLowerCase() + '</b> face shape' : '') + '</p>';
    }
    note.innerHTML = m.ok ? sizeNote(face, type) + (sh ? ' You can change the face shape on the next page.' : '') : m.msg;
    var guide = $('measureGuide'), again = $('remeasure');
    if (guide) { guide.hidden = !st.live; guide.textContent = m.ok ? '✓ Measured. You can move now.' : m.msg; guide.classList.toggle('done', !!m.ok); }
    if (again) again.hidden = !(st.live && st.locked);
    return;
  }
  if (justSaved && saved) {
    note.innerHTML = 'Saved: <b>' + saved.face + ' mm</b>. Frames that fit you are now marked. <a href="' + backList() + '?sort=fit">See frames that fit →</a>';
  } else if (m.ok) {
    var fsh = faceShape();
    note.innerHTML = 'Your face: about <b>' + face + ' mm</b> wide' + (fsh ? ', looks <b>' + FACE_NAMES[fsh].toLowerCase() + '</b>' : '') + '.' + (saved ? ' Saved: ' + saved.face + ' mm.' : '');
  } else {
    note.textContent = m.msg + (saved ? ' Saved: ' + saved.face + ' mm.' : '');
  }
}
function onSaveFit() {
  if (!measureState().ok) return;
  saveMyFit(faceMm(), clampPd(), faceShape(), bridgeGuess()); justSaved = true; saveKey = ''; renderSave();
  if (MEASURING) { stopLive(); location.href = backList() + '?sort=fit'; }
}

// ---------- face shape guess (from the 3D face points) ----------
// Proportions are divided by the cheekbone width. The average face is about R 1.15, J2 0.78, F 0.82, C 0.67.
// Only a guess: the customer can change it.
var shapeAcc = null;
function noteShape() {
  var fs = st.pts && st.pts.fs, lm = st.lm;
  if (!st.real || !st.pts || (st.live && (!st.facing || st.locked || st.distState !== 'ok'))) return;
  if (!shapeAcc || shapeAcc.src !== st.source) shapeAcc = { src: st.source, n: 0, m: 0, R: 0, J2: 0, F: 0, C: 0, gap: 0 };
  var a = shapeAcc;
  if (fs) { var k = 1 / Math.min(++a.n, 30);   // average of the last ~30 readings
    ['R', 'J2', 'F', 'C'].forEach(function (key) { a[key] += (fs[key] - a[key]) * k; }); }
  // gap between the inner eye corners, as a share of the pupil distance (for the bridge size)
  if (lm && lm[39] && lm[42]) { var g = dist(lm[39], lm[42]) / dist(st.pts.eyeL, st.pts.eyeR), k2 = 1 / Math.min(++a.m, 30); a.gap += (g - a.gap) * k2; }
}
// bridge size (mm) from the gap between the eyes: a 31 mm gap ≈ an 18 mm bridge
function bridgeGuess() {
  var a = shapeAcc; if (!a || a.src !== st.source || a.m < (st.live ? 10 : 1)) return 18;
  return Math.max(15, Math.min(21, Math.round(18 + (a.gap * clampPd() - 31) * 0.8)));
}
function faceShape() {
  var a = shapeAcc; if (!a || a.src !== st.source || a.n < (st.live ? 10 : 1)) return null;
  if (a.R > 1.24) return 'long';
  if (a.F - a.J2 > 0.13 && a.C < 0.65) return 'heart';
  if (a.F < 0.80 && a.J2 < 0.75) return 'diamond';
  if (a.R < 1.17 && a.J2 >= 0.80 && a.C >= 0.69) return 'square';
  if (a.R < 1.12 && a.J2 < 0.80) return 'round';
  return 'oval';
}
// Saves the size + shape by itself once the face is measured, so "Best for you" works straight away.
var autoSaved = { t: 0, face: 0, shape: null };
function autoSave() {
  if (!BEST_FIT_ON || !measureState().ok) return;
  var face = Math.round(faceMm()), shape = faceShape(), now = Date.now();
  if (Math.abs(face - autoSaved.face) < 3 && shape === autoSaved.shape) return;
  if (now - autoSaved.t < 1500) return;
  autoSaved = { t: now, face: face, shape: shape };
  saveMyFit(face, clampPd(), shape, bridgeGuess());
}

// ---------- 3D try-on (MediaPipe face tracking + the frame's 3D model) ----------
// Falls back to the flat picture + face-api when 3D can't load (old browser, no WebGL, blocked CDN).
var t3 = null, t3Try = null;
function load3D() {
  if (t3Try) return t3Try;
  t3Try = import(new URL('js/tryon3d.js?v=20261223g', document.baseURI).href)
    .then(function (m) { return m.init().then(function () { t3 = m; frame3D(); return m; }); })
    .catch(function (e) { if (window.console) console.warn('3D try-on not available:', e); t3 = null; return null; });
  return t3Try;
}
function frame3D() {
  if (!t3 || !st.frame) return;
  var fr = st.frame, url = fr.model3d || null; fr.has3d = false;
  t3.setFrame(url).then(function (ok) { if (ok && st.frame === fr) { fr.has3d = true; refresh(); } }).catch(function () {});
}
function beautyOn() { var b = $('beauty'); return !b || b.checked; }
function beautyAmt() { var r = $('beautyAmt'); return (r ? parseFloat(r.value) : 55) / 100 * 0.85; }
function use3D() { return !!(t3 && st.mat && st.frame && st.frame.has3d && t3.hasFrame()); }
async function loadTracker() { var m = await load3D(); if (!m) await loadModels(); return m; }

// ---------- face detection (face-api, weights from js/vendor/face-models.js) ----------
var modelsReady = null;
function loadModels() {
  return modelsReady || (modelsReady = (async function () {
    if (!window.faceapi) throw new Error('library');
    var realFetch = window.fetch;
    var embedded = async function (u, o) {
      var name = String(u.url || u).split('/').pop(), e = FACE_MODELS[name];
      if (e === undefined) return realFetch(u, o);
      if (name.endsWith('.json')) return new Response(e, { headers: { 'Content-Type': 'application/json' } });
      return new Response(Uint8Array.from(atob(e), function (c) { return c.charCodeAt(0); }));
    };
    window.fetch = embedded; faceapi.env.getEnv().fetch = embedded;
    var gl = await faceapi.tf.setBackend('webgl').catch(function () { return false; });
    if (!gl) await faceapi.tf.setBackend('cpu');
    await faceapi.tf.ready();
    try { await faceapi.nets.tinyFaceDetector.loadFromUri('m'); await faceapi.nets.faceLandmark68Net.loadFromUri('m'); }
    finally { window.fetch = realFetch; }
  })());
}
function avg(a) { return { x: a.reduce(function (s, p) { return s + p.x; }, 0) / a.length, y: a.reduce(function (s, p) { return s + p.y; }, 0) / a.length }; }
function toPts(lm) { var p = lm.positions; return { eyeL: avg(p.slice(36, 42)), eyeR: avg(p.slice(42, 48)), jawL: p[0], jawR: p[16], nose: p[30], bridge: p[27] }; }
async function detect(src, size) {
  if (t3) return t3.detect(src, false);
  var all = await faceapi.detectAllFaces(src, new faceapi.TinyFaceDetectorOptions({ inputSize: size || 416, scoreThreshold: .35 })).withFaceLandmarks();
  if (!all.length) return null;
  var top = all.reduce(function (a, b) { return b.detection.box.area > a.detection.box.area ? b : a; }), p = toPts(top.landmarks);
  p.count = all.length; p.lm = top.landmarks.positions.map(function (q) { return { x: q.x, y: q.y }; }); return p;
}
function faceMsg(t) { var m = $('faceMsg'); m.textContent = t || ''; m.hidden = !t; }
function turned(p) { var m = { x: (p.eyeL.x + p.eyeR.x) / 2, y: (p.eyeL.y + p.eyeR.y) / 2 }, a = dist(m, p.jawL), b = dist(m, p.jawR); return Math.max(a, b) / Math.min(a, b) > 1.3; }
function photoWarning(p) {
  if (dist(p.eyeL, p.eyeR) < 45) return 'This face is small in the photo, so the size is unreliable. Use a closer photo.';
  if (turned(p)) return 'This face is turned, so the size is unreliable. Use a photo facing the camera.';
  if (p.count > 1) return 'Found ' + p.count + ' faces and used the largest. Use a photo of one person for a cleaner result.';
  return '';
}
function cropToFace(c, p) {
  var fw = dist(p.jawL, p.jawR), cx = (p.jawL.x + p.jawR.x) / 2, cy = (p.eyeL.y + p.eyeR.y) / 2 + fw * .2;
  var w = fw * 2.6, h = w * 1.2; if (w >= c.width * .85) return { c: c, p: p };
  w = Math.min(w, c.width); h = Math.min(h, c.height);
  var x = Math.max(0, Math.min(c.width - w, cx - w / 2)), y = Math.max(0, Math.min(c.height - h, cy - h / 2)), k = Math.min(2, 900 / w), o = document.createElement('canvas');
  o.width = Math.round(w * k); o.height = Math.round(h * k); o.getContext('2d').drawImage(c, x, y, w, h, 0, 0, o.width, o.height);
  function m(q) { return { x: (q.x - x) * k, y: (q.y - y) * k }; }
  var q = { count: p.count }; ['eyeL', 'eyeR', 'jawL', 'jawR', 'nose', 'bridge'].forEach(function (n) { q[n] = m(p[n]); }); if (p.lm) q.lm = p.lm.map(m); return { c: o, p: q };
}
function loadImg(file) { return new Promise(function (ok, no) { var u = URL.createObjectURL(file), i = new Image(); i.onload = function () { ok(i); }; i.onerror = function () { no(new Error('image')); }; i.src = u; }); }
function fitTo(i, max) { var k = Math.min(1, max / Math.max(i.naturalWidth, i.naturalHeight)), c = document.createElement('canvas'); c.width = Math.round(i.naturalWidth * k); c.height = Math.round(i.naturalHeight * k); c.getContext('2d').drawImage(i, 0, 0, c.width, c.height); return c; }

// ---------- glasses the person is already wearing ----------
// Found by the lines a frame makes around the eyes; painted away so our frame sits on a clean face.
var glassView = document.createElement('canvas'), glassPatchCanvas = document.createElement('canvas'), glassPatch = null;
function hideGlasses() { if (MEASURING) return false; var b = $('noGlass'); return !!(st.glassOn && glassPatch && window.NoGlasses && (!b || b.checked)); }
function shownSource() {
  if (!hideGlasses()) return st.source;
  if (glassView.width !== st.w || glassView.height !== st.h) { glassView.width = st.w; glassView.height = st.h; }
  glassView.getContext('2d').drawImage(st.source, 0, 0, st.w, st.h);
  NoGlasses.drawPatch(glassView, glassPatch);
  return glassView;
}
function setGlasses(on) {
  st.glassOn = on; if (!on) glassPatch = null;
  var bar = $('glassBar'); if (bar) bar.hidden = !on;
  var tip = $('glassTip');
  if (tip) tip.textContent = st.live ? 'Glasses found, so we hid them. For the best look, take them off and tap "Photo in 3 s".' : 'Glasses found, so we hid them.';
}
function checkGlasses(c, lm) {
  if (!window.NoGlasses || !lm) { setGlasses(false); return; }
  try { var r = NoGlasses.check(c, lm); setGlasses(r.on); if (r.on) glassPatch = NoGlasses.makePatch(c, lm, glassPatchCanvas); }
  catch (e) { setGlasses(false); }
}

async function useFacePhoto(file) {
  stopLive(); faceMsg('Looking for a face…');
  try { var i = await loadImg(file); await useFaceCanvas(fitTo(i, 1000), 'Your photo'); }
  catch (e) { faceMsg(e.message === 'image' ? 'That file could not be opened as an image. Try a JPG or PNG.' : 'Face scanning could not load. Check your connection and reload the page.'); }
}
async function useFaceCanvas(c, tag, note) {
  justSaved = false; st.photoOk = false; setGlasses(false); st.mat = null;
  if (!t3Try) faceMsg('Loading the 3D try-on…');
  await loadTracker(); var p = await detect(c);
  if (!p) { faceMsg('No face found. Use a bright, front-facing photo with the whole face in view.'); return; }
  st.photoOk = dist(p.eyeL, p.eyeR) >= 45 && !turned(p);
  var z = cropToFace(c, p);
  if (t3 && z.c !== c) { var p2 = await t3.detect(z.c, false); if (p2) z.p = p2; }
  st.mat = z.p.mat || null; delete z.p.mat; st.lm = z.p.lm || null;
  st.source = z.c; st.w = z.c.width; st.h = z.c.height; st.pts = z.p;
  checkGlasses(z.c, z.p.lm); st.real = true; sideHint(true);
  setTag(tag, false);
  faceMsg(photoWarning(p) || note || ''); infoKey = ''; refresh();
}

// ---------- live camera (needs HTTPS — works on the Netlify site) ----------
function liveAllowed() { var fp = document.featurePolicy; return !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia) && (!fp || !fp.allowsFeature || fp.allowsFeature('camera')); }
function setTag(text, live) {
  var t = $('faceTag'); if (!t) return;
  t.textContent = text; t.classList.toggle('is-live', live);
  var m = $('tryon-mirror'); if (m) m.classList.toggle('is-live', live);
}
function stopLive() { if (!st.live) return; st.live.stream.getTracks().forEach(function (t) { t.stop(); }); st.live = null; st.mat = null; st.lm = null; if (t3) t3.resetSmooth(); $('liveLabel').textContent = 'Start camera'; faceMsg(''); setGlasses(false); showTimer(false); if (st.sample) { st.source = st.sample.source; st.w = st.sample.w; st.h = st.sample.h; st.pts = st.sample.pts; setTag('Sample face', false); st.real = false; sideHint(false); infoKey = ''; refresh(); } }
async function startLive() {
  if (st.live) { stopLive(); return; }
  justSaved = false;
  faceMsg('Starting camera…');
  try {
    var stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 960 } }, audio: false });
    if (!t3Try) faceMsg('Loading the 3D try-on…'); await loadTracker();
    var v = document.createElement('video'); v.playsInline = true; v.muted = true; v.srcObject = stream; await v.play();
    var c = document.createElement('canvas'); c.width = v.videoWidth || 640; c.height = v.videoHeight || 480; var g = c.getContext('2d');
    var live = { stream: stream, target: null, miss: 0, canvas: c, gs: 0 }; st.live = live; st.real = true; infoKey = ''; sideHint(false); setGlasses(false); showTimer(true); resetMeasure();
    $('liveLabel').textContent = 'Stop camera'; setTag('LIVE', true); faceMsg('Look at the camera.');
    st.source = c; st.w = c.width; st.h = c.height; st.pts = null;
    var paint = function () {
      if (st.live !== live) return;
      g.save(); g.translate(c.width, 0); g.scale(-1, 1); g.drawImage(v, 0, 0, c.width, c.height); g.restore();
      if (live.target) { var o = st.pts || live.target, n = {}; Object.keys(live.target).forEach(function (k) { n[k] = { x: o[k].x + (live.target[k].x - o[k].x) * .45, y: o[k].y + (live.target[k].y - o[k].y) * .45 }; }); st.pts = n; }
      else st.pts = null;
      refresh(); requestAnimationFrame(paint);
    };
    var scan = async function () {
      while (st.live === live) {
        var p = await detect(c, 224);
        if (st.live !== live) break;          // camera was stopped while detecting
        if (p) { live.miss = 0; delete p.count; var lm = p.lm; delete p.lm; live.target = p; st.lm = lm;
          if (window.NoGlasses && !turned(p)) {
            try {
              var gc = NoGlasses.check(c, lm); live.gs = live.gs * .75 + (gc.on ? .25 : 0);
              if (live.gs > .6 && !st.glassOn) setGlasses(true); else if (live.gs < .25 && st.glassOn) setGlasses(false);
            } catch (e) {}
          }
          if (st.glassOn) { try { glassPatch = NoGlasses.makePatch(c, lm, glassPatchCanvas); } catch (e) { glassPatch = null; } }
          if (!turned(p)) { st.facing = true; faceMsg(''); noteWidth(p); }
          else { st.facing = false; faceMsg('Face the camera for the size reading.'); } }
        else if (++live.miss > 4) { live.target = null; st.facing = false; faceMsg('Looking for a face…'); }
        await new Promise(function (r) { setTimeout(r, 0); });
      }
    };
    // MediaPipe: find the face on every frame (fast enough), so the frame stays stuck to the face
    var n3 = 0;
    var paint3 = async function () {
      if (st.live !== live) return;
      g.save(); g.translate(c.width, 0); g.scale(-1, 1); g.drawImage(v, 0, 0, c.width, c.height); g.restore();
      var p = null; try { p = await t3.detect(c, true); } catch (e) { p = null; }
      if (st.live !== live) return;
      if (p) {
        live.miss = 0; var lm = p.lm; st.lm = lm; st.mat = p.mat; delete p.lm; delete p.mat; delete p.count; st.pts = p;
        if (window.NoGlasses && (++n3 % 6 === 0)) {
          try {
            if (!turned(p)) { var gc = NoGlasses.check(c, lm); live.gs = live.gs * .75 + (gc.on ? .25 : 0);
              if (live.gs > .6 && !st.glassOn) setGlasses(true); else if (live.gs < .25 && st.glassOn) setGlasses(false); }
            if (st.glassOn) glassPatch = NoGlasses.makePatch(c, lm, glassPatchCanvas);
          } catch (e) { glassPatch = null; }
        }
        if (!turned(p)) { if (!st.facing) faceMsg(''); st.facing = true; noteWidth(p); }
        else { if (st.facing !== false) faceMsg('Face the camera for the size reading.'); st.facing = false; }
      } else if (++live.miss > 4) { st.pts = null; st.mat = null; st.lm = null; if (t3) t3.resetSmooth(); st.facing = false; faceMsg('Looking for a face…'); }
      refresh(); requestAnimationFrame(paint3);
    };
    if (t3) paint3(); else { paint(); scan(); }
  } catch (e) { stopLive(); faceMsg('The camera is not available. Allow camera access, or use a photo instead.'); }
}

// ---------- 3-second photo (take glasses off, then put them back on to look) ----------
function showTimer(on) { var b = $('timerBtn'); if (b) b.hidden = !on; var s = $('timerSep'); if (s) s.hidden = !on; }
function photoTimer() {
  var live = st.live; if (!live || st.counting) return;
  var n = 3, el = $('countdown'); st.counting = true;
  (function tick() {
    if (st.live !== live) { st.counting = false; if (el) el.hidden = true; return; }
    if (n > 0) { if (el) { el.textContent = n; el.hidden = false; } n--; setTimeout(tick, 1000); return; }
    if (el) el.hidden = true; st.counting = false;
    var snap = document.createElement('canvas'); snap.width = live.canvas.width; snap.height = live.canvas.height;
    snap.getContext('2d').drawImage(live.canvas, 0, 0);
    stopLive(); faceMsg('Looking for a face…');
    useFaceCanvas(snap, 'Your photo', 'Photo taken. You can put your glasses back on now.').catch(function () { faceMsg('Face scanning could not load. Check your connection and reload the page.'); });
  })();
}

// ---------- page setup ----------
// Works on fit.html (full page) and inside the product page pop-up.
function setText(id, v) { var e = $(id); if (e) e.textContent = v; }
var onFitPage = document.body.dataset.page === 'fit';

function showProduct(p, colour) {
  fitProduct = p; fitColour = colour && p.colours.indexOf(colour) !== -1 ? colour : p.colours[0];
  loadFrame(p, fitColour); infoKey = '';
  var s = sizeOf(p);
  var size = $('fit-size'); if (size) size.innerHTML = '<b>' + s.lens + '□' + s.bridge + '-' + s.temple + '</b> · lens ' + s.lens + ' mm · bridge ' + s.bridge + ' mm · temple ' + s.temple + ' mm';
  var shops = $('fit-shops'); if (shops) shops.href = 'product.html?id=' + p.id + '#shops';
  if (onFitPage && !params.get('measure')) {
    var listPage = p.type === 'sunglasses' ? 'sunglasses.html' : 'frames.html';
    $('fit-crumb').innerHTML = '<a href="index.html">Home</a> / <a href="' + listPage + '">' + (p.type === 'sunglasses' ? 'Sunglasses' : 'Frames') + '</a> / <a href="product.html?id=' + p.id + '">' + p.name + '</a> / Try on';
    setText('fit-name', 'TRY ON ' + p.name.toUpperCase() + '.');
    document.title = 'Try on ' + p.name + ' — PHILLIZ';
    if (!params.get('measure')) history.replaceState(null, '', 'fit.html?id=' + p.id);
  }
  refresh();
}

var picker = $('fit-select');
if (picker) {
  picker.innerHTML = PRODUCTS.map(function (p) { return '<option value="' + p.id + '">' + p.name + ' · ' + p.id + '</option>'; }).join('');
  picker.value = fitProduct.id;
  picker.addEventListener('change', function () { var id = this.value; showProduct(PRODUCTS.find(function (p) { return p.id === id; })); });
}

$('facePick').onchange = function (e) { var f = e.target.files[0]; if (f) useFacePhoto(f); e.target.value = ''; };
['pd', 'lift', 'guides'].forEach(function (i) { $(i).addEventListener('input', function () { infoKey = ''; refresh(); }); });
$('liveBtn').onclick = startLive; $('liveBtn').hidden = !liveAllowed();
if ($('timerBtn')) $('timerBtn').onclick = photoTimer;
if ($('noGlass')) $('noGlass').addEventListener('change', function () { refresh(); });
['beauty', 'beautyAmt'].forEach(function (id) { var e = $(id); if (e) e.addEventListener('input', function () { refresh(); }); });
if ($('saveFit')) $('saveFit').onclick = onSaveFit;
if ($('remeasure')) $('remeasure').onclick = function () { resetMeasure(); refresh(); };
if (myFit() && myFit().pd) $('pd').value = myFit().pd;   // reuse the pupil distance they saved with

st.sample = drawSampleFace();
st.source = st.sample.source; st.w = st.sample.w; st.h = st.sample.h; st.pts = st.sample.pts;
showProduct(fitProduct);
if (document.fonts && document.fonts.ready) document.fonts.ready.then(render);

// fit.html?measure=1 — came from "Measure my face" on a listing page
if (onFitPage && params.get('measure')) {
  document.body.classList.add('measuring');
  setText('fit-name', 'MEASURE YOUR FACE.');
  document.title = 'Measure your face — PHILLIZ';
  $('fit-crumb').innerHTML = '<a href="index.html">Home</a> / <a href="' + backList() + '">' + (backList() === 'sunglasses.html' ? 'Sunglasses' : 'Frames') + '</a> / Measure your face';
  if (liveAllowed()) startLive();
}

// Used by the product page pop-up
// ---------- choose: live camera or a photo (remembers the last choice) ----------
function savedWay() { try { return localStorage.getItem('philliz-tryon-way'); } catch (e) { return null; } }
function saveWay(w) { try { localStorage.setItem('philliz-tryon-way', w); } catch (e) {} }
// on a photo, point to the live camera for the side view
function sideHint(on) { var h = $('sideHint'); if (h) h.hidden = !(on && liveAllowed()); }
if ($('sideHint')) $('sideHint').onclick = function () { saveWay('live'); sideHint(false); startLive(); };
function photoStep(on) { var c = $('tryChoose'), p = $('photoStep'); if (!c || !p) return; c.classList.toggle('step2', on); p.hidden = !on; }
function showChoice(on) { var c = $('tryChoose'); if (c) c.hidden = !on; photoStep(false); }
// Phones already ask "take photo or choose" themselves; computers go straight to files, so we ask.
function isPhone() { return (window.matchMedia && matchMedia('(pointer: coarse)').matches) || /Android|iPhone|iPad|iPod/i.test(navigator.userAgent); }
function takePhotoNow() { showChoice(false); startLive().then(function () { if (st.live) { faceMsg('Get ready…'); setTimeout(photoTimer, 700); } }); }
if ($('chooseLive')) {
  if (!liveAllowed()) $('chooseLive').hidden = true;
  $('chooseLive').onclick = function () { saveWay('live'); showChoice(false); startLive(); };
  $('choosePhoto').onclick = function () {
    saveWay('photo');
    if ($('photoStep') && liveAllowed() && !isPhone()) { photoStep(true); return; }
    showChoice(false); $('facePick').click();
  };
  if ($('takeNow')) {
    $('takeNow').onclick = takePhotoNow;
    $('pickFile').onclick = function () { showChoice(false); $('facePick').click(); };
    $('chooseBack').onclick = function () { photoStep(false); };
  }
}

// Used by the product page pop-up. how: true = start the camera, 'choose' = ask (or use the last choice)
window.fitOpen = function (id, colour, how) {
  showProduct(PRODUCTS.find(function (p) { return p.id === id; }) || fitProduct, colour);
  if (st.live || st.real) { showChoice(false); return; }
  if (how === 'choose') {
    if (savedWay() === 'live' && liveAllowed()) { showChoice(false); startLive(); }
    else showChoice(true);
  } else if (how && liveAllowed()) startLive();
};
window.fitSetColour = function (colour) { if (st.frame) showProduct(st.frame.p, colour); };
window.fitClose = stopLive;
