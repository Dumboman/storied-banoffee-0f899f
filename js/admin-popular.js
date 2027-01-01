// =========================================================
// PHILLIZ ADMIN - POPULAR TAB
// Hearts, try-ons and frame clicks per frame, with stock-style ranges
// (1D 1W 1M 6M 1Y All). Reads the daily history that the nightly job
// (.github/workflows/popularity.yml) saves on the "stats" branch, which the
// public site does not serve. Uses the GitHub sign-in the admin page already saved.
// Loaded by admin.html after admin.js.
// =========================================================
(function () {
  'use strict';

  var RANGES = [['1D', 1], ['1W', 7], ['1M', 30], ['6M', 182], ['1Y', 365], ['All', 0]];
  var C = { navy: '#0B2A5B', slate: '#4A5875', line: '#DCE6F0', sky: '#2F7FA8', skyL: '#EAF5FC', red: '#D7261E', green: '#1E8A4C' };
  var state = { range: '1M', showAll: false, hist: null, products: null, loading: false };

  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function cfg() { try { return JSON.parse(localStorage.getItem('philliz-admin')) || {}; } catch (e) { return {}; } }
  function slug(s) { return String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'colour'; }

  // ---------- reading from GitHub ----------
  function ghRaw(path, ref) {
    var c = cfg();
    if (!c.token || !c.owner || !c.repo) return Promise.reject(new Error('Sign in to the admin page first.'));
    var url = (c.api || 'https://api.github.com') + '/repos/' + c.owner + '/' + c.repo + '/contents/' + path + (ref ? '?ref=' + encodeURIComponent(ref) : '');
    return fetch(url, {
      headers: { 'Authorization': 'Bearer ' + c.token, 'Accept': 'application/vnd.github.raw', 'X-GitHub-Api-Version': '2022-11-28' },
      cache: 'no-store'
    }).then(function (r) {
      if (r.status === 404) return null;
      if (!r.ok) throw new Error('GitHub said ' + r.status);
      return r.text();
    });
  }
  function loadAll() {
    state.loading = true; render();
    var c = cfg();
    return Promise.all([
      ghRaw('history.json', 'stats'),
      ghRaw('js/data.js', c.branch || 'main')
    ]).then(function (res) {
      state.hist = res[0] ? JSON.parse(res[0]) : { days: {} };
      var products = [];
      if (res[1]) { try { products = new Function(res[1] + '\n;return typeof PRODUCTS !== "undefined" ? PRODUCTS : [];')(); } catch (e) {} }
      state.products = products;
      state.error = null;
    }).catch(function (e) { state.error = e.message || String(e); })
      .then(function () { state.loading = false; render(); });
  }

  // ---------- dates ----------
  function dayStr(d) { return d.toISOString().slice(0, 10); }
  function addDays(s, n) { var d = new Date(s + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return dayStr(d); }
  function nice(s) { var d = new Date(s + 'T00:00:00Z'); return d.getUTCDate() + ' ' + ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][d.getUTCMonth()] + (s.slice(0, 4) !== dayStr(new Date()).slice(0, 4) ? ' ' + s.slice(0, 4) : ''); }
  function daysBetween(a, b) { return Math.round((new Date(b + 'T00:00:00Z') - new Date(a + 'T00:00:00Z')) / 864e5) + 1; }

  // ---------- numbers for the chosen range ----------
  function compute() {
    var days = (state.hist && state.hist.days) || {};
    var keys = Object.keys(days).sort();
    var last = keys.length ? keys[keys.length - 1] : dayStr(new Date());
    var len = 0; RANGES.forEach(function (r) { if (r[0] === state.range) len = r[1]; });
    if (!len) len = keys.length ? daysBetween(keys[0], last) : 1;
    var start = addDays(last, -(len - 1)), prevEnd = addDays(start, -1), prevStart = addDays(start, -len);
    var cap = 30 * Math.max(1, len / 30);             // click cap: 30 points per 30 days

    var dayList = []; for (var d = start; d <= last; d = addDays(d, 1)) dayList.push(d);
    var weekly = dayList.length > 90;                 // long ranges: one chart point per week
    var buckets = [];
    dayList.forEach(function (d, i) {
      if (!weekly || i % 7 === 0) buckets.push({ from: d, to: d, h: 0, t: 0, v: 0 });
      var b = buckets[buckets.length - 1]; b.to = d;
      var row = days[d] || {};
      Object.keys(row).forEach(function (id) { b.h += row[id].h || 0; b.t += row[id].t || 0; b.v += row[id].v || 0; });
    });

    var per = {};
    function add(id, d, r, which) {
      var p = per[id] || (per[id] = { id: id, h: 0, t: 0, v: 0, ph: 0, pt: 0, pv: 0, series: {} });
      if (which === 'cur') { p.h += r.h || 0; p.t += r.t || 0; p.v += r.v || 0; p.series[d] = (r.h || 0) * 3 + (r.t || 0) * 2 + (r.v || 0); }
      else { p.ph += r.h || 0; p.pt += r.t || 0; p.pv += r.v || 0; }
    }
    keys.forEach(function (d) {
      var which = d >= start && d <= last ? 'cur' : (d >= prevStart && d <= prevEnd ? 'prev' : null);
      if (!which) return;
      Object.keys(days[d]).forEach(function (id) { add(id, d, days[d][id], which); });
    });
    var byId = {}; (state.products || []).forEach(function (p) { byId[p.id] = p; });
    (state.products || []).forEach(function (p) { if (!per[p.id]) per[p.id] = { id: p.id, h: 0, t: 0, v: 0, ph: 0, pt: 0, pv: 0, series: {} }; });

    var rows = Object.keys(per).map(function (id) {
      var r = per[id];
      r.product = byId[id] || null;
      r.points = r.h * 3 + r.t * 2 + Math.min(r.v, cap);
      r.prevPoints = r.ph * 3 + r.pt * 2 + Math.min(r.pv, cap);
      r.capped = r.v > cap;
      r.spark = dayList.map(function (d) { return r.series[d] || 0; });
      if (weekly) { var w = []; r.spark.forEach(function (v, i) { if (i % 7 === 0) w.push(0); w[w.length - 1] += v; }); r.spark = w; }
      return r;
    }).filter(function (r) { return r.product || r.points > 0; });
    rows.sort(function (a, b) { return b.points - a.points || b.v - a.v || (a.id < b.id ? -1 : 1); });

    var tot = { h: 0, t: 0, v: 0, ph: 0, pt: 0, pv: 0, active: 0, prevActive: 0 };
    rows.forEach(function (r) {
      tot.h += r.h; tot.t += r.t; tot.v += r.v; tot.ph += r.ph; tot.pt += r.pt; tot.pv += r.pv;
      if (r.h + r.t + r.v > 0) tot.active++;
      if (r.ph + r.pt + r.pv > 0) tot.prevActive++;
    });
    return { start: start, last: last, len: len, rows: rows, tot: tot, buckets: buckets, weekly: weekly, hasData: keys.length > 0, firstDay: keys[0], cap: cap, comparable: keys.length > 0 && keys[0] <= prevStart };
  }

  // ---------- drawing ----------
  function spark(vals) {
    var w = 120, h = 32, n = vals.length, mx = Math.max.apply(null, vals.concat([1]));
    if (n < 2) vals = [vals[0] || 0, vals[0] || 0], n = 2;
    var half = Math.floor(n / 2), a = 0, b = 0;
    vals.forEach(function (v, i) { if (i < half) a += v; else if (i >= n - half) b += v; });
    var col = vals.every(function (v) { return !v; }) ? C.line : (b > a ? C.green : b < a ? C.red : C.slate);   // busier second half = green
    var pts = vals.map(function (v, i) { return (i * (w - 4) / (n - 1) + 2).toFixed(1) + ',' + (h - 3 - (v / mx) * (h - 8)).toFixed(1); }).join(' ');
    return '<svg width="' + w + '" height="' + h + '" viewBox="0 0 ' + w + ' ' + h + '" aria-hidden="true"><polyline points="' + pts + '" fill="none" stroke="' + col + '" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/></svg>';
  }
  function chart(buckets, weekly) {
    var sec = $('popular'), W = Math.max(300, Math.min(1100, (sec && sec.clientWidth ? sec.clientWidth - 80 : 1000))), H = W < 600 ? 160 : 190, n = buckets.length;
    var mx = Math.max.apply(null, buckets.map(function (b) { return Math.max(b.v, b.t, b.h); }).concat([1])) * 1.1;
    function x(i) { return n < 2 ? W / 2 : i * W / (n - 1); }
    function y(v) { return H - (v / mx) * H; }
    function line(k) { return buckets.map(function (b, i) { return (i ? 'L' : 'M') + x(i).toFixed(1) + ',' + y(b[k]).toFixed(1); }).join(' '); }
    var area = n > 1 ? line('v') + ' L' + W + ',' + H + ' L0,' + H + ' Z' : '';
    var grid = [0, H / 2, H].map(function (yy) { return '<line x1="0" x2="' + W + '" y1="' + yy + '" y2="' + yy + '" stroke="' + C.line + '"/>'; }).join('');
    var ticks = [], step = Math.max(1, Math.round(n / (W < 600 ? 3 : 5)));
    for (var i = 0; i < n; i += step) ticks.push('<text x="' + x(i).toFixed(0) + '" y="' + (H + 18) + '" font-size="12" fill="' + C.slate + '" text-anchor="' + (i === 0 ? 'start' : 'middle') + '">' + nice(buckets[i].from) + '</text>');
    var dots = n === 1 ? ['v', 't', 'h'].map(function (k, j) { return '<circle cx="' + x(0) + '" cy="' + y(buckets[0][k]) + '" r="4" fill="' + [C.sky, C.navy, C.red][j] + '"/>'; }).join('') : '';
    var hit = buckets.map(function (b, i) {
      var bw = n < 2 ? W : W / (n - 1);
      return '<rect class="pp-hit" data-i="' + i + '" x="' + (x(i) - bw / 2).toFixed(1) + '" y="0" width="' + bw.toFixed(1) + '" height="' + H + '" fill="transparent"/>';
    }).join('');
    return '<svg class="pp-chart" viewBox="0 0 ' + W + ' ' + (H + 26) + '" style="width:100%;height:auto;display:block;overflow:visible">' + grid +
      (area ? '<path d="' + area + '" fill="' + C.skyL + '"/>' : '') +
      (n > 1 ? '<path d="' + line('v') + '" fill="none" stroke="' + C.sky + '" stroke-width="2.5" vector-effect="non-scaling-stroke"/>' +
        '<path d="' + line('t') + '" fill="none" stroke="' + C.navy + '" stroke-width="2" vector-effect="non-scaling-stroke"/>' +
        '<path d="' + line('h') + '" fill="none" stroke="' + C.red + '" stroke-width="2" vector-effect="non-scaling-stroke"/>' : dots) +
      ticks.join('') + '<line class="pp-cursor" x1="0" x2="0" y1="0" y2="' + H + '" stroke="' + C.navy + '" stroke-dasharray="3 3" visibility="hidden" vector-effect="non-scaling-stroke"/>' + hit + '</svg>' +
      '<div class="pp-tip" hidden></div>';
  }
  function change(cur, prev) {
    if (!cur && !prev) return '<span style="color:' + C.slate + '">\u2014</span>';
    if (!prev) return '<span style="color:' + C.green + ';font-weight:700">new</span>';
    var p = Math.round((cur - prev) / prev * 100);
    var col = p > 0 ? C.green : (p < 0 ? C.red : C.slate);
    return '<span style="color:' + col + ';font-weight:700">' + (p > 0 ? '+' : p < 0 ? '\u2212' : '') + Math.abs(p) + '%</span>';
  }
  function diff(cur, prev, label) {
    var d = cur - prev;
    if (!d) return '<div class="pp-sub" style="color:' + C.slate + '">same as ' + label + '</div>';
    return '<div class="pp-sub" style="color:' + (d > 0 ? C.green : C.red) + '">' + (d > 0 ? '\u25B2 ' : '\u25BC ') + Math.abs(d) + ' vs ' + label + '</div>';
  }
  function photo(p) {
    if (!p || !p.colours || !p.colours.length) return '';
    return '<img alt="" loading="lazy" src="images/products/' + encodeURIComponent(p.id) + '/' + slug(p.colours[0]) + '-front.png" onerror="this.remove()">';
  }

  // ---------- the tab ----------
  var css = '' +
    '#popular h2{margin:0}' +
    '.pp-top{display:flex;justify-content:space-between;align-items:flex-end;gap:16px;flex-wrap:wrap;margin-bottom:6px}' +
    '.pp-ranges{display:flex;gap:2px;border:1px solid ' + C.line + ';padding:3px}' +
    '.pp-ranges button{border:0;background:none;font:700 14px var(--font-body,Inter,sans-serif);color:' + C.navy + ';padding:7px 13px;cursor:pointer}' +
    '.pp-ranges button.on{background:' + C.navy + ';color:#fff}' +
    '.pp-when{font-size:14px;color:' + C.slate + '}' +
    '.pp-tiles{display:grid;grid-template-columns:repeat(4,1fr);gap:12px;margin:18px 0}' +
    '.pp-tile{background:#F3F7FB;border:1px solid ' + C.line + ';padding:12px 16px}' +
    '.pp-tile .pp-lab{font-size:12px;color:' + C.slate + ';text-transform:uppercase;letter-spacing:1px}' +
    '.pp-tile .pp-val{font:700 30px var(--font-brand,Jost,sans-serif);color:' + C.navy + '}' +
    '.pp-sub{font-size:13px;font-weight:600}' +
    '.pp-box{border:1px solid ' + C.line + ';padding:14px 18px 8px;margin-bottom:18px;position:relative}' +
    '.pp-box-head{display:flex;justify-content:space-between;flex-wrap:wrap;gap:8px;margin-bottom:8px;font-size:14px}' +
    '.pp-legend{display:flex;gap:16px;color:' + C.slate + ';font-size:13px}' +
    '.pp-tip{position:absolute;top:44px;background:#fff;border:1px solid ' + C.line + ';padding:8px 10px;font-size:13px;color:' + C.navy + ';pointer-events:none;white-space:nowrap;box-shadow:0 4px 12px rgba(11,42,91,.12)}' +
    '.pp-table-wrap{overflow-x:auto}' +
    '.pp-table{width:100%;border-collapse:collapse;font-size:15px;min-width:820px}' +
    '.pp-table th{font-size:12px;text-transform:uppercase;letter-spacing:.5px;color:' + C.slate + ';text-align:right;padding:0 8px 8px;border-bottom:2px solid ' + C.navy + '}' +
    '.pp-table th.l,.pp-table td.l{text-align:left}' +
    '.pp-table td{text-align:right;padding:9px 8px;border-bottom:1px solid ' + C.line + ';vertical-align:middle}' +
    '.pp-pic{width:96px;height:54px;background:' + C.skyL + ';display:flex;align-items:center;justify-content:center;overflow:hidden}' +
    '.pp-pic img{max-width:88%;max-height:84%;object-fit:contain}' +
    '.pp-name b{display:block}.pp-name span{color:' + C.slate + '}' +
    '.pp-tag{font-size:11px;font-weight:700;background:' + C.skyL + ';padding:2px 6px;margin-left:6px}' +
    '.pp-foot{display:flex;justify-content:space-between;flex-wrap:wrap;gap:10px;margin-top:14px;font-size:14px;color:' + C.slate + '}' +
    '.pp-foot button{border:0;background:none;color:' + C.navy + ';text-decoration:underline;font:inherit;cursor:pointer;padding:0}' +
    '.pp-note{margin-top:14px;padding:12px 14px;background:' + C.skyL + ';font-size:14px;color:' + C.navy + '}' +
    '.pp-empty{padding:40px 10px;text-align:center;color:' + C.slate + '}' +
    '@media (max-width:700px){.pp-tiles{grid-template-columns:1fr 1fr}}';

  function setup() {
    var list = $('list');
    if (!list || $('popular')) return;
    var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

    var btn = document.createElement('button');
    btn.className = 'btn btn-white'; btn.id = 'open-popular'; btn.type = 'button'; btn.textContent = 'Popular';
    var shopsBtn = $('open-shops');
    if (shopsBtn && shopsBtn.parentNode) shopsBtn.parentNode.insertBefore(btn, shopsBtn);
    else list.querySelector('.adm-row').appendChild(btn);

    var sec = document.createElement('section');
    sec.className = 'adm-card'; sec.id = 'popular'; sec.hidden = true;
    list.parentNode.insertBefore(sec, list.nextSibling);

    btn.addEventListener('click', open);
    sec.addEventListener('click', function (e) {
      var r = e.target.closest('[data-range]');
      if (r) { state.range = r.dataset.range; render(); return; }
      if (e.target.closest('#pp-back')) { close(); return; }
      if (e.target.closest('#pp-all')) { state.showAll = !state.showAll; render(); return; }
      if (e.target.closest('#pp-reload')) { loadAll(); }
    });
    sec.addEventListener('mousemove', hover);
    sec.addEventListener('mouseleave', function () { var t = sec.querySelector('.pp-tip'), c = sec.querySelector('.pp-cursor'); if (t) t.hidden = true; if (c) c.setAttribute('visibility', 'hidden'); });

    // if admin.js switches to another screen, hide this one
    new MutationObserver(function () {
      var others = ['connect', 'setup', 'list', 'editor', 'shops'].some(function (id) { var el = $(id); return el && !el.hidden; });
      if (others && !sec.hidden) sec.hidden = true;
    }).observe(document.body, { subtree: true, attributes: true, attributeFilter: ['hidden'] });
  }
  function open() {
    $('list').hidden = true;
    $('popular').hidden = false;
    window.scrollTo(0, 0);
    if (!state.hist) loadAll(); else render();
  }
  function close() {
    $('popular').hidden = true;
    $('list').hidden = false;
    window.scrollTo(0, 0);
  }

  var lastBuckets = [];
  function hover(e) {
    var hit = e.target.closest && e.target.closest('.pp-hit');
    var sec = $('popular'), tip = sec.querySelector('.pp-tip'), cur = sec.querySelector('.pp-cursor');
    if (!hit || !tip) return;
    var b = lastBuckets[+hit.dataset.i]; if (!b) return;
    var svg = hit.ownerSVGElement, box = sec.querySelector('.pp-box').getBoundingClientRect();
    var x = +hit.getAttribute('x') + +hit.getAttribute('width') / 2;
    cur.setAttribute('x1', x); cur.setAttribute('x2', x); cur.setAttribute('visibility', 'visible');
    tip.innerHTML = '<b>' + nice(b.from) + (b.to !== b.from ? ' \u2013 ' + nice(b.to) : '') + '</b><br>Clicks ' + b.v + ' \u00b7 Try-ons ' + b.t + ' \u00b7 Hearts ' + b.h;
    tip.hidden = false;
    var left = e.clientX - box.left + 14;
    if (left + tip.offsetWidth > box.width - 8) left = e.clientX - box.left - tip.offsetWidth - 14;
    tip.style.left = left + 'px';
  }

  function render() {
    var sec = $('popular'); if (!sec) return;
    var rangesHTML = '<div class="pp-ranges" role="group" aria-label="Time range">' + RANGES.map(function (r) {
      return '<button type="button" data-range="' + r[0] + '" class="' + (r[0] === state.range ? 'on' : '') + '" aria-pressed="' + (r[0] === state.range) + '">' + r[0] + '</button>';
    }).join('') + '</div>';
    var head = '<div class="adm-row" style="justify-content:space-between;margin-bottom:14px"><div><h2>Frames \u2014 popularity</h2>' +
      '<p class="adm-status" style="margin:0">Frames and sunglasses together \u00b7 updated every night at 00:07' +
      (state.hist && state.hist.updated ? ' \u00b7 last update ' + new Date(state.hist.updated).toLocaleString([], { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '') +
      '</p></div><button class="btn btn-white" id="pp-back" type="button">\u2190 Back to frames</button></div>';

    if (state.loading) { sec.innerHTML = head + '<div class="pp-empty">Loading\u2026</div>'; return; }
    if (state.error) { sec.innerHTML = head + '<div class="pp-empty">Couldn\u2019t load the numbers: ' + esc(state.error) + '<br><br><button class="btn btn-white" id="pp-reload" type="button">Try again</button></div>'; return; }
    if (!state.hist) { sec.innerHTML = head; return; }

    var m = compute();
    var label = { '1D': 'the day before', '1W': 'previous week', '1M': 'previous month', '6M': 'previous 6 months', '1Y': 'previous year', 'All': 'before' }[state.range];
    var when = m.start === m.last ? nice(m.last) : nice(m.start) + ' \u2013 ' + nice(m.last);
    if (!m.hasData) {
      sec.innerHTML = head + '<div class="pp-top"><span class="pp-when"></span>' + rangesHTML + '</div>' +
        '<div class="pp-empty">No numbers yet. The first ones arrive after tonight\u2019s update at 00:07.</div>';
      return;
    }
    var short = m.firstDay > m.start ? ' <span style="color:' + C.red + '">(counting started ' + nice(m.firstDay) + ')</span>' : '';
    var nFrames = (state.products || []).length;
    var cmp = state.range !== 'All' && m.comparable;
    var noCmp = state.range === 'All' ? '' : '<div class="pp-sub" style="color:' + C.slate + '">not enough history to compare yet</div>';
    var tiles = '<div class="pp-tiles">' +
      '<div class="pp-tile"><div class="pp-lab">Hearts</div><div class="pp-val">' + m.tot.h + '</div>' + (!cmp ? noCmp : diff(m.tot.h, m.tot.ph, label)) + '</div>' +
      '<div class="pp-tile"><div class="pp-lab">Try-ons</div><div class="pp-val">' + m.tot.t + '</div>' + (!cmp ? noCmp : diff(m.tot.t, m.tot.pt, label)) + '</div>' +
      '<div class="pp-tile"><div class="pp-lab">Frame clicks</div><div class="pp-val">' + m.tot.v + '</div>' + (!cmp ? noCmp : diff(m.tot.v, m.tot.pv, label)) + '</div>' +
      '<div class="pp-tile"><div class="pp-lab">Frames with activity</div><div class="pp-val">' + m.tot.active + (nFrames ? ' <span style="font-size:18px;color:' + C.slate + '">of ' + nFrames + '</span>' : '') + '</div>' + (!cmp ? noCmp : diff(m.tot.active, m.tot.prevActive, label)) + '</div>' +
      '</div>';
    lastBuckets = m.buckets;
    var box = '<div class="pp-box"><div class="pp-box-head"><b>All frames \u00b7 per ' + (m.weekly ? 'week' : 'day') + '</b><div class="pp-legend">' +
      '<span><b style="color:' + C.sky + '">\u2501</b> Clicks</span><span><b style="color:' + C.navy + '">\u2501</b> Try-ons</span><span><b style="color:' + C.red + '">\u2501</b> Hearts</span></div></div>' + chart(m.buckets, m.weekly) + '</div>';

    var shown = m.rows.filter(function (r) { return state.showAll || r.h + r.t + r.v > 0 || r.ph + r.pt + r.pv > 0; });
    var hidden = m.rows.length - shown.length;
    var body = shown.map(function (r, i) {
      var p = r.product || {}, sun = p.type === 'sunglasses';
      return '<tr><td class="l"><b style="font-size:17px">' + (i + 1) + '</b></td>' +
        '<td class="l"><div class="pp-pic">' + photo(r.product) + '</div></td>' +
        '<td class="l pp-name"><b>' + esc(r.id) + (p.isNew ? '<span class="pp-tag">NEW</span>' : '') + (sun ? '<span class="pp-tag">SUN</span>' : '') + '</b><span>' + esc(p.name || (r.product ? '' : 'no longer on the site')) + '</span>' +
        (r.capped ? '<br><small style="color:' + C.slate + '">clicks capped at ' + Math.round(m.cap) + ' pts</small>' : '') + '</td>' +
        '<td>' + r.h + '</td><td>' + r.t + '</td><td>' + r.v + '</td><td><b style="font-size:16px">' + Math.round(r.points) + '</b></td>' +
        '<td>' + spark(r.spark) + '</td><td>' + (state.range === 'All' ? '' : (cmp ? change(r.points, r.prevPoints) : '<span style="color:' + C.slate + '">\u2014</span>')) + '</td></tr>';
    }).join('');
    var table = '<div class="pp-table-wrap"><table class="pp-table"><thead><tr><th class="l">#</th><th class="l"></th><th class="l">Frame</th><th>\u2764\uFE0F Hearts</th><th>Try-ons</th><th>Clicks</th><th>Points</th><th>Trend</th><th>' + (state.range === 'All' ? '' : 'Change') + '</th></tr></thead><tbody>' +
      (body || '<tr><td colspan="9" class="l" style="color:' + C.slate + ';padding:20px 8px">Nothing in this range yet.</td></tr>') + '</tbody></table></div>';
    var foot = '<div class="pp-foot"><span>' + (hidden ? hidden + ' frames with no activity hidden \u00b7 <button id="pp-all" type="button">Show all</button>' : (state.showAll ? '<button id="pp-all" type="button">Hide frames with no activity</button>' : '')) + '</span>' +
      '<span>Points: \u2764\uFE0F 3 \u00b7 try-on 2 \u00b7 click 1 (clicks max ' + Math.round(m.cap) + ')</span></div>' +
      '<div class="pp-note">The home page <b>Popular</b> row always uses the <b>last 30 days</b> (this week counts double), whatever range you pick here. Frames you tick as Popular always go first.' +
      (state.range === '1D' ? ' <b>1D</b> is the last full day saved by the nightly update.' : '') + '</div>';

    sec.innerHTML = head + '<div class="pp-top"><span class="pp-when">' + when + short + '</span>' + rangesHTML + '</div>' + tiles + box + table + foot;
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', setup); else setup();
  // admin.js may build the list a moment later
  var tries = 0, t = setInterval(function () { if ($('popular') || ++tries > 40) return clearInterval(t); setup(); }, 250);
})();
