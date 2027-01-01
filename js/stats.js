// =========================================================
// PHILLIZ - POPULAR COUNTER
// Counts hearts, try-ons and frame clicks (anonymous, no cookies, no names)
// with GoatCounter. Every night a GitHub job adds them up and writes
// js/popularity.js, which sets the order of the POPULAR row on the home page.
// Loaded at the end of main.js on every page.
// =========================================================
(function () {
  'use strict';

  // Your GoatCounter code: the "philliz" in philliz.goatcounter.com.
  // Leave it empty and nothing is counted (the site works the same).
  var GC_CODE = 'philliz';

  if (!GC_CODE || window.phillizStats) return;
  window.phillizStats = true;

  // ---------- load GoatCounter (it also counts normal page visits) ----------
  var waiting = [];
  var s = document.createElement('script');
  s.async = true;
  s.src = 'https://gc.zgo.at/count.js';
  s.setAttribute('data-goatcounter', 'https://' + GC_CODE + '.goatcounter.com/count');
  s.onload = function () { var q = waiting; waiting = []; q.forEach(send); };
  document.head.appendChild(s);

  function send(name) {
    if (window.goatcounter && typeof window.goatcounter.count === 'function') {
      window.goatcounter.count({ path: name, title: name, event: true });
    } else {
      waiting.push(name);
    }
  }

  // ---------- "once per phone" rules ----------
  function load(key) { try { return JSON.parse(localStorage.getItem(key)) || {}; } catch (e) { return {}; } }
  function save(key, v) { try { localStorage.setItem(key, JSON.stringify(v)); } catch (e) {} }
  function today() { var d = new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); }

  // try-ons and clicks: once per frame per day
  function oncePerDay(kind, id) {
    var log = load('philliz-counted-day');
    if (log.day !== today()) log = { day: today(), sent: {} };
    var k = kind + '-' + id;
    if (log.sent[k]) return;
    log.sent[k] = 1;
    save('philliz-counted-day', log);
    send(k);
  }
  // hearts: once per frame per phone, ever (un-heart and heart again does not count twice)
  function heartOnce(id) {
    var done = load('philliz-counted-hearts');
    if (done[id]) return;
    done[id] = 1;
    save('philliz-counted-hearts', done);
    send('heart-' + id);
  }

  // ---------- what gets counted ----------
  var page = document.body.dataset.page;
  var pageId = new URLSearchParams(location.search).get('id');

  // heart: wishlist.js tells us when a frame is added to My List
  document.addEventListener('philliz:heart', function (e) {
    if (e.detail && e.detail.id) heartOnce(e.detail.id);
  });

  if (page === 'product' && pageId) {
    // click: someone opened this frame's page
    oncePerDay('view', pageId);

    // try-on: the try-on pop-up opened on this frame's page
    var modal = document.getElementById('ar-modal');
    if (modal) {
      var check = function () { if (!modal.hidden) oncePerDay('tryon', pageId); };
      new MutationObserver(check).observe(modal, { attributes: true, attributeFilter: ['hidden'] });
      check();
    }
  }
})();
