// =========================================================
// PHILLIZ — builds the pages from js/data.js
// Each page's <body> has data-page="home | frame | sunglasses | product | shops"
// =========================================================

var page = document.body.dataset.page;
var params = new URLSearchParams(window.location.search);
// kids frames are only compared with kids frames: on the Kids page, or on a kids frame's own page
var KIDS_PAGE = !!document.body.dataset.kids || ((page === 'product' || page === 'fit') && PRODUCTS.some(function (p) { return p.id === params.get('id') && p.gender === 'kids'; }));

// ---------- ARCHIVE: sunglasses stay in the admin but are hidden on the site ----------
// Turn them back on in the admin (Shops & WhatsApp → "Show sunglasses on the website").
var SUN_ON = typeof SETTINGS !== 'undefined' && SETTINGS.showSunglasses === true;
if (SUN_ON) document.documentElement.classList.add('sun-on');
else {
  var sunIds = PRODUCTS.filter(function (p) { return p.type === 'sunglasses'; }).map(function (p) { return p.id; });
  if (page === 'sunglasses' || (page === 'product' && sunIds.indexOf(params.get('id')) >= 0)) location.replace('frames.html');
  PRODUCTS = PRODUCTS.filter(function (p) { return p.type !== 'sunglasses'; });
}

// ---------- Small helpers ----------
function $(id) { return document.getElementById(id); }

function findShop(id) {
  return SHOPS.find(function (s) { return s.id === id; });
}

function cap(word) {
  return word.charAt(0).toUpperCase() + word.slice(1);
}

// ---------- MY FIT: the customer's face width, saved on this device only ----------
// Measured once in the try-on (camera or photo). Only the number is kept — no photo, no account.
var BEST_FIT_ON = true;    // "Best for you": size + face shape. false = turn it off.
var MYFIT_KEY = 'philliz-fit';
var MYFIT_GOOD = 6, MYFIT_OK = 12;   // mm: within 6 = fits, within 12 = a little off
function myFit() {
  if (!BEST_FIT_ON) return null;
  try { var f = JSON.parse(localStorage.getItem(MYFIT_KEY)); return f && f.face > 100 && f.face < 190 ? f : null; }
  catch (e) { return null; }
}
function saveMyFit(faceMm, pd, shape, bridge, scans) {
  var old = null; try { old = JSON.parse(localStorage.getItem(MYFIT_KEY)); } catch (e) {}
  // a shape the customer picked themselves is kept until they measure again on purpose
  var keep = old && old.shapeByUser && FACE_SUITS[old.shape];
  var rec = { face: Math.round(faceMm), pd: pd, date: Date.now(), shape: keep ? old.shape : (shape || (old && old.shape) || null), shapeByUser: !!keep,
    bridge: stableBridge(bridge) || (old && old.bridge) || null, lensC: lensCenter(faceMm), scans: scans || 1 };
  try { localStorage.setItem(MYFIT_KEY, JSON.stringify(rec)); }
  catch (e) { return false; }
  window.dispatchEvent(new Event('myfitchange')); return true;
}
// the customer corrects the face shape guess
function setMyShape(shape) {
  var f = myFit(); if (!f || !FACE_SUITS[shape]) return;
  f.shape = shape; f.shapeByUser = true;
  try { localStorage.setItem(MYFIT_KEY, JSON.stringify(f)); } catch (e) { return; }
  window.dispatchEvent(new Event('myfitchange'));
}
function forgetMyFit() {
  try { localStorage.removeItem(MYFIT_KEY); } catch (e) {}
  window.dispatchEvent(new Event('myfitchange'));
}
function frameSize(p) {
  if (p.fit) return p.fit;
  var m = /(\d+)\D+(\d+)\D+(\d+)/.exec(p.size || '');
  return m ? { lens: +m[1], bridge: +m[2], temple: +m[3] } : null;
}
// The frame size that suits a face, written like the size on a frame arm: lens □ bridge – arm
// lens: the frame front (2 lenses + bridge + 14 mm end pieces) should be about as wide as the face, give or take 4 mm
// bridge: from the gap between the eyes (rough); arm: from head size (a camera can't see the ears)
function armFor(face) { return face < 136 ? 140 : face <= 146 ? 145 : 150; }
// Steady sizes: the lens range only moves when the face reading clearly moves (not when it wobbles),
// and it does not depend on the bridge guess (worked out with a standard 18 mm bridge).
function savedFit() { try { var f = JSON.parse(localStorage.getItem(MYFIT_KEY)); return f && f.face ? f : null; } catch (e) { return null; } }
function lensCenter(face) {
  var c = (face - 18 - 14) / 2, f = savedFit();
  if (f && f.lensC && Math.abs(c - f.lensC) < 1.25) return f.lensC;   // within ±2.5 mm of face: keep the same size
  return Math.round(c);
}
function stableBridge(b) {
  var f = savedFit(); if (!b) return b;
  return f && f.bridge && Math.abs(b - f.bridge) <= 1 ? f.bridge : b;
}
function sizeFor(face, bridge, lensC) {
  var c = lensC || lensCenter(face), b = stableBridge(bridge) || 18, lo = c - 2, hi = c + 2, t = armFor(face);
  return { lens: [lo, hi], bridge: [b - 1, b + 1], arm: t,
    html: '<span class="sz">' + lo + '–' + hi + '</span><span class="sz-box">□</span><span class="sz">' + (b - 1) + '–' + (b + 1) + '</span><span class="sz-dash">–</span><span class="sz">' + t + '</span>',
    text: lo + '–' + hi + ' □ ' + (b - 1) + '–' + (b + 1) + ' – ' + t };
}
function sizeText(p) { var s = frameSize(p); return s ? s.lens + ' □ ' + s.bridge + ' – ' + s.temple : ''; }
// "Best fits for you: M921, KN6100, KN949" (the closest sizes — there is always a best fit)
function sizeNote(face, type) {
  var list = myFit() ? bestPicks(type) : PRODUCTS.filter(function (p) { return p.type === type && frameWidth(p) && (p.gender === 'kids') === KIDS_PAGE; })
    .sort(function (a, b) { return Math.abs(frameWidth(a) - face) - Math.abs(frameWidth(b) - face); }).slice(0, 3);
  return list.length ? 'Best fits for you: ' + list.map(function (p) { return '<b>' + p.id + '</b> (' + sizeText(p) + ')'; }).join(', ') + '.' : '';
}
function frameWidth(p) { var s = frameSize(p); return s ? 2 * s.lens + s.bridge + 14 : null; }   // +14 mm for the end pieces
// ---------- FACE SHAPE: which frame shapes usually suit each face (from the face-shape chart) ----------
// Edit these lists to match your own advice. 'rimless' matches any rimless frame.
var FACE_NAMES = { oval: 'Oval', round: 'Round', square: 'Square', heart: 'Heart', diamond: 'Diamond', long: 'Long' };
var FACE_SUITS = {
  oval:    ['cat-eye', 'rectangle', 'square', 'aviator'],
  round:   ['rectangle', 'square', 'aviator'],
  square:  ['round', 'aviator'],
  heart:   ['round', 'aviator', 'rimless'],
  diamond: ['square', 'aviator'],
  long:    ['square', 'aviator']
};
function suits(p, face) { var s = FACE_SUITS[face]; return !!s && (s.indexOf(p.shape) > -1 || (p.rim === 'rimless' && s.indexOf('rimless') > -1)); }
function myShape() { var f = myFit(); return f && FACE_SUITS[f.shape] ? f.shape : null; }
// lower = better for this customer: size first, then face shape
function bestRank(p) {
  var r = fitFor(p), sh = myShape();
  var size = r ? { good: 0, warn: 1, bad: 2 }[r.cls] : 1;
  return size * 2 + (sh && !suits(p, sh) ? 1 : 0) + (r ? r.abs / 1000 : 0.5);
}
function faceShapeOptions(sel) {
  return Object.keys(FACE_NAMES).map(function (k) { return '<option value="' + k + '"' + (k === sel ? ' selected' : '') + '>' + FACE_NAMES[k] + '</option>'; }).join('');
}
// { gap, abs, cls: good | warn | bad, label } or null if not measured
// There is always a best fit: the 3 closest of each type, plus any within a few mm
var bestCache = { key: '', ids: {} };
function bestFitIds(type) {
  var f = myFit(); if (!f) return {};
  var key = f.face + '|' + type + '|' + KIDS_PAGE;
  if (bestCache.key === key) return bestCache.ids;
  // kids frames are compared with kids frames (on the Kids page), adult frames with adult frames
  var list = PRODUCTS.filter(function (p) { return p.type === type && frameWidth(p) && (p.gender === 'kids') === KIDS_PAGE; })
    .sort(function (a, b) { return Math.abs(frameWidth(a) - f.face) - Math.abs(frameWidth(b) - f.face); });
  var ids = {};
  list.forEach(function (p, i) { if (i < 3 || Math.abs(frameWidth(p) - f.face) <= MYFIT_GOOD) ids[p.id] = true; });
  bestCache = { key: key, ids: ids };
  return ids;
}
function fitFor(p) {
  var f = myFit(), w = frameWidth(p); if (!f || !w) return null;
  var gap = w - f.face, a = Math.abs(gap), wide = gap > 0, best = !!bestFitIds(p.type)[p.id];
  return { gap: gap, abs: Math.round(a), cls: best ? 'good' : a <= MYFIT_OK ? 'warn' : 'bad',
    label: best ? 'Best fit' : a <= MYFIT_OK ? (wide ? 'A little wide' : 'A little narrow') : (wide ? 'Too wide' : 'Too narrow') };
}
// the best picks for this customer (size first, then face shape), e.g. for "Best fits for you: …"
function bestPicks(type, n) {
  return PRODUCTS.filter(function (p) { return p.type === type && frameWidth(p) && (p.gender === 'kids') === KIDS_PAGE; })
    .sort(function (a, b) { return bestRank(a) - bestRank(b); }).slice(0, n || 3);
}

// ---------- Frame drawing (used until you add real photos) ----------
// Draws a front view: rims in the frame colour, tinted lenses, bridge, hinges.
var LENS_SHAPES = {
  'round':     'M80 16 A46 46 0 1 0 80.1 16 Z',
  'square':    'M38 24 H124 Q136 24 136 36 V86 Q136 100 122 100 H38 Q26 100 26 86 V36 Q26 24 38 24 Z',
  'cat-eye':   'M24 32 Q40 14 92 22 L130 28 Q140 32 136 56 Q128 98 80 98 Q34 96 28 62 Z',
  'aviator':   'M30 30 Q80 20 132 30 Q140 34 134 60 Q122 106 78 102 Q34 98 28 56 Z',
  'rectangle': 'M34 34 H126 Q136 34 136 44 V82 Q136 92 126 92 H34 Q24 92 24 82 V44 Q24 34 34 34 Z'
};
var GRADIENTS = {
  'Black':        ['#2A2A2A', '#121212', '#2E2E2E'],
  'Tortoise':     ['#2B170B', '#8A5A2B', '#C98A4B'],
  'Navy':         ['#2C4C82', '#1F3A68', '#132649'],
  'Gold':         ['#E6CB7A', '#B8913C', '#E9D28E'],
  'Silver':       ['#D3D8DD', '#9AA3AD', '#D6DBE0'],
  'Crystal Grey': ['#C3CAD2', '#9AA3AD', '#C8CED5'],
  'Rose':         ['#E8B9B0', '#C98F86', '#EBC4BC'],
  'Smoke Crystal': ['#8A7A64', '#5E5142', '#9C8C74']
};
var drawCount = 0;

function frameSVG(product, colourName) {
  var id = 'grad' + (drawCount++);
  var g = GRADIENTS[colourName] || GRADIENTS['Black'];
  var lens = LENS_SHAPES[product.shape] || LENS_SHAPES['round'];
  var metal = product.material === 'metal' || product.material === 'titanium';
  var round = product.shape === 'round';
  var rimW = metal ? 3.5 : 10;
  var barW = metal ? 3 : 9;
  var bridge = round ? 'M122 52 Q150 38 178 52' : (metal ? 'M136 38 Q150 28 164 38 M136 52 Q150 46 164 52' : 'M136 44 Q150 34 164 44');
  var hinges = round ? 'M36 48 L12 44 M264 48 L288 44' : 'M26 38 L8 36 M274 38 L292 36';
  var tint = product.type === 'sunglasses' ? 'fill="#1E2A36" opacity="0.82"' : 'fill="#CFDCE6" opacity="0.35"';
  var mirror = 'transform="translate(300 0) scale(-1 1)"';
  var stroke = 'fill="none" stroke="url(#' + id + ')" stroke-width="' + rimW + '" stroke-linejoin="round"';

  return '<svg class="frame-svg" viewBox="0 0 300 120" aria-hidden="true">' +
    '<defs><linearGradient id="' + id + '" x1="0" y1="0" x2="1" y2="1">' +
      '<stop offset="0" stop-color="' + g[0] + '"/><stop offset="0.45" stop-color="' + g[1] + '"/><stop offset="1" stop-color="' + g[2] + '"/>' +
    '</linearGradient></defs>' +
    '<ellipse cx="150" cy="113" rx="118" ry="4" fill="#0B2A5B" opacity="0.07"/>' +
    '<path d="' + lens + '" ' + tint + '/><path d="' + lens + '" ' + tint + ' ' + mirror + '/>' +
    '<path d="' + lens + '" ' + stroke + '/><path d="' + lens + '" ' + stroke + ' ' + mirror + '/>' +
    '<path d="' + bridge + '" fill="none" stroke="url(#' + id + ')" stroke-width="' + barW + '" stroke-linecap="round"/>' +
    '<path d="' + hinges + '" stroke="url(#' + id + ')" stroke-width="' + barW + '" stroke-linecap="round"/>' +
    '<path d="M32 36 Q42 30 58 30" fill="none" stroke="#FFFFFF" stroke-width="2" opacity="0.5" stroke-linecap="round"/>' +
  '</svg>';
}

// Photos for one colour: { front, side, model3d } (any can be missing)
function photosFor(product, colourName) {
  return (product.photos && product.photos[colourName]) || {};
}

// Any .glb for this product: the colour's own, else the first one found
function modelFor(product, colourName) {
  var own = photosFor(product, colourName).model3d;
  if (own) return own;
  var all = product.photos || {};
  for (var c in all) { if (all[c].model3d) return all[c].model3d; }
  return '';
}

function photoOrDrawing(product, colourName) {
  var front = photosFor(product, colourName).front;
  if (front) {
    return '<img src="' + front + '" alt="' + product.name + ', ' + colourName + ', front">';
  }
  if (product.photo) {
    return '<img src="' + product.photo + '" alt="' + product.name + ', ' + colourName + '">';
  }
  return frameSVG(product, colourName);
}

var ICON_HEART = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.5-7 10-7 10z"/></svg>';
var ICON_3D    = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="M12 2.8 20 7.2v9.6L12 21.2 4 16.8V7.2z"/><path d="M4 7.2 12 11.6l8-4.4M12 11.6v9.6"/></svg>';
var ICON_AR    = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M3 8V5a2 2 0 0 1 2-2h3M16 3h3a2 2 0 0 1 2 2v3M21 16v3a2 2 0 0 1-2 2h-3M8 21H5a2 2 0 0 1-2-2v-3"/><circle cx="12" cy="12" r="4"/></svg>';
var ICON_PIN   = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2a7 7 0 0 0-7 7c0 5.3 7 13 7 13s7-7.7 7-13a7 7 0 0 0-7-7zm0 9.5a2.5 2.5 0 1 1 0-5 2.5 2.5 0 0 1 0 5z"/></svg>';

// Card pictures: the 45° picture first (if made), the front on hover; otherwise front, then side on hover
function cardPics(p, name) {
  var ph = photosFor(p, name);
  if (ph.angle) return { main: '<img src="' + ph.angle + '" alt="' + p.name + ', ' + name + '">', hover: ph.front || '' };
  return { main: photoOrDrawing(p, name), hover: ph.side || '' };
}

// ---------- One product card (used on home, frames, sunglasses) ----------
function cardHTML(p) {
  var link = 'product.html?id=' + p.id;
  var dots = p.colours.map(function (c) {
    return '<button type="button" class="dot' + (c === p.colours[0] ? ' active' : '') + '" style="background:' + COLOURS[c] + '" title="' + c + '" aria-label="Show ' + c + '" data-colour="' + c + '"></button>';
  }).join('');
  var shopCount = p.shops.length + (p.shops.length === 1 ? ' shop' : ' shops');
  var detail = cap(p.shape) + ' · ' + (p.type === 'sunglasses' ? (p.polarised ? 'Polarised' : cap(p.material)) : cap(p.material));

  var pics = cardPics(p, p.colours[0]);
  return '' +
    '<article class="card" data-id="' + p.id + '">' +
      '<div class="card-photo">' +
        '<a href="' + link + '" class="card-photo-link' + (pics.hover ? ' has-side' : '') + '" aria-label="' + p.name + '">' +
          pics.main +
          (pics.hover ? '<img class="card-side" src="' + pics.hover + '" alt="">' : '') +
        '</a>' +
        '<div class="card-badges">' +
          (p.isNew ? '<span class="badge-new">NEW</span>' : '') +
          (fitFor(p) && fitFor(p).cls === 'good' ? '<span class="badge-fit">' + (myShape() && suits(p, myShape()) ? 'BEST FOR YOU' : 'BEST FIT') + '</span>' : '') +
        '</div>' +
        '<div class="card-icons">' +
          (modelFor(p, p.colours[0]) ? '<button type="button" class="icon-btn card-3d-btn" aria-pressed="false" aria-label="See ' + p.name + ' in 3D" title="See in 3D">' + ICON_3D + '</button>' : '') +
          '<a href="' + link + '#try-on" class="icon-btn" aria-label="Try on ' + p.name + '">' + ICON_AR + '</a>' +
          '<button class="icon-btn save-btn" type="button" aria-label="Save ' + p.name + '">' + ICON_HEART + '</button>' +
        '</div>' +
        '<div class="card-dots">' + dots + '</div>' +
      '</div>' +
      '<div class="card-body">' +
        '<div class="card-title"><a href="' + link + '" class="card-name">' + p.name + '</a><span class="card-code">' + p.id + '</span></div>' +
        '<span class="card-detail">' + detail + '</span>' +
        (frameSize(p) ? '<span class="card-size' + (fitFor(p) && fitFor(p).cls === 'good' ? ' mine' : '') + '" title="lens width □ bridge – arm length">' + sizeText(p) + '</span>' : '') +
        (p.shops.length ? '<span class="card-shops">' + ICON_PIN + 'At ' + shopCount + '</span>' : '<span class="card-shops ask">' + ICON_PIN + 'Ask a shop</span>') +
      '</div>' +
    '</article>';
}

// Wide sky tile placed inside the grid after the first row
var FEATURE_TILE = '' +
  '<a href="shops.html" class="feature-tile">' +
    '<div><div class="feature-title">TRY THEM ON IN PERSON.</div>' +
    '<div class="feature-text">Every style here is at optical shops across Singapore.</div></div>' +
    '<span class="btn btn-red">Find a Shop →</span>' +
  '</a>';

// Colour dots on cards: show that colour's picture, and open the product page on it
document.addEventListener('click', function (e) {
  var dot = e.target.closest('.card-dots .dot');
  if (!dot) return;
  e.preventDefault(); e.stopPropagation();
  var card = dot.closest('.card'), id = card && card.dataset.id, name = dot.dataset.colour;
  var p = id && PRODUCTS.filter(function (x) { return x.id === id; })[0];
  if (!p) return;
  card.querySelectorAll('.card-dots .dot').forEach(function (d) { d.classList.toggle('active', d === dot); });
  var mv = card.querySelector('.card-3d model-viewer');
  if (mv) { var src3 = modelFor(p, name); if (src3 && mv.getAttribute('src') !== src3) { card.querySelector('.card-3d').classList.add('loading'); mv.setAttribute('src', src3); } }
  var link = card.querySelector('.card-photo-link'), pics = cardPics(p, name);
  link.innerHTML = pics.main + (pics.hover ? '<img class="card-side" src="' + pics.hover + '" alt="">' : '');
  link.classList.toggle('has-side', !!pics.hover);
  var q = '?id=' + p.id + '&colour=' + encodeURIComponent(name);
  card.querySelectorAll('a[href^="product.html"]').forEach(function (a) {
    a.setAttribute('href', 'product.html' + q + (a.getAttribute('href').indexOf('#') > -1 ? a.getAttribute('href').slice(a.getAttribute('href').indexOf('#')) : ''));
  });
});

// 3D button on cards: swaps the picture for a turning 3D frame (only one card at a time)
var card3dViewer = null;
function loadModelViewer() {
  if (!card3dViewer) {
    card3dViewer = new Promise(function (ok, no) {
      if (window.customElements && customElements.get('model-viewer')) return ok();
      var s = document.createElement('script'); s.type = 'module'; s.src = 'js/vendor/model-viewer.min.js';
      s.onload = ok; s.onerror = function () { card3dViewer = null; no(); };
      document.head.appendChild(s);
    });
  }
  return card3dViewer;
}
function close3d(card) {
  var box = card.querySelector('.card-3d');
  if (box) box.remove();
  card.classList.remove('is-3d');
  var b = card.querySelector('.card-3d-btn');
  if (b) b.setAttribute('aria-pressed', 'false');
}
document.addEventListener('click', function (e) {
  var btn = e.target.closest('.card-3d-btn');
  if (!btn) return;
  e.preventDefault(); e.stopPropagation();
  var card = btn.closest('.card'), id = card && card.dataset.id;
  var p = id && PRODUCTS.filter(function (x) { return x.id === id; })[0];
  if (!p) return;
  if (card.classList.contains('is-3d')) { close3d(card); return; }
  document.querySelectorAll('.card.is-3d').forEach(close3d);
  var active = card.querySelector('.card-dots .dot.active');
  var src = modelFor(p, active ? active.dataset.colour : p.colours[0]);
  if (!src) return;
  card.classList.add('is-3d');
  btn.setAttribute('aria-pressed', 'true');
  var box = document.createElement('div');
  box.className = 'card-3d loading';
  box.innerHTML = '<span class="card-3d-spin" aria-hidden="true"></span><span class="card-3d-hint">Drag to turn</span>';
  card.querySelector('.card-photo').insertBefore(box, card.querySelector('.card-badges'));
  loadModelViewer().then(function () {
    if (!card.classList.contains('is-3d')) return;
    var mv = document.createElement('model-viewer');
    mv.setAttribute('src', src);
    mv.setAttribute('alt', '3D view of ' + p.name);
    ['camera-controls', 'auto-rotate'].forEach(function (a) { mv.setAttribute(a, ''); });
    mv.setAttribute('auto-rotate-delay', '0');
    mv.setAttribute('rotation-per-second', '25deg');
    mv.setAttribute('camera-orbit', '40deg 75deg auto');
    mv.setAttribute('disable-zoom', '');
    mv.setAttribute('min-camera-orbit', 'auto 55deg auto');
    mv.setAttribute('max-camera-orbit', 'auto 90deg auto');
    mv.setAttribute('interaction-prompt', 'none');
    mv.setAttribute('shadow-intensity', '0.6');
    mv.setAttribute('exposure', '1.1');
    mv.addEventListener('load', function () { box.classList.remove('loading'); });
    mv.addEventListener('error', function () { close3d(card); });
    box.appendChild(mv);
  }).catch(function () { close3d(card); });
});

// Product page 3D: once a frame loads, stop people zooming too close or too far
document.addEventListener('load', function (e) {
  var mv = e.target;
  if (!mv || mv.tagName !== 'MODEL-VIEWER' || !mv.closest('.gallery-main') || mv.dataset.limited) return;
  mv.dataset.limited = '1';
  var r = mv.getCameraOrbit().radius;
  mv.minCameraOrbit = 'auto 55deg ' + (r * 0.75) + 'm';
  mv.maxCameraOrbit = 'auto 90deg ' + (r * 1.6) + 'm';
}, true);

// Heart buttons (works for cards added later too)
document.addEventListener('click', function (e) {
  var btn = e.target.closest('.save-btn');
  if (btn) btn.classList.toggle('saved');
});


// =========================================================
// HOME — "New arrivals" grid
// =========================================================
if (page === 'home') {
  var homeFrames = PRODUCTS.filter(function (p) { return p.type === 'frame'; });
  // Popular = frames ticked in the admin first, then the most liked this month
  // (js/popularity.js, updated every night: heart 3, try-on 2, click 1), then the frames in the most shops
  var POP_SCORES = (window.POPULARITY && window.POPULARITY.scores) || {};
  var popScore = function (p) { return POP_SCORES[p.id] || 0; };
  var popular = homeFrames.filter(function (p) { return p.isPopular; });
  popular = popular.concat(homeFrames.filter(function (p) { return !p.isPopular; })
    .sort(function (a, b) { return popScore(b) - popScore(a) || b.shops.length - a.shops.length; }))
    .slice(0, Math.max(8, popular.length));
  var rows = {
    popular: { list: popular, more: '<a class="sw-more" href="frames.html">ALL FRAMES →</a>' },
    'new':   { list: homeFrames.filter(function (p) { return p.isNew; }), more: '<a class="sw-more" href="frames.html?sort=newest">ALL NEW →</a>' }
  };
  var swRow = $('sw-row');
  function showTab(t) {
    swRow.innerHTML = rows[t].list.map(cardHTML).join('') + rows[t].more;
    swRow.scrollLeft = 0;
    document.querySelectorAll('.sw-tab').forEach(function (b) { var on = b.dataset.tab === t; b.classList.toggle('active', on); b.setAttribute('aria-selected', on); });
  }
  document.querySelectorAll('.sw-tab').forEach(function (b) { b.onclick = function () { showTab(b.dataset.tab); }; });
  document.querySelectorAll('.sw-btn').forEach(function (b) { b.onclick = function () { swRow.scrollBy({ left: +b.dataset.go * swRow.clientWidth * 0.8, behavior: 'smooth' }); }; });
  showTab('popular');
}


// =========================================================
// FRAMES / SUNGLASSES — listing with filters + sort
// =========================================================
if (page === 'frame' || page === 'sunglasses') {
  // the Kids page (kids.html) shows only kids frames; the Frames page shows the rest
  var items = PRODUCTS.filter(function (p) { return p.type === page && (p.gender === 'kids') === KIDS_PAGE; });
  var grid = $('product-grid');
  $('style-total').textContent = items.length;

  var face = null;   // currently chosen face shape

  // Read ticked boxes → { gender: ['men'], shape: ['round', 'square'], ... }
  function getFilters() {
    var chosen = {};
    document.querySelectorAll('.filter-options input:checked').forEach(function (box) {
      (chosen[box.name] = chosen[box.name] || []).push(box.value);
    });
    return chosen;
  }

  function matches(p, chosen) {
    return Object.keys(chosen).every(function (key) {
      var wanted = chosen[key];
      if (key === 'colour')    return p.colours.some(function (c) { return wanted.includes(c); });
      if (key === 'polarised') return wanted.includes(p.polarised ? 'yes' : 'no');
      if (key === 'gender')    return wanted.includes(p.gender) || p.gender === 'unisex';
      return wanted.includes(p[key]);
    });
  }

  function sortList(list, how) {
    var copy = list.slice();
    if (how === 'newest') copy.sort(function (a, b) { return b.isNew - a.isNew; });
    if (how === 'name')   copy.sort(function (a, b) { return a.name.localeCompare(b.name); });
    if (how === 'shops')  copy.sort(function (a, b) { return b.shops.length - a.shops.length; });
    if (how === 'fit' && myFit()) copy.sort(function (a, b) { return bestRank(a) - bestRank(b); });
    return copy;
  }

  function render() {
    var shown = items.filter(function (p) {
      return matches(p, getFilters()) && (!face || suits(p, face));
    });
    shown = sortList(shown, $('sort').value);
    var cards = shown.map(cardHTML);
    if (cards.length > 3) cards.splice(3, 0, FEATURE_TILE);
    grid.innerHTML = cards.join('');
    $('result-count').textContent = 'Showing ' + shown.length + ' of ' + items.length + ' styles' + (face ? ' for a ' + face + ' face' : '');
    $('no-results').hidden = shown.length > 0;
  }

  function clearAll() {
    document.querySelectorAll('.filter-options input').forEach(function (box) { box.checked = false; });
    setFace(null);
  }

  // Face-shape buttons in the sky band (tap again to turn off)
  function setFace(value) {
    face = value;
    document.querySelectorAll('#face-buttons button').forEach(function (b) {
      var on = b.dataset.face === face;
      b.classList.toggle('active', on);
      b.setAttribute('aria-pressed', on);
    });
    render();
  }
  document.querySelectorAll('#face-buttons button').forEach(function (b) {
    b.addEventListener('click', function () {
      setFace(face === b.dataset.face ? null : b.dataset.face);
      $('product-grid').scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  });

  // Links like frames.html?gender=men or ?sort=newest pre-select filters
  params.forEach(function (value, key) {
    if (key === 'sort') { $('sort').value = value; return; }
    var box = document.querySelector('.filter-options input[name="' + key + '"][value="' + value + '"]');
    if (box) { box.checked = true; box.closest('details').open = true; }
  });

  document.querySelectorAll('.filter-options input').forEach(function (box) { box.addEventListener('change', render); });
  $('sort').addEventListener('change', render);
  $('clear-filters').addEventListener('click', clearAll);
  $('no-results-clear').addEventListener('click', clearAll);

  // Phone: show / hide filters
  $('filters-toggle').addEventListener('click', function () {
    var box = $('filters');
    var open = box.classList.toggle('open');
    this.setAttribute('aria-expanded', open);
  });

  if (BEST_FIT_ON) {
  // ---- Best fit: panel in the sky band (before / after measuring) + "Best fit for me" sort ----
  var fitBar = document.createElement('div');
  fitBar.className = 'myfit-hero'; fitBar.id = 'myfit-bar';
  document.querySelector('.sky-band-inner').appendChild(fitBar);
  var listFile = page === 'sunglasses' ? 'sunglasses.html' : 'frames.html';
  var fitOption = document.createElement('option');
  fitOption.value = 'fit'; fitOption.textContent = 'Best fit for me';

  function renderFitBar() {
    var f = myFit();
    if (!f) {
      if (fitOption.parentNode) fitOption.remove();
      if ($('sort').value === 'fit') $('sort').value = 'recommended';
      fitBar.innerHTML =
        '<div class="mh-title">NOT SURE OF YOUR SIZE?</div>' +
        '<p class="mh-text">Measure your face once with your camera and we\'ll show which ' + (page === 'sunglasses' ? 'sunglasses' : 'frames') + ' fit you. Takes about 10 seconds.</p>' +
        '<a class="btn btn-red" href="fit.html?measure=1&back=' + listFile + '">Measure my face</a>';
      return;
    }
    if (!fitOption.parentNode) $('sort').insertBefore(fitOption, $('sort').options[1] || null);
    var sh = myShape();
    var picks = bestPicks(page).map(function (p) { return p.id; }).join(', ');
    fitBar.innerHTML =
      '<div class="mh-title">YOUR MEASUREMENT</div>' +
      '<div class="mh-size"><div class="sz-line">' + sizeFor(f.face, f.bridge, f.lensC).html + '</div>' +
        '<div class="sz-legend"><span>lens width</span><span>bridge</span><span>arm length</span></div></div>' +
      '<p class="mh-text">Best fits for you: <b>' + picks + '</b></p>' +
      '<label class="myfit-shape">Face shape <select id="myfit-shape">' + (sh ? '' : '<option value="">Choose…</option>') + faceShapeOptions(sh) + '</select></label>' +
      '<div class="myfit-links"><a href="fit.html?measure=1&back=' + listFile + '">Measure again</a>' +
      '<button type="button" id="myfit-forget">Forget my size</button></div>';
    $('myfit-forget').addEventListener('click', forgetMyFit);
    $('myfit-shape').addEventListener('change', function () { if (this.value) setMyShape(this.value); });
  }
  renderFitBar();
  if (myFit() && !params.get('sort')) $('sort').value = 'fit';
  if (params.get('sort') === 'fit' && myFit()) $('sort').value = 'fit';
  window.addEventListener('myfitchange', function () { renderFitBar(); render(); });
  window.addEventListener('storage', function (e) { if (e.key === MYFIT_KEY) { renderFitBar(); render(); } });

  }

  render();
}


// =========================================================
// SHOP CARDS (product page + shops page)
// =========================================================
// ---- WhatsApp: the message is set in the admin (Shops & WhatsApp) ----
var WA_DEFAULT = 'Hi! I saw {frame} ({code}) in {colour} on the PHILLIZ website. My size is {mysize}. Is it available at {shop}?';
// Fills the tags. A sentence whose tag has nothing to fill in is left out (e.g. no measured size yet).
function fillWA(tpl, vars) {
  var parts = String(tpl || '').split(/(?<=[.!?])\s+/);
  var kept = parts.filter(function (sen) { var tags = sen.match(/\{(\w+)\}/g); return !tags || tags.every(function (t) { return vars[t.slice(1, -1)]; }); });
  return kept.join(' ').replace(/\{(\w+)\}/g, function (m, k) { return vars[k] != null ? vars[k] : ''; }).trim();
}
var WA_PRODUCT = null;   // set on a product page
function waURL(shop) {
  var p = WA_PRODUCT, f = typeof myFit === 'function' ? myFit() : null, colourEl = document.getElementById('colour-name');
  var num = String(shop.whatsapp || '').replace(/\D/g, '');
  if (!p) {   // shops page: no frame chosen yet
    return 'https://wa.me/' + num + '?text=' + encodeURIComponent('Hi ' + shop.name + ', I found you on the PHILLIZ website. ' +
      (f ? 'My frame size is ' + sizeFor(f.face, f.bridge, f.lensC).text + '. ' : '') + 'Which PHILLIZ frames do you have in stock?');
  }
  var text = fillWA((typeof SETTINGS !== 'undefined' && SETTINGS.waMessage) || WA_DEFAULT, {
    frame: p && p.name, code: p && p.id, colour: p && (colourEl && colourEl.textContent || p.colours[0]),
    size: p && p.size, mysize: f ? sizeFor(f.face, f.bridge, f.lensC).text : '', shop: shop.name,
    link: p ? location.origin + location.pathname.replace(/[^\/]*$/, '') + 'product.html?id=' + p.id : ''
  }) || 'Hi! I found ' + shop.name + ' on the PHILLIZ website.';
  return 'https://wa.me/' + num + '?text=' + encodeURIComponent(text);
}
function shopCardHTML(s) {
  return '' +
    '<article class="shop-card" data-area="' + s.area + '">' +
      '<h3>' + s.name + '</h3>' +
      '<span>' + cap(s.area) + ' · ' + s.address + '</span>' +
      '<span>' + s.hours + ' · ' + s.phone + '</span>' +
      '<div class="actions"><a href="' + s.maps + '" target="_blank" rel="noopener">Directions</a>' + (String(s.whatsapp || '').replace(/\D/g, '').length >= 10 ? '<a class="wa-link" data-shop="' + s.id + '" href="https://wa.me/' + String(s.whatsapp).replace(/\D/g, '') + '" target="_blank" rel="noopener">WhatsApp</a>' : '') + '</div>' +
    '</article>';
}
// build the message at the moment of the tap (so it has the colour picked and the latest size)
document.addEventListener('click', function (e) {
  var a = e.target.closest && e.target.closest('.wa-link'); if (!a) return;
  var shop = SHOPS.find(function (x) { return x.id === a.dataset.shop; }); if (shop) a.href = waURL(shop);
});

function renderShops(list) {
  $('shop-list').innerHTML = list.map(shopCardHTML).join('');
}

// Area filter buttons
document.querySelectorAll('.area-filters button').forEach(function (btn) {
  btn.addEventListener('click', function () {
    var area = btn.dataset.area;
    document.querySelectorAll('.area-filters button').forEach(function (b) { b.classList.toggle('active', b === btn); });
    document.querySelectorAll('.shop-card').forEach(function (card) {
      card.hidden = !(area === 'all' || card.dataset.area === area);
    });
  });
});

if (page === 'shops') {
  renderShops(SHOPS);
}


// =========================================================
// PRODUCT — one template for every model: product.html?id=PZ1001
// =========================================================
if (page === 'product') {
  var product = PRODUCTS.find(function (p) { return p.id === params.get('id'); }) || PRODUCTS[0];
  var isSun = product.type === 'sunglasses';
  var isKids = product.gender === 'kids';
  var listPage = isSun ? 'sunglasses.html' : isKids ? 'kids.html' : 'frames.html';
  var listName = isSun ? 'Sunglasses' : isKids ? 'Kids' : 'Frames';

  document.title = product.name + ' — PHILLIZ';
  $('breadcrumb').innerHTML = '<a href="index.html">Home</a> / <a href="' + listPage + '">' + listName + '</a> / ' + product.name;
  $('p-type').textContent = isSun ? 'SUNGLASSES' : 'OPTICAL FRAME';
  $('p-name').textContent = product.name;
  $('p-code').textContent = product.id;
  $('p-price').textContent = product.price;
  $('shops-title').textContent = 'SHOPS THAT CARRY ' + product.name.toUpperCase();

  // highlight the right header tab
  document.querySelectorAll('.main-nav a').forEach(function (a) {
    a.classList.toggle('active', a.getAttribute('href') === listPage);
  });

  // specs
  var specs = [
    ['Size', product.size],
    ['Shape', cap(product.shape)],
    [isSun ? 'Lens' : 'Frame type', isSun ? (product.polarised ? 'Polarised' : 'Non-polarised') : cap(product.rim) + ' rim'],
    ['Material', cap(product.material)],
    ['Fits', product.fits]
  ];
  // the details now sit inside the size guide (size and "your fit" are shown there already)
  var specsHTML = specs.filter(function (row) { return row[0] !== 'Size'; })
    .map(function (row) { return '<div><dt>' + row[0] + '</dt><dd>' + row[1] + '</dd></div>'; }).join('');
  if ($('p-specs')) $('p-specs').hidden = true;

  // "Your fit" line — uses the saved face width, if any
  function renderMyFit() {
    var r = fitFor(product), box = $('p-myfit');
    if (!box) return;
    if (!r) { box.innerHTML = '<button type="button" class="link-btn" id="measure-me">Measure my face</button>'; $('measure-me').addEventListener('click', function () { openAR(); }); return; }
    var sh = myShape();
    box.innerHTML = '<span class="fit-dot ' + r.cls + '"></span>' + r.label +
      (r.cls === 'good' ? '' : ' · ' + r.abs + ' mm ' + (r.gap > 0 ? 'wider' : 'narrower')) +
      (sh && suits(product, sh) ? ' · often suits ' + FACE_NAMES[sh].toLowerCase() + ' faces' : '');
  }
  if (BEST_FIT_ON) { renderMyFit(); window.addEventListener('myfitchange', renderMyFit); }

  // ---- Size guide: this frame's own numbers, one highlighted per drawing ----
  var sz = frameSize(product);
  if (sz && $('size-guide')) {
    // lens outlines in a 100-wide box, nose side on the right (x = 100); each frame is drawn in its own shape
    var LENS = {
      round:     { h: 92, d: 'M50 0 C80 0 100 20 100 46 C100 72 80 92 50 92 C20 92 0 72 0 46 C0 20 20 0 50 0 Z', top: 14, by: 30, bi: 4 },
      square:    { h: 84, d: 'M14 0 L86 0 Q100 0 100 14 L98 66 Q96 84 78 84 L22 84 Q4 84 2 66 L0 14 Q0 0 14 0 Z', top: 8, by: 14, bi: 0 },
      rectangle: { h: 70, d: 'M12 0 L88 0 Q100 0 100 12 L98 52 Q96 70 80 70 L20 70 Q4 70 2 52 L0 12 Q0 0 12 0 Z', top: 8, by: 12, bi: 0 },
      aviator:   { h: 90, d: 'M10 2 L90 0 Q100 0 100 12 Q100 44 86 68 Q72 90 48 90 Q16 90 4 60 Q0 40 0 16 Q0 3 10 2 Z', top: 8, by: 12, bi: 0 },
      'cat-eye': { h: 80, d: 'M0 0 Q34 12 74 10 Q100 8 100 24 L97 56 Q92 80 62 80 L32 80 Q6 80 4 52 Q2 24 0 0 Z', top: 14, by: 24, bi: 0 }
    };
    var L = LENS[product.shape] || LENS.square, rim = product.rim || 'full', uid = 0;
    var COL = '#14213d';
    // one lens: x/y = top-left corner, k = scale, flip = right-hand lens
    function lens(x, y, k, flip) {
      var t = 'translate(' + (flip ? x + 100 * k : x) + ' ' + y + ') scale(' + (flip ? -k : k) + ' ' + k + ')', id = 'sgc' + (++uid) + product.id;
      var thin = '<path d="' + L.d + '" fill="none" stroke="' + COL + '" stroke-width="1.3" vector-effect="non-scaling-stroke" stroke-opacity=".75"/>';
      var thick = '<path d="' + L.d + '" fill="none" stroke="' + COL + '" stroke-width="3" vector-effect="non-scaling-stroke" stroke-linejoin="round"/>';
      if (rim === 'full') return '<g transform="' + t + '">' + thick + '</g>';
      if (rim === 'half') return '<g transform="' + t + '"><clipPath id="' + id + '"><rect x="-10" y="-10" width="120" height="' + (L.h * 0.42 + 10) + '"/></clipPath>' +
        thin + '<g clip-path="url(#' + id + ')"><path d="' + L.d + '" fill="none" stroke="' + COL + '" stroke-width="5" vector-effect="non-scaling-stroke"/></g></g>';
      return '<g transform="' + t + '">' + thin + '</g>';   // rimless
    }
    var A = '<defs><marker id="sgA' + product.id + '" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="#d7261e"/></marker></defs>';
    var ARROW = 'stroke="#d7261e" stroke-width="3.5" fill="none" marker-start="url(#sgA' + product.id + ')" marker-end="url(#sgA' + product.id + ')"';
    var LINE = 'stroke="' + COL + '" stroke-width="2.6" fill="none" stroke-linejoin="round" stroke-linecap="round"';
    var k = 1.15, ly = (140 - L.h * k) / 2 + 4, topY = ly + L.top * k * 0.4;
    var bridgeArc = function (x1, x2, y) { return '<path d="M' + x1 + ' ' + y + ' Q' + (x1 + x2) / 2 + ' ' + (y - 12) + ' ' + x2 + ' ' + y + '" ' + LINE + '/>'; };
    // Lens width: left lens + bridge + part of the right lens
    var lx = 14, lw = 100 * k;
    var bi = L.bi * k, byy = L.by * k;
    var drawLens = '<svg viewBox="0 0 240 140" aria-hidden="true">' + A + lens(lx, ly, k) + bridgeArc(lx + lw - bi, lx + lw + 40 + bi, ly + byy) + lens(lx + lw + 40, ly, k, true) +
      '<line x1="' + (lx + 12) + '" y1="' + (ly + L.h * k / 2) + '" x2="' + (lx + lw - 12) + '" y2="' + (ly + L.h * k / 2) + '" ' + ARROW + '/></svg>';
    // Bridge width: the two inner halves and the bridge
    var gx1 = 96, gx2 = 144;
    var drawBridge = '<svg viewBox="0 0 240 140" aria-hidden="true">' + A + lens(gx1 - lw, ly + 6, k) + lens(gx2, ly + 6, k, true) + bridgeArc(gx1 - bi, gx2 + bi, ly + 6 + byy) +
      '<line x1="' + (gx1 + 4) + '" y1="' + Math.min(topY - 14, ly + byy - 8) + '" x2="' + (gx2 - 4) + '" y2="' + Math.min(topY - 14, ly + byy - 8) + '" ' + ARROW + '/></svg>';
    var drawArm = '<svg viewBox="0 0 240 140" aria-hidden="true">' + A +
      '<path d="M14 34 L26 30 L30 104 L18 110 Z" ' + LINE + '/>' +
      '<path d="M28 44 L186 52 Q196 53 202 62 L226 112 L218 116 L194 70 Q190 64 182 64 L29 58" ' + LINE + '/>' +
      '<line x1="34" y1="24" x2="200" y2="30" ' + ARROW + '/></svg>';
    var nums = function (k) {
      return '<p class="sg-nums">' + [['lens', sz.lens], ['box', '□'], ['bridge', sz.bridge], ['dash', '–'], ['temple', sz.temple]].map(function (q) {
        return q[0] === 'box' || q[0] === 'dash' ? '<span class="sg-sep">' + q[1] + '</span>' : '<span' + (q[0] === k ? ' class="on"' : '') + '>' + q[1] + '</span>';
      }).join('') + '</p>';
    };
    var card = function (title, svg, k, note) { return '<div class="sg-card"><h4>' + title + '</h4>' + svg + nums(k) + '<small>' + note + '</small></div>'; };
    $('size-guide').innerHTML =
      '<summary>Size guide</summary>' +
      '<dl class="sg-specs">' + specsHTML + '</dl>' +
      '<div class="sg-intro"><p>The size is printed on the inside of either arm of the frame.</p><span class="sg-arm">' + sz.lens + '□' + sz.bridge + '-' + sz.temple + '</span></div>' +
      '<div class="sg-grid">' +
        card('Lens width', drawLens, 'lens', 'How wide each lens is, in mm.') +
        card('Bridge width', drawBridge, 'bridge', 'The gap over your nose.') +
        card('Arm length', drawArm, 'temple', 'From the hinge to the tip of the arm.') +
        '<div class="sg-card sg-you" id="sg-you"></div>' +
      '</div>';
    var renderSgYou = function () {
      var f = myFit(), r = fitFor(product), box = $('sg-you');
      if (!f || !r) {
        box.innerHTML = '<h4>Your size</h4><p>Not sure which size fits you?</p>' +
          '<a class="btn btn-navy" href="fit.html?measure=1&back=' + (isSun ? 'sunglasses' : 'frames') + '.html">Measure my face</a>' +
          '<small>Or check the arm of glasses you already like.</small>';
        return;
      }
      box.innerHTML = '<h4>Your size</h4><p class="sg-yours">' + sizeFor(f.face, f.bridge, f.lensC).text + '</p>' +
        '<p class="sg-verdict"><span class="fit-dot ' + r.cls + '"></span>' + (r.cls === 'good' ? 'This frame is one of your best fits' : r.label + ' for you') + '</p>' +
        '<small><a href="fit.html?measure=1&back=' + (isSun ? 'sunglasses' : 'frames') + '.html">Measure again</a></small>';
    };
    renderSgYou(); window.addEventListener('myfitchange', renderSgYou);
  }

  // colour swatches (same in page + AR pop-up)
  var swatches = product.colours.map(function (c, i) {
    return '<button class="swatch' + (i === 0 ? ' active' : '') + '" type="button" data-name="' + c + '" aria-label="' + c + '">' +
      '<span style="background:' + COLOURS[c] + '"></span></button>';
  }).join('');
  $('product-swatches').innerHTML = swatches;

  // ---- Gallery: Front / Side / 3D ----
  var currentColour = product.colours[0];
  var hasAngle = product.colours.some(function (c) { return photosFor(product, c).angle; });
  var currentView = hasAngle ? 'angle' : 'front';
  var angleBtn = document.querySelector('#gallery-thumbs [data-view="angle"]');
  if (angleBtn) angleBtn.hidden = !hasAngle;
  function angleHTML(name) {
    var a = photosFor(product, name).angle;
    return a ? '<img src="' + a + '" alt="' + product.name + ', ' + name + ', 45 degree view">' : photoOrDrawing(product, name);
  }

  function sideHTML(name) {
    var side = photosFor(product, name).side;
    if (side) return '<img src="' + side + '" alt="' + product.name + ', ' + name + ', side">';
    return '<div class="gallery-placeholder">' + frameSVG(product, name) + '<span>[ Side photo ]</span></div>';
  }

  function modelHTML(name) {
    var src = modelFor(product, name);
    if (!src) {
      return '<div class="gallery-placeholder"><svg class="spin-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M21 12a9 9 0 1 1-3-6.7"/><path d="M21 4v5h-5"/></svg>' +
        '<span>[ 3D model coming soon ]</span></div>';
    }
    return '<model-viewer src="' + src + '" alt="3D view of ' + product.name + '" camera-controls auto-rotate ' +
      'auto-rotate-delay="0" rotation-per-second="20deg" camera-orbit="20deg 80deg auto" min-camera-orbit="auto 55deg auto" max-camera-orbit="auto 90deg auto" min-field-of-view="28deg" shadow-intensity="1" exposure="1.1" ' +
      'ar ar-modes="webxr scene-viewer quick-look" interaction-prompt="auto">' +
      '<button slot="ar-button" class="btn btn-white ar-place-btn" type="button">View in your space</button>' +
      '</model-viewer><span class="gallery-hint">Drag to turn · pinch to zoom</span>';
  }

  function renderGallery() {
    var box = $('gallery-main');
    box.classList.toggle('is-3d', currentView === '3d');
    if (currentView === 'angle') box.innerHTML = angleHTML(currentColour);
    if (currentView === 'front') box.innerHTML = photoOrDrawing(product, currentColour);
    if (currentView === 'side')  box.innerHTML = sideHTML(currentColour);
    if (currentView === '3d')    box.innerHTML = modelHTML(currentColour);
    document.querySelectorAll('#gallery-thumbs button').forEach(function (b) {
      b.classList.toggle('active', b.dataset.view === currentView);
    });
  }

  document.querySelectorAll('#gallery-thumbs button').forEach(function (b) {
    b.addEventListener('click', function () { currentView = b.dataset.view; renderGallery(); });
  });

  function pickColour(name) {
    document.querySelectorAll('#product-swatches .swatch').forEach(function (s) { s.classList.toggle('active', s.dataset.name === name); });
    $('colour-name').textContent = name;
    currentColour = name;
    renderGallery();
    if (tryP === product) { tryColour = name; renderTryOnInfo(); if (window.fitSetColour && modal && !modal.hidden) window.fitSetColour(name); }
  }
  document.querySelectorAll('#product-swatches .swatch').forEach(function (s) {
    s.addEventListener('click', function () { pickColour(s.dataset.name); });
  });
  var startColour = params.get('colour');
  pickColour(product.colours.indexOf(startColour) > -1 ? startColour : product.colours[0]);

  // shops that carry it
  WA_PRODUCT = product;
  renderShops(product.shops.map(findShop).filter(Boolean));

  // ---- Try-on pop-up (the face scanner only loads when it is opened) ----
  var modal = $('ar-modal');
  var tryonLoaded = null;
  var TRYON_V = '20261226c';   // change this after updating the try-on files, so browsers fetch the new copy
  function loadScript(src) {
    return new Promise(function (ok, no) { var s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = no; document.body.appendChild(s); });
  }
  function loadTryOn() {
    return tryonLoaded || (tryonLoaded = loadScript('js/vendor/face-api.js')
      .then(function () { return loadScript('js/vendor/face-models.js'); })
      .then(function () { return loadScript('js/noglasses.js?v=' + TRYON_V); })
      .then(function () { return loadScript('js/beauty.js?v=' + TRYON_V); })
      .then(function () { return loadScript('js/fit.js?v=' + TRYON_V); }));
  }
  // ---- Try-on pop-up: the frame being tried can change ("Try another") without closing ----
  var tryP = product, tryColour = product.colours[0];

  function renderTryOnInfo() {
    $('ar-title').textContent = tryP.name + ' · ' + tryColour;
    $('ar-colour-name').textContent = 'Colour · ' + tryColour;
    $('ar-swatches').innerHTML = tryP.colours.map(function (c) {
      return '<button class="swatch' + (c === tryColour ? ' active' : '') + '" type="button" data-name="' + c + '" aria-label="' + c + '">' +
        '<span style="background:' + COLOURS[c] + '"></span></button>';
    }).join('');
    $('ar-swatches').querySelectorAll('.swatch').forEach(function (b) {
      b.addEventListener('click', function () {
        if (tryP === product) { pickColour(b.dataset.name); return; }   // same frame as the page: keep the page in step
        tryColour = b.dataset.name; renderTryOnInfo();
        if (window.fitSetColour) window.fitSetColour(tryColour);
      });
    });
    // shops button: this page's shop list, or the other frame's page
    $('ar-to-shops').href = tryP === product ? '#shops' : 'product.html?id=' + tryP.id + '#shops';
    renderThumbs();
  }

  // same type. Measured face: best for this face first. Otherwise: this frame, then real frames (with photos) — up to 8
  var sameType = PRODUCTS.filter(function (p) { return p.type === product.type; }), tryList = [], thumbsKey = '';
  function buildTryList() {
    if (myFit()) { tryList = sameType.slice().sort(function (a, b) { return bestRank(a) - bestRank(b); }); return; }
    var l = sameType.slice().sort(function (a, b) { return (photosFor(b, b.colours[0]).front ? 1 : 0) - (photosFor(a, a.colours[0]).front ? 1 : 0); });
    tryList = [product].concat(l.filter(function (p) { return p !== product; })).slice(0, 8);
  }
  buildTryList();
  $('ar-all').href = isSun ? 'sunglasses.html' : 'frames.html';
  $('ar-all').textContent = 'See all ' + (isSun ? 'sunglasses' : 'frames') + ' →';

  function thumbTags(p) {
    var r = fitFor(p), sh = myShape(); if (!r) return '';
    var t = [r.cls === 'good' ? '<span class="tt-fit">✓ Best fit</span>' : '<span class="tt-off">' + r.label.replace('A little ', 'Bit ') + '</span>'];
    if (sh && suits(p, sh)) t.push('<span class="tt-shape">✓ Suits</span>');
    return '<span class="tryon-thumb-tags">' + t.join('') + '</span>';
  }
  function renderStripHead() {
    var f = myFit(), sh = myShape(), head = $('ar-strip-title');
    if (!f) { head.textContent = 'Try another'; return; }
    head.innerHTML = 'Best for you <span class="best-note">size ' + sizeFor(f.face, f.bridge, f.lensC).text + ' · ' +
      '<label>shape <select id="ar-shape" aria-label="Your face shape">' + (sh ? '' : '<option value="">?</option>') + faceShapeOptions(sh) + '</select></label></span>';
    $('ar-shape').addEventListener('change', function () { if (this.value) setMyShape(this.value); });
  }
  // "Best for you": at most 8 frames, best fit first (the frame being tried always stays in the list)
  function thumbList() {
    var l = tryList.slice(0, 8);
    if (tryP && l.indexOf(tryP) < 0 && tryList.indexOf(tryP) > -1) l = [tryP].concat(l.slice(0, 7));
    return l;
  }
  function renderThumbs() {
    renderStripHead();
    $('ar-thumbs').innerHTML = thumbList().map(function (p) {
      return '<button type="button" class="tryon-thumb' + (p === tryP ? ' active' : '') + '" data-id="' + p.id + '" aria-label="Try on ' + p.name + '">' +
        '<span class="tryon-thumb-img">' + photoOrDrawing(p, p.colours[0]) + '</span><span class="tryon-thumb-code">' + p.id + '</span>' + thumbTags(p) + '</button>';
    }).join('');
    $('ar-thumbs').querySelectorAll('.tryon-thumb').forEach(function (b) {
      b.addEventListener('click', function () {
        tryP = PRODUCTS.find(function (p) { return p.id === b.dataset.id; });
        tryColour = tryP === product ? currentColour : tryP.colours[0];
        renderTryOnInfo();
        if (window.fitOpen) window.fitOpen(tryP.id, tryColour, false);   // keeps the camera running
      });
    });
    preloadFits();
  }
  // the small flat frame pictures for the "Best for you" list load early, so a tapped frame shows at once (its 3D file can take a while)
  function preloadFits() {
    if (!window.frameImageURL || !window.sizeOf) return;
    thumbList().forEach(function (p) { var c = p === tryP ? tryColour : p.colours[0]; (new Image()).src = window.frameImageURL(p, window.sizeOf(p), c); });
  }
  window.__preloadFits = preloadFits;   // openAR is in another part of the file

  // the try-on measured the face (or the shape was changed): re-sort only when the order or the tags change
  window.addEventListener('myfitchange', function () {
    buildTryList();
    var k = tryList.map(function (p) { return p.id + thumbTags(p); }).join() + '|' + JSON.stringify(myFit() && [myFit().face, myShape()]);
    if (k === thumbsKey) return;
    var first = !thumbsKey; thumbsKey = k; renderThumbs();
    if (first) $('ar-thumbs').scrollLeft = 0;
  });

  // Try on: the big "Live camera / Use a photo" choice shows at once; the try-on files load behind it.
  // A tap made while they are still loading is remembered and carried out as soon as they are ready.
  var trReady = false, trPending = null, trPick = null;
  function trBusy(id, on) {
    var b = $(id); if (!b) return;
    var t = b.querySelector('.cb-text b');
    if (on) { if (t && !t.dataset.label) { t.dataset.label = t.textContent; t.textContent = 'Starting\u2026'; } b.setAttribute('aria-busy', 'true'); }
    else { if (t && t.dataset.label) { t.textContent = t.dataset.label; delete t.dataset.label; } b.removeAttribute('aria-busy'); }
  }
  function trIsPhone() { return (window.matchMedia && matchMedia('(pointer: coarse)').matches) || /Android|iPhone|iPad|iPod/i.test(navigator.userAgent); }
  if ($('tryChoose')) $('tryChoose').addEventListener('click', function (e) {
    if (trReady) return;                                 // loaded: fit.js handles the buttons
    var btn = e.target.closest('#chooseLive, #choosePhoto'); if (!btn) return;
    e.preventDefault(); e.stopPropagation();
    trPending = btn.id; trBusy('chooseLive', false); trBusy('choosePhoto', false); trBusy(btn.id, true);
    if (btn.id === 'choosePhoto' && trIsPhone()) {      // phones: open the gallery now, while the tap still counts
      if (!trPick) { trPick = document.createElement('input'); trPick.type = 'file'; trPick.accept = 'image/*'; trPick.hidden = true; document.body.appendChild(trPick); }
      trPick.value = '';
      trPick.onchange = function () { if (!trPick.files || !trPick.files[0]) { trPending = null; trBusy('choosePhoto', false); } };
      trPick.click();
    }
  }, true);
  function trGo() {
    var id = trPending; trPending = null; trBusy('chooseLive', false); trBusy('choosePhoto', false);
    if (!id || !$(id)) return;
    if (id === 'choosePhoto' && trIsPhone()) {          // hand the photo they already picked to the try-on
      var file = trPick && trPick.files && trPick.files[0], fp = $('facePick');
      if (!file || !fp) return;
      try { var dt = new DataTransfer(); dt.items.add(file); fp.files = dt.files; } catch (err) { return; }
      $('tryChoose').hidden = true;
      fp.dispatchEvent(new Event('change', { bubbles: true }));
      return;
    }
    $(id).click();
  }
  // Round photo button in the middle, at the bottom of the picture (like a phone camera):
  // camera on = take the photo (3-2-1); otherwise = turn the camera on
  (function () {
    var mirror = $('tryon-mirror'), modalEl = $('ar-modal');
    if (!mirror || !modalEl || $('tryShutter')) return;
    var b = document.createElement('button');
    b.type = 'button'; b.id = 'tryShutter'; b.className = 'tryon-shutter'; b.hidden = true;
    mirror.appendChild(b);
    function sync() {
      var live = mirror.classList.contains('is-live'), choose = $('tryChoose'), cd = $('countdown'), lb = $('liveBtn'), tb = $('timerBtn');
      var can = live ? !!(tb && !tb.hidden) : !!(lb && !lb.hidden);
      var hide = !trReady || !can || !!(choose && !choose.hidden) || !!(cd && !cd.hidden);
      if (b.hidden !== hide) b.hidden = hide;                 // only change when needed (no loop with the watcher)
      if (!live && mirror.classList.contains('photo-ready')) mirror.classList.remove('photo-ready');   // camera off: forget "Press to start"
      mirror.classList.toggle('has-shutter', !hide);
      b.classList.toggle('is-cam', !live);
      var label = live ? 'Take a photo' : 'Turn the camera on';
      if (b.getAttribute('aria-label') !== label) { b.setAttribute('aria-label', label); b.title = label; }
    }
    b.addEventListener('click', function () {
      if (mirror.classList.contains('is-live')) { if ($('timerBtn')) $('timerBtn').click(); }
      else if ($('liveBtn')) $('liveBtn').click();
    });
    new MutationObserver(sync).observe(modalEl, { subtree: true, attributes: true, attributeFilter: ['class', 'hidden'] });
    window.__tryShutterSync = sync;
    sync();
  })();
  function openAR() {
    modal.hidden = false;
    document.body.classList.add('no-scroll');
    tryP = product; tryColour = currentColour;
    renderTryOnInfo();
    var choose = $('tryChoose');
    if (choose) { choose.hidden = false; if ($('photoStep')) $('photoStep').hidden = true; }   // ask right away
    $('tryon-loading').hidden = !!choose;
    loadTryOn().then(function () {
      $('tryon-loading').hidden = true;
      var first = !trReady; trReady = true;
      window.fitOpen(product.id, currentColour, null);     // show this frame; keeps a photo or camera already in use
      if (first) trGo(); if (window.__preloadFits) window.__preloadFits();
      if (window.__tryShutterSync) window.__tryShutterSync();
    }).catch(function () {
      if (choose) choose.hidden = true;
      $('tryon-loading').hidden = false;
      $('tryon-loading').textContent = 'Try-on could not load. Check your connection and try again.';
    });
  }
  function closeAR() {
    modal.hidden = true;
    document.body.classList.remove('no-scroll');
    if (window.fitClose) window.fitClose();                 // turns the camera off
  }
  $('open-ar').addEventListener('click', openAR);
  $('close-ar').addEventListener('click', closeAR);
  $('ar-to-shops').addEventListener('click', function () { if (tryP === product) closeAR(); });
  modal.addEventListener('click', function (e) { if (e.target === modal) closeAR(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !modal.hidden) closeAR(); });
  if (window.location.hash === '#try-on') openAR();     // try-on icon on a card opens it straight away
}


// =========================================================
// SEARCH — panel under the header, works on every page
// Searches name, model code, type, shape, colour, material, rim, lens.
// "round black" = must match BOTH words.
// =========================================================
var POPULAR = SUN_ON ? ['Round', 'Tortoise', 'Titanium', 'Cat-eye', 'Sunglasses', 'Polarised'] : ['Round', 'Square', 'Tortoise', 'Titanium', 'Cat-eye', 'Browline'];

(function setupSearch() {
  var openBtn = document.querySelector('.header-right [aria-label="Search"]');
  var header  = document.querySelector('.site-header');
  if (!openBtn || !header) return;

  // Build the panel once
  var panel = document.createElement('div');
  panel.className = 'search-panel';
  panel.hidden = true;
  panel.innerHTML =
    '<div class="search-box" role="dialog" aria-label="Search">' +
      '<div class="container search-inner">' +
        '<div class="search-field">' +
          '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="11" cy="11" r="7"/><line x1="16.5" y1="16.5" x2="21" y2="21"/></svg>' +
          '<label for="search-input" class="sr-only">Search</label>' +
          '<input id="search-input" type="search" autocomplete="off" placeholder="Search frames, colours, model code…">' +
          '<span class="search-esc">Esc to close</span>' +
          '<button type="button" class="icon-btn" id="search-close" aria-label="Close search">' +
            '<svg viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19"/></svg>' +
          '</button>' +
        '</div>' +
        '<div id="search-body"></div>' +
      '</div>' +
    '</div>' +
    '<div class="search-dim" id="search-dim"></div>';
  header.insertAdjacentElement('afterend', panel);

  var input = $('search-input');
  var body  = $('search-body');
  var showAll = false;

  // Each product's searchable fields, with a label used for the yellow "why it matched" tag
  function fields(p) {
    var list = [
      { text: p.name, tag: p.name },
      { text: p.id, tag: p.id },
      { text: p.type === 'sunglasses' ? 'sunglasses sun shades' : 'frame frames optical glasses spectacles', tag: p.type === 'sunglasses' ? 'Sunglasses' : 'Frame' },
      { text: p.shape, tag: cap(p.shape) },
      { text: p.material, tag: cap(p.material) },
      { text: p.gender, tag: cap(p.gender) }
    ];
    p.colours.forEach(function (c) { list.push({ text: c, tag: c }); });
    if (p.rim) list.push({ text: p.rim + ' rim ' + (p.rim === 'rimless' ? 'rimless' : ''), tag: cap(p.rim) + ' rim' });
    if (p.polarised) list.push({ text: 'polarised polarized', tag: 'Polarised' });
    return list;
  }

  // Returns the tag of the first word's match, or null if any word doesn't match
  function matchProduct(p, words) {
    var f = fields(p), firstTag = null;
    for (var i = 0; i < words.length; i++) {
      var hit = f.find(function (x) { return x.text.toLowerCase().indexOf(words[i]) !== -1; });
      if (!hit) return null;
      if (!firstTag) firstTag = hit.tag;
    }
    return firstTag;
  }

  function chipsHTML(label) {
    return '<div class="search-chips"><span class="search-label">' + label + '</span><div>' +
      POPULAR.map(function (w) { return '<button type="button" class="search-chip">' + w + '</button>'; }).join('') +
      '</div></div>';
  }

  function resultHTML(p, tag) {
    var count = p.shops.length + (p.shops.length === 1 ? ' shop' : ' shops');
    var desc = cap(p.shape) + ' · ' + (p.type === 'sunglasses' ? 'Sunglasses' : cap(p.material));
    return '<a class="search-result" href="product.html?id=' + p.id + '">' +
      '<span class="search-thumb">' + photoOrDrawing(p, p.colours.indexOf(tag) !== -1 ? tag : p.colours[0]) + '</span>' +
      '<span class="search-info"><b>' + p.name + '</b><small>' + p.id + ' · ' + desc + '</small></span>' +
      '<span class="search-tag">' + tag + '</span>' +
      '<span class="search-shops">' + (p.shops.length ? 'At ' + count : 'Ask a shop') + '</span>' +
    '</a>';
  }

  function render() {
    var q = input.value.trim().toLowerCase();
    if (!q) { body.innerHTML = chipsHTML('POPULAR'); return; }

    var words = q.split(/\s+/);
    var hits = [];
    PRODUCTS.forEach(function (p) {
      var tag = matchProduct(p, words);
      if (tag) hits.push({ p: p, tag: tag });
    });

    if (!hits.length) {
      var safe = input.value.replace(/[<>&"]/g, '');
      body.innerHTML =
        '<div class="search-empty"><h3>No frames match "' + safe + '".</h3>' +
        '<p>Try fewer words, a colour, a shape or a model code like PZ1004.</p>' +
        '<a href="frames.html" class="btn btn-red">Browse all frames</a></div>' + chipsHTML('TRY INSTEAD');
      return;
    }

    var shown = showAll ? hits : hits.slice(0, 5);
    body.innerHTML =
      '<span class="search-label">' + hits.length + (hits.length === 1 ? ' RESULT' : ' RESULTS') + '</span>' +
      '<div class="search-results">' + shown.map(function (h) { return resultHTML(h.p, h.tag); }).join('') + '</div>' +
      (hits.length > shown.length ? '<button type="button" class="search-more" id="search-more">See all ' + hits.length + ' results →</button>' : '');
  }

  function open() {
    panel.hidden = false;
    openBtn.classList.add('is-open');
    showAll = false;
    render();
    input.focus();
  }
  function close() {
    panel.hidden = true;
    openBtn.classList.remove('is-open');
  }

  openBtn.addEventListener('click', function () { panel.hidden ? open() : close(); });
  $('search-close').addEventListener('click', close);
  $('search-dim').addEventListener('click', close);
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !panel.hidden) close(); });
  input.addEventListener('input', function () { showAll = false; render(); });

  body.addEventListener('click', function (e) {
    var chip = e.target.closest('.search-chip');
    if (chip) { input.value = chip.textContent; showAll = false; render(); input.focus(); }
    if (e.target.id === 'search-more') { showAll = true; render(); }
  });
})();

// Keep the search panel just under the header (header height differs on phones)
(function () {
  var h = document.querySelector('.site-header');
  function setH() { if (h) document.documentElement.style.setProperty('--header-h', h.getBoundingClientRect().bottom + 'px'); }
  window.addEventListener('resize', setH);
  window.addEventListener('scroll', setH);
  setH();
})();


// =========================================================
// MEASURE POP-UP — "Measure my face" opens over the page instead of leaving it
// (the measure page loads inside with ?popup=1 and tells this page when it's done)
// =========================================================
if (page !== 'fit') {
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href*="fit.html?measure=1"]');
    if (!a || e.ctrlKey || e.metaKey || e.shiftKey) return;
    e.preventDefault(); openMeasure(a.getAttribute('href'));
  });
}
function openMeasure(href) {
  closeMeasure();
  var box = document.createElement('div');
  box.className = 'measure-pop'; box.id = 'measure-pop';
  box.innerHTML = '<div class="measure-pop-card" role="dialog" aria-modal="true" aria-label="Measure your face">' +
    '<button type="button" class="measure-pop-x" aria-label="Close">×</button>' +
    '<iframe src="' + href + (href.indexOf('?') > -1 ? '&' : '?') + 'popup=1" allow="camera" title="Measure your face"></iframe></div>';
  document.body.appendChild(box); document.body.classList.add('pop-open');
  box.querySelector('.measure-pop-x').onclick = closeMeasure;
  box.addEventListener('click', function (e) { if (e.target === box) closeMeasure(); });
}
function closeMeasure() {
  var box = document.getElementById('measure-pop'); if (!box) return;
  box.remove(); document.body.classList.remove('pop-open');   // removing the frame also turns the camera off
}
document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeMeasure(); });
window.addEventListener('message', function (e) {
  if (e.origin !== location.origin || !e.data || e.data.philliz !== 'measured') return;
  closeMeasure();
  // show the result: on a frames / product page refresh it, elsewhere go to frames sorted by fit
  if (page === 'frame' || page === 'sunglass' || page === 'sunglasses' || page === 'product') location.reload();
  else location.href = (e.data.list || 'frames.html') + '?sort=fit';
});


// My List (wishlist): hearts + side panel, see js/wishlist.js
['js/wishlist.js?v=2', 'js/stats.js?v=1'].forEach(function (src) { var s = document.createElement('script'); s.src = src; document.body.appendChild(s); });
