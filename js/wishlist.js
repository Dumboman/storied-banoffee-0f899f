// =========================================================
// PHILLIZ — MY LIST (wishlist)
// Tap the heart on a frame to save it. The header heart opens a side panel with the saved frames.
// Saved only in this browser (localStorage) — no account, nothing sent anywhere.
// Loaded after data.js and main.js on every page.
// =========================================================
(function () {
  'use strict';
  var KEY = 'philliz-list';
  var HEART = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.5-7 10-7 10z"/></svg>';
  var CROSS = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';

  // ---------- saved list: [{ id, colour, t }] newest first ----------
  function read() {
    try { var l = JSON.parse(localStorage.getItem(KEY)); return Array.isArray(l) ? l : []; }
    catch (e) { return []; }
  }
  function write(l) {
    try { localStorage.setItem(KEY, JSON.stringify(l)); } catch (e) {}
    refresh();
  }
  function product(id) {
    var all = window.PRODUCTS || [];
    for (var i = 0; i < all.length; i++) if (all[i].id === id) return all[i];
    return null;
  }
  // frames that still exist on the site (deleted or hidden ones are left out)
  function items() { return read().filter(function (i) { return product(i.id); }); }
  function has(id) { return read().some(function (i) { return i.id === id; }); }
  function add(id, colour) {
    var l = read().filter(function (i) { return i.id !== id; });
    l.unshift({ id: id, colour: colour || '', t: Date.now() });
    write(l);
    toast();
    // tell stats.js (popular counter) that this frame got a heart
    try { document.dispatchEvent(new CustomEvent('philliz:heart', { detail: { id: id } })); } catch (e) {}
  }
  function remove(id) { write(read().filter(function (i) { return i.id !== id; })); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  // ---------- styles ----------
  var css = '' +
    '.save-btn.saved svg{fill:var(--scarlet,#D7261E);stroke:var(--scarlet,#D7261E)}' +
    '.wl-open{position:relative}' +
    '.wl-badge{position:absolute;top:2px;right:0;min-width:17px;height:17px;padding:0 4px;border-radius:9px;background:var(--scarlet,#D7261E);color:#fff;font:700 10px/17px var(--font-body,Inter,sans-serif);text-align:center;pointer-events:none}' +
    '.wl-badge[hidden]{display:none}' +
    '.wl-title-row{display:flex;align-items:flex-start;gap:12px}' +
    '.wl-title-row h1{flex:1;min-width:0}' +
    '.wl-product-heart{flex:none;width:48px;height:48px;border:1px solid var(--line,#DCE6F0);border-radius:50%;background:#fff;color:var(--navy,#0B2A5B);display:flex;align-items:center;justify-content:center;margin-top:4px}' +
    '.wl-product-heart svg{width:24px;height:24px}' +
    '.wl-overlay{position:fixed;inset:0;background:rgba(11,42,91,.35);z-index:900;opacity:0;transition:opacity .2s}' +
    '.wl-overlay.show{opacity:1}' +
    '.wl-panel{position:fixed;top:0;right:0;bottom:0;width:440px;max-width:100vw;background:#fff;z-index:901;display:flex;flex-direction:column;box-shadow:-12px 0 32px rgba(11,42,91,.18);transform:translateX(100%);transition:transform .25s ease;color:var(--navy,#0B2A5B);font-family:var(--font-body,Inter,sans-serif)}' +
    '.wl-panel.show{transform:none}' +
    '.wl-overlay[hidden],.wl-panel[hidden],.wl-toast[hidden]{display:none}' +
    '.wl-head{height:64px;flex:none;display:flex;align-items:center;justify-content:space-between;padding:0 12px 0 20px;border-bottom:1px solid var(--line,#DCE6F0)}' +
    '.wl-head h2{margin:0;font:700 18px/1 var(--font-brand,Jost,sans-serif);letter-spacing:1px}' +
    '.wl-x{width:44px;height:44px;border:0;background:none;color:inherit;display:flex;align-items:center;justify-content:center}' +
    '.wl-x svg,.wl-rm svg{width:20px;height:20px}' +
    '.wl-body{flex:1;overflow-y:auto;overscroll-behavior:contain;padding:0 20px}' +
    '.wl-list{list-style:none;margin:0;padding:0}' +
    '.wl-row{display:flex;align-items:center;gap:12px;padding:10px 0;border-bottom:1px solid var(--line,#DCE6F0)}' +
    '.wl-row a{display:flex;align-items:center;gap:12px;flex:1;min-width:0;color:inherit}' +
    '.wl-row a:hover .wl-name{color:var(--scarlet,#D7261E)}' +
    '.wl-pic{width:96px;height:56px;flex:none;background:var(--sky-light,#EAF5FC);display:flex;align-items:center;justify-content:center;overflow:hidden}' +
    '.wl-pic img,.wl-pic svg{max-width:88%;max-height:84%;object-fit:contain}' +
    '.wl-txt{display:flex;flex-direction:column;gap:2px;min-width:0}' +
    '.wl-name{font-size:15px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
    '.wl-sub{font-size:12px;color:var(--slate,#4A5875)}' +
    '.wl-rm{width:40px;height:40px;flex:none;border:0;background:none;color:var(--slate,#4A5875);display:flex;align-items:center;justify-content:center}' +
    '.wl-rm:hover{color:var(--scarlet,#D7261E)}' +
    '.wl-empty{margin:48px 0;text-align:center;color:var(--slate,#4A5875);font-size:15px}' +
    '.wl-empty svg{width:32px;height:32px;display:block;margin:0 auto 10px}' +
    '.wl-foot{flex:none;padding:14px 20px 18px;border-top:1px solid var(--line,#DCE6F0);text-align:center}' +
    '.wl-clear{border:0;background:none;color:inherit;font:600 13px var(--font-body,Inter,sans-serif);text-decoration:underline;text-underline-offset:3px;padding:6px 10px}' +
    '.wl-clear.sure{color:var(--scarlet,#D7261E)}' +
    '.wl-toast{position:fixed;left:50%;bottom:24px;transform:translateX(-50%);z-index:950;background:var(--navy,#0B2A5B);color:#fff;padding:12px 16px;display:flex;align-items:center;gap:18px;font:500 14px var(--font-body,Inter,sans-serif);box-shadow:0 8px 24px rgba(11,42,91,.3);max-width:calc(100vw - 28px)}' +
    '.wl-toast svg{width:18px;height:18px;fill:var(--scarlet,#D7261E);stroke:var(--scarlet,#D7261E);vertical-align:-4px;margin-right:8px}' +
    '.wl-toast button{border:0;background:none;color:#fff;font:700 14px var(--font-body,Inter,sans-serif);text-decoration:underline;text-underline-offset:3px;padding:4px}' +
    'html.wl-lock{overflow:hidden}' +
    '@media (max-width:600px){.wl-panel{width:100vw}.wl-toast{left:14px;right:14px;transform:none;justify-content:space-between}}';
  var style = document.createElement('style');
  style.textContent = css;
  document.head.appendChild(style);

  // ---------- panel, overlay, toast ----------
  var overlay = document.createElement('div');
  overlay.className = 'wl-overlay'; overlay.hidden = true;
  var panel = document.createElement('aside');
  panel.className = 'wl-panel'; panel.hidden = true;
  panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-modal', 'true'); panel.setAttribute('aria-labelledby', 'wl-title');
  panel.innerHTML =
    '<div class="wl-head"><h2 id="wl-title">MY LIST</h2><button type="button" class="wl-x" aria-label="Close my list">' + CROSS + '</button></div>' +
    '<div class="wl-body"><ul class="wl-list"></ul><p class="wl-empty">' + HEART + 'Tap the heart on any frame<br>to save it here.</p></div>' +
    '<div class="wl-foot"><button type="button" class="wl-clear">Clear list</button></div>';
  var toastEl = document.createElement('div');
  toastEl.className = 'wl-toast'; toastEl.hidden = true; toastEl.setAttribute('role', 'status');
  toastEl.innerHTML = '<span>' + HEART + 'Added to your list</span><button type="button">View</button>';
  document.body.appendChild(overlay);
  document.body.appendChild(panel);
  document.body.appendChild(toastEl);

  var listEl = panel.querySelector('.wl-list'), emptyEl = panel.querySelector('.wl-empty');
  var clearBtn = panel.querySelector('.wl-clear'), lastFocus = null;

  function picture(p, colour) {
    if (typeof window.photoOrDrawing === 'function') {
      try { return window.photoOrDrawing(p, colour || p.colours[0]); } catch (e) {}
    }
    return '';
  }
  function renderPanel() {
    var l = items();
    panel.querySelector('#wl-title').textContent = 'MY LIST (' + l.length + ')';
    listEl.innerHTML = l.map(function (i) {
      var p = product(i.id), colour = p.colours.indexOf(i.colour) >= 0 ? i.colour : p.colours[0];
      return '<li class="wl-row"><a href="product.html?id=' + encodeURIComponent(p.id) + '">' +
        '<span class="wl-pic">' + picture(p, colour) + '</span>' +
        '<span class="wl-txt"><span class="wl-name">' + esc(p.name) + '</span><span class="wl-sub">' + esc(p.id) + ' \u00b7 ' + esc(colour) + '</span></span></a>' +
        '<button type="button" class="wl-rm" data-id="' + esc(p.id) + '" aria-label="Remove ' + esc(p.name) + ' from my list">' + CROSS + '</button></li>';
    }).join('');
    emptyEl.hidden = l.length > 0;
    panel.querySelector('.wl-foot').hidden = l.length === 0;
    resetClear();
  }
  function open() {
    lastFocus = document.activeElement;
    renderPanel();
    overlay.hidden = false; panel.hidden = false;
    document.documentElement.classList.add('wl-lock');
    requestAnimationFrame(function () { overlay.classList.add('show'); panel.classList.add('show'); });
    hideToast();
    panel.querySelector('.wl-x').focus();
  }
  function close() {
    overlay.classList.remove('show'); panel.classList.remove('show');
    document.documentElement.classList.remove('wl-lock');
    setTimeout(function () { if (!panel.classList.contains('show')) { overlay.hidden = true; panel.hidden = true; } }, 260);
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }
  function isOpen() { return !panel.hidden && panel.classList.contains('show'); }

  overlay.addEventListener('click', close);
  panel.querySelector('.wl-x').addEventListener('click', close);
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && isOpen()) close(); });
  listEl.addEventListener('click', function (e) {
    var b = e.target.closest('.wl-rm');
    if (b) { remove(b.dataset.id); }
  });

  // "Clear list" asks once more before clearing
  var clearTimer = null;
  function resetClear() { clearBtn.classList.remove('sure'); clearBtn.textContent = 'Clear list'; clearTimeout(clearTimer); }
  clearBtn.addEventListener('click', function () {
    if (!clearBtn.classList.contains('sure')) {
      clearBtn.classList.add('sure'); clearBtn.textContent = 'Tap again to clear all';
      clearTimer = setTimeout(resetClear, 3000);
      return;
    }
    write([]);
  });

  // ---------- toast after saving ----------
  var toastTimer = null;
  function toast() {
    if (isOpen()) return;
    toastEl.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(hideToast, 3000);
  }
  function hideToast() { toastEl.hidden = true; clearTimeout(toastTimer); }
  toastEl.querySelector('button').addEventListener('click', open);

  // ---------- header heart: opens the panel, shows the count ----------
  function headerBtns() { return document.querySelectorAll('.site-header [aria-label="Saved frames"], .site-header .wl-open'); }
  headerBtns().forEach(function (b) {
    b.classList.add('wl-open');
    b.setAttribute('aria-haspopup', 'dialog');
    if (!b.querySelector('.wl-badge')) { var s = document.createElement('span'); s.className = 'wl-badge'; s.hidden = true; b.appendChild(s); }
    b.addEventListener('click', function (e) { e.preventDefault(); open(); });
  });

  // ---------- product page: a heart next to the name ----------
  var pName = document.getElementById('p-name');
  var pageId = new URLSearchParams(location.search).get('id');
  if (pName && document.body.dataset.page === 'product') {
    var p0 = product(pageId) || (window.PRODUCTS || [])[0];
    if (p0) {
      var rowEl = document.createElement('div');
      rowEl.className = 'wl-title-row';
      pName.parentNode.insertBefore(rowEl, pName);
      rowEl.appendChild(pName);
      var hb = document.createElement('button');
      hb.type = 'button'; hb.className = 'save-btn wl-product-heart'; hb.dataset.id = p0.id;
      hb.innerHTML = HEART;
      rowEl.appendChild(hb);
    }
  }

  // ---------- every heart button (cards and product page) ----------
  function idOf(btn) {
    if (btn.dataset.id) return btn.dataset.id;
    var card = btn.closest('[data-id]');
    return card ? card.dataset.id : null;
  }
  function colourOf(btn) {
    var card = btn.closest('.card');
    var dot = card && card.querySelector('.card-dots .dot.active');
    if (dot) return dot.dataset.colour;
    var cn = document.getElementById('colour-name');
    return cn && btn.classList.contains('wl-product-heart') ? cn.textContent.trim() : '';
  }
  function paintHearts() {
    document.querySelectorAll('.save-btn').forEach(function (b) {
      var id = idOf(b); if (!id) return;
      var on = has(id), p = product(id), n = p ? p.name : id;
      b.classList.toggle('saved', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
      b.setAttribute('aria-label', on ? 'Remove ' + n + ' from my list' : 'Save ' + n + ' to my list');
      b.title = on ? 'Saved \u2014 tap to remove' : 'Save to my list';
    });
  }
  // capture phase: runs before main.js's old toggle, which then never sees the click
  document.addEventListener('click', function (e) {
    var b = e.target.closest('.save-btn');
    if (!b || panel.contains(b)) return;
    var id = idOf(b); if (!id) return;
    e.preventDefault(); e.stopPropagation();
    if (has(id)) remove(id); else add(id, colourOf(b));
  }, true);

  function refresh() {
    paintHearts();
    var n = items().length;
    headerBtns().forEach(function (b) {
      var s = b.querySelector('.wl-badge'); if (!s) return;
      s.textContent = n > 99 ? '99+' : n; s.hidden = n === 0;
      b.setAttribute('aria-label', 'Saved frames' + (n ? ' (' + n + ')' : ''));
    });
    if (!panel.hidden) renderPanel();
  }

  // cards are drawn by main.js (and redrawn on filter/sort): repaint hearts when they change
  var queued = false;
  new MutationObserver(function () {
    if (queued) return; queued = true;
    requestAnimationFrame(function () { queued = false; paintHearts(); });
  }).observe(document.body, { childList: true, subtree: true });
  // another tab changed the list
  window.addEventListener('storage', function (e) { if (e.key === KEY) refresh(); });

  refresh();
  window.phillizList = { open: open, items: items };
})();
