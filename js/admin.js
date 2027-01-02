// =========================================================
// PHILLIZ ADMIN — add, edit and remove frames.
// Saves straight into the GitHub repository; Netlify then republishes the site.
//  - js/data.js is read from GitHub, changed, and written back whole.
//  - A new 3D model is shrunk, sized and photographed (front, side, try-on) right here in the browser.
// =========================================================
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var VERSION = 'admin v6 · shops linked to frames';
  var KEY = 'philliz-admin';
  var cfg = load();
  var data = null;          // { SHOPS, COLOURS, PRODUCTS } from GitHub
  var editing = null;       // product being edited (null = new)
  var colourRows = [];      // [{ name, hex, isNewColour, files: { glb, front, side, fit } (Blobs), photos (existing paths), cut, srcBytes }]

  function load() { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(cfg)); } catch (e) {} }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function msg(text, kind) { var m = $('msg'); m.hidden = !text; m.textContent = text || ''; m.className = 'adm-msg ' + (kind || 'info'); if (text) m.scrollIntoView({ block: 'nearest' }); }
  function show(id, on) { $(id).hidden = !on; }
  function slug(s) { return String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'colour'; }

  // ---------------------------------------------------------
  // GitHub
  // ---------------------------------------------------------
  var API = 'https://api.github.com';
  function errText(e) { return (e && e.message || String(e)) + (e && e.where ? '  [' + e.where + ']' : ''); }
  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  // GitHub sometimes answers "BadObjectState" / 5xx while a repository is busy: try again a couple of times
  function gh(path, opts, tries) {
    tries = tries || 0;
    return gh1(path, opts).catch(function (e) {
      var busy = e.status >= 500 || e.status === 409 || /BadObjectState|try again|timeout/i.test(e.message);
      if (busy && tries < 2) return sleep(1500 * (tries + 1)).then(function () { return gh(path, opts, tries + 1); });
      throw e;
    });
  }
  function gh1(path, opts) {
    opts = opts || {};
    var url = (cfg.api || API) + '/repos/' + cfg.owner + '/' + cfg.repo + path;
    return fetch(url, {
      method: opts.method || 'GET',
      headers: Object.assign({ 'Authorization': 'Bearer ' + cfg.token, 'Accept': 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' },
        opts.body ? { 'Content-Type': 'application/json' } : {}, opts.headers || {}),
      body: opts.body ? JSON.stringify(opts.body) : undefined,
      cache: 'no-store'
    }).then(function (r) {
      if (opts.raw && r.ok) return r.text();
      if (r.status === 404 && opts.allow404) return null;
      return r.text().then(function (t) {
        var j = null; try { j = t ? JSON.parse(t) : null; } catch (e) {}
        if (!r.ok) {
          var why = r.status === 401 ? 'The access key is wrong or has expired.'
            : r.status === 403 ? 'The access key is not allowed to change this repository (it needs Contents: Read and write).'
            : r.status === 404 ? 'Repository not found. Check the username, repository name and branch.'
            : (j && j.message) || ('GitHub error ' + r.status);
          var err = new Error(why); err.status = r.status; err.where = (opts.method || 'GET') + ' ' + path.split('?')[0]; console.error('GitHub', err.where, r.status, t); throw err;
        }
        return j;
      });
    });
  }
  function blobToBase64(blob) {
    return new Promise(function (res, rej) { var fr = new FileReader(); fr.onload = function () { res(String(fr.result).split(',')[1]); }; fr.onerror = rej; fr.readAsDataURL(blob); });
  }
  // One commit with many files. files: [{ path, blob }]  deletes: [path]
  function commit(message, files, deletes, progress) {
    return commitGitData(message, files, deletes, progress).catch(function (e) {
      if (e.status === 401 || e.status === 403 || e.status === 404) throw e;
      console.warn('One-commit upload failed, saving file by file instead:', e.where, e.message);
      return commitFileByFile(message, files, deletes, progress);
    });
  }
  // fast way: all files in one commit (Git Data API)
  function commitGitData(message, files, deletes, progress) {
    var head, base;
    return gh('/git/ref/heads/' + cfg.branch).then(function (ref) {
      head = ref.object.sha; return gh('/git/commits/' + head);
    }).then(function (c) {
      base = c.tree.sha; var entries = [], i = 0;
      function next() {
        if (i >= files.length) return Promise.resolve();
        var f = files[i++]; if (progress) progress(i, files.length, f.path);
        return blobToBase64(f.blob).then(function (b64) {
          return gh('/git/blobs', { method: 'POST', body: { content: b64, encoding: 'base64' } });
        }).then(function (b) { entries.push({ path: f.path, mode: '100644', type: 'blob', sha: b.sha }); return next(); });
      }
      return next().then(function () {
        if (!deletes || !deletes.length) return entries;
        // only delete files that really exist (deleting a missing file makes GitHub fail)
        return gh('/git/trees/' + base + '?recursive=1').then(function (t) {
          var have = {}; t.tree.forEach(function (x) { have[x.path] = 1; });
          deletes.forEach(function (p) { if (have[p]) entries.push({ path: p, mode: '100644', type: 'blob', sha: null }); });
          return entries;
        });
      }).then(function (entries) {
        return gh('/git/trees', { method: 'POST', body: { base_tree: base, tree: entries } });
      });
    }).then(function (t) {
      return gh('/git/commits', { method: 'POST', body: { message: message, tree: t.sha, parents: [head] } });
    }).then(function (c) {
      return gh('/git/refs/heads/' + cfg.branch, { method: 'PATCH', body: { sha: c.sha } });
    });
  }
  // backup way: one file at a time (Contents API) — slower, the site may update a few times
  function commitFileByFile(message, files, deletes, progress) {
    var all = files.map(function (f) { return { path: f.path, blob: f.blob }; })
      .concat((deletes || []).map(function (p) { return { path: p, del: true }; }));
    // data.js last, so the site never lists a frame whose pictures are not there yet
    all.sort(function (a, b) { return (a.path === 'js/data.js') - (b.path === 'js/data.js'); });
    var i = 0;
    function shaOf(p) {
      return gh('/contents/' + encodeURI(p) + '?ref=' + encodeURIComponent(cfg.branch), { allow404: true }).then(function (j) { return j && j.sha; });
    }
    function next() {
      if (i >= all.length) return Promise.resolve();
      var f = all[i++]; if (progress) progress(i, all.length, f.path);
      return shaOf(f.path).then(function (sha) {
        if (f.del) return sha ? gh('/contents/' + encodeURI(f.path), { method: 'DELETE', body: { message: message, sha: sha, branch: cfg.branch } }) : null;
        return blobToBase64(f.blob).then(function (b64) {
          var body = { message: message, content: b64, branch: cfg.branch }; if (sha) body.sha = sha;
          return gh('/contents/' + encodeURI(f.path), { method: 'PUT', body: body });
        });
      }).then(next);
    }
    return next();
  }
  function listFiles(prefix) {   // every file path in the repo under prefix
    return gh('/git/ref/heads/' + cfg.branch).then(function (ref) { return gh('/git/commits/' + ref.object.sha); })
      .then(function (c) { return gh('/git/trees/' + c.tree.sha + '?recursive=1'); })
      .then(function (t) { return t.tree.filter(function (e) { return e.type === 'blob' && e.path.indexOf(prefix) === 0; }).map(function (e) { return e.path; }); });
  }

  // ---------------------------------------------------------
  // js/data.js  (read: run it; write: generate it)
  // ---------------------------------------------------------
  function readData() {
    return gh('/contents/js/data.js?ref=' + encodeURIComponent(cfg.branch), { raw: true, allow404: true, headers: { Accept: 'application/vnd.github.raw' } })
      .then(function (src) {
        if (src == null) return null;
        return new Function(src + '\n;return { SHOPS: SHOPS, COLOURS: COLOURS, PRODUCTS: PRODUCTS, SETTINGS: typeof SETTINGS !== "undefined" ? SETTINGS : {} };')();
      }).catch(function (e) {
        if (e.status === 401 || e.status === 403 || e.status === 404) throw e;
        console.warn('Reading data.js from GitHub failed, trying another way:', e.message);
        // second way: find the file in the latest commit and read it as a blob
        return gh('/git/ref/heads/' + cfg.branch).then(function (ref) { return gh('/git/commits/' + ref.object.sha); })
          .then(function (c) { return gh('/git/trees/' + c.tree.sha + '?recursive=1'); })
          .then(function (t) {
            var f = t.tree.find(function (x) { return x.path === 'js/data.js'; }); if (!f) return null;
            return gh('/git/blobs/' + f.sha).then(function (b) {
              var bin = atob(b.content.replace(/\s/g, '')), u8 = new Uint8Array(bin.length);
              for (var i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
              return new Function(new TextDecoder().decode(u8) + '\n;return { SHOPS: SHOPS, COLOURS: COLOURS, PRODUCTS: PRODUCTS, SETTINGS: typeof SETTINGS !== "undefined" ? SETTINGS : {} };')();
            });
          }).catch(function (e2) {
            console.warn('Second way failed too, using the live site copy:', e2.message);
            return fetchSiteCopy();
          });
      });
  }
  function fetchSiteCopy() {
        return fetch('js/data.js', { cache: 'no-store' }).then(function (r) { return r.text(); }).then(function (src) {
          return new Function(src + '\n;return { SHOPS: SHOPS, COLOURS: COLOURS, PRODUCTS: PRODUCTS, SETTINGS: typeof SETTINGS !== "undefined" ? SETTINGS : {} };')();
        });
  }
  function writeDataJS(d) {
    var line = function (o) { return '  ' + JSON.stringify(o); };
    return '// =========================================================\n' +
      '// PHILLIZ — ALL PRODUCTS AND SHOPS.\n' +
      '// This file is written by the admin page (admin.html). Edit there, not here.\n' +
      '// Updated ' + new Date().toISOString().slice(0, 16).replace('T', ' ') + ' UTC\n' +
      '// =========================================================\n\n' +
      'var SHOPS = [\n' + d.SHOPS.map(line).join(',\n') + '\n];\n\n' +
      'var COLOURS = ' + JSON.stringify(d.COLOURS, null, 2) + ';\n\n' +
      'var PRODUCTS = [\n' + d.PRODUCTS.map(line).join(',\n') + '\n];\n\n' +
      '// WhatsApp message and other site settings (Shops & WhatsApp in the admin)\n' +
      'var SETTINGS = ' + JSON.stringify(d.SETTINGS || (data && data.SETTINGS) || {}, null, 2) + ';\n';
  }

  // ---------------------------------------------------------
  // Screens
  // ---------------------------------------------------------
  function start(done) {
    var v = document.getElementById('adm-version');
    if (!v) { v = document.createElement('small'); v.id = 'adm-version'; document.querySelector('.adm-head .logo').after(v); }
    v.textContent = VERSION;
    $('disconnect').hidden = !cfg.token;
    ['connect', 'setup', 'list', 'editor', 'shops'].forEach(function (s) { show(s, false); });
    if (!cfg.token) {
      show('connect', true);
      $('c-owner').value = cfg.owner || ''; $('c-repo').value = cfg.repo || ''; $('c-branch').value = cfg.branch || 'main';
      return;
    }
    msg('Loading from GitHub…');
    readData().then(function (d) {
      msg(done || '', 'ok');
      if (!d) { show('setup', true); return; }
      data = d; renderList(); show('list', true);
    }).catch(function (e) { msg(errText(e), 'err'); show('connect', true); });
  }

  $('c-save').onclick = function () {
    cfg.owner = $('c-owner').value.trim(); cfg.repo = $('c-repo').value.trim();
    cfg.branch = $('c-branch').value.trim() || 'main'; cfg.token = $('c-token').value.trim();
    if (!cfg.owner || !cfg.repo || !cfg.token) { msg('Fill in all four boxes.', 'err'); return; }
    save(); $('c-token').value = ''; start();
  };
  $('disconnect').onclick = function () { delete cfg.token; save(); start(); };

  // ---------- first-time upload of the whole site ----------
  $('setup-go').onclick = function () {
    var btn = this; btn.disabled = true;
    fetch('admin/site-files.json', { cache: 'no-store' }).then(function (r) {
      if (!r.ok) throw new Error('Could not find the list of website files.'); return r.json();
    }).then(function (paths) {
      var files = [], i = 0;
      function grab() {
        if (i >= paths.length) return Promise.resolve();
        var p = paths[i++]; $('setup-status').textContent = 'Reading ' + i + ' / ' + paths.length + '…';
        return fetch(p, { cache: 'no-store' }).then(function (r) {
          if (!r.ok) throw new Error('Could not read ' + p); return r.blob();
        }).then(function (b) { files.push({ path: p, blob: b }); return grab(); });
      }
      return grab().then(function () {
        return commit('Upload PHILLIZ website', files, [], function (n, t) { $('setup-status').textContent = 'Uploading ' + n + ' / ' + t + '…'; });
      });
    }).then(function () {
      $('setup-status').textContent = ''; start('Website copied into GitHub. Now link Netlify to the repository (see the setup guide).');
    }).catch(function (e) { btn.disabled = false; $('setup-status').textContent = ''; msg(errText(e), 'err'); });
  };

  // ---------- list ----------
  function firstPhoto(p) {
    var ph = p.photos && p.photos[p.colours[0]];
    return ph && (ph.angle || ph.front) ? '<img src="' + esc(ph.angle || ph.front) + '" alt="">' : '<span class="adm-status">no picture</span>';
  }
  function renderList() {
    var items = data.PRODUCTS;
    $('list-count').textContent = items.length + ' items · ' + items.filter(function (p) { return p.type === 'sunglasses'; }).length + ' sunglasses';
    $('rows').innerHTML = items.map(function (p, i) {
      var sample = /^PZ\d/.test(p.id);
      return '<tr><td><div class="adm-thumb">' + firstPhoto(p) + '</div></td>' +
        '<td><b>' + esc(p.id) + '</b>' + (sample ? ' <span class="adm-tag sample">SAMPLE</span>' : '') + (p.isNew ? ' <span class="adm-tag">NEW</span>' : '') + (p.isPopular ? ' <span class="adm-tag">POPULAR</span>' : '') + '</td>' +
        '<td>' + esc(p.name) + '</td><td class="hide-sm">' + (p.type === 'sunglasses' ? 'Sunglasses' : 'Frame') + '</td>' +
        '<td class="hide-sm">' + esc(p.colours.join(', ')) + '</td><td class="hide-sm">' + p.shops.length + '</td>' +
        '<td style="white-space:nowrap"><button class="adm-link" data-edit="' + i + '" type="button">Edit</button>' +
        '<button class="adm-link danger" data-del="' + i + '" type="button">Delete</button></td></tr>';
    }).join('');
    $('rows').querySelectorAll('[data-edit]').forEach(function (b) { b.onclick = function () { openEditor(data.PRODUCTS[+b.dataset.edit]); }; });
    $('rows').querySelectorAll('[data-del]').forEach(function (b) { b.onclick = function () { removeProduct(data.PRODUCTS[+b.dataset.del]); }; });
  }

  function removeProduct(p) {
    if (!confirm('Delete ' + p.id + ' (' + p.name + ') from the website?\nIts pictures and 3D models are deleted too.')) return;
    msg('Deleting ' + p.id + '…');
    var next = Object.assign({}, data, { PRODUCTS: data.PRODUCTS.filter(function (x) { return x !== p; }) });
    listFiles('images/products/' + p.id + '/').then(function (paths) {
      return commit('Remove ' + p.id, [{ path: 'js/data.js', blob: new Blob([writeDataJS(next)]) }], paths);
    }).then(function () {
      data = next; renderList(); msg(p.id + ' deleted. The website updates in about a minute.', 'ok');
    }).catch(function (e) { msg(errText(e), 'err'); });
  }

  // ---------- editor ----------
  $('add').onclick = function () { openEditor(null); };

  // ---------------------------------------------------------
  // Shops & WhatsApp
  // ---------------------------------------------------------
  var WA_DEFAULT = 'Hi! I saw {frame} ({code}) in {colour} on the PHILLIZ website. My size is {mysize}. Is it available at {shop}?';
  var AREAS = ['north', 'east', 'central', 'west'];
  var shopDraft = [];
  // Singapore numbers: 8 digits → add 65. Keeps only digits.
  function waNumber(v) { var d = String(v || '').replace(/\D/g, ''); return d.length === 8 ? '65' + d : d; }
  function fillWA(tpl, vars) {   // same rules as the website (js/main.js)
    var parts = String(tpl || '').split(/(?<=[.!?])\s+/);
    var kept = parts.filter(function (sen) { return !/\{(\w+)\}/.test(sen) || sen.match(/\{(\w+)\}/g).every(function (t) { return vars[t.slice(1, -1)]; }); });
    return kept.join(' ').replace(/\{(\w+)\}/g, function (m, k) { return vars[k] != null ? vars[k] : m; }).trim();
  }
  function shopRowHTML(sh, i) {
    var f = function (key, label, ph) { return '<label class="adm-field">' + label + '<input data-i="' + i + '" data-k="' + key + '" value="' + esc(sh[key]) + '" placeholder="' + (ph || '') + '"></label>'; };
    return '<div class="shop-row">' +
      '<div class="adm-row"><b>' + esc(sh.name || 'New shop') + ' <span class="shop-id">' + esc(sh.id) + '</span></b>' +
      '<button type="button" class="link-btn" data-del="' + i + '">Remove shop</button></div>' +
      '<div class="adm-grid">' + f('name', 'Shop name') +
        '<label class="adm-field">Area<select data-i="' + i + '" data-k="area">' + AREAS.map(function (a) { return '<option' + (sh.area === a ? ' selected' : '') + '>' + a + '</option>'; }).join('') + '</select></label>' +
        f('address', 'Address') + f('hours', 'Opening hours', 'e.g. Mon–Sat 11am–9pm') + f('phone', 'Phone', 'e.g. 6123 4567') +
        '<label class="adm-field">WhatsApp number<input data-i="' + i + '" data-k="whatsapp" value="' + esc(sh.whatsapp) + '" placeholder="e.g. 9123 4567">' +
          '<small><a class="wa-test" data-test="' + i + '" href="#" target="_blank" rel="noopener">Test: open WhatsApp to this number</a></small></label>' +
        f('maps', 'Google Maps link', 'https://maps.app.goo.gl/…') +
      '</div>' + shopFramesHTML(sh, i) + '</div>';
  }
  // which frames this shop carries — the same ticks as "Shops" when editing a frame
  function shopFramesHTML(sh, i) {
    var group = function (type, title) {
      var list = data.PRODUCTS.filter(function (p) { return p.type === type; }); if (!list.length) return '';
      return '<div class="sf-group"><span>' + title + '</span>' + list.map(function (p) {
        return '<label><input type="checkbox" data-fi="' + i + '" value="' + esc(p.id) + '"' + (sh._frames.indexOf(p.id) > -1 ? ' checked' : '') + '> <b>' + esc(p.id) + '</b> ' + esc(p.name) + '</label>';
      }).join('') + '</div>';
    };
    return '<div class="shop-frames"><div class="adm-row"><b>Frames at this shop <span class="shop-id">(' + sh._frames.length + ' ticked)</span></b>' +
      '<span><button type="button" class="link-btn sf-btn" data-all="' + i + '">Tick all</button> · <button type="button" class="link-btn sf-btn" data-none="' + i + '">Clear</button></span></div>' +
      group('frame', 'Frames') + group('sunglasses', 'Sunglasses') + '</div>';
  }
  function renderShopsEditor() {
    $('shop-rows').innerHTML = shopDraft.map(shopRowHTML).join('');
    updateWAPreview();
  }
  function updateWAPreview() {
    var p = data.PRODUCTS.find(function (x) { return x.id === 'KN9562'; }) || data.PRODUCTS[0] || {}, sh = shopDraft[0] || { name: 'the shop' };
    $('wa-preview').textContent = fillWA($('wa-msg').value, { frame: p.name, code: p.id, colour: (p.colours || [])[0], size: p.size, mysize: '52–56 □ 19–21 – 145', shop: sh.name, link: location.origin + location.pathname.replace(/admin\.html$/, '') + 'product.html?id=' + p.id }) || '(empty)';
  }
  $('open-shops').onclick = function () {
    shopDraft = JSON.parse(JSON.stringify(data.SHOPS || []));
    shopDraft.forEach(function (sh) { sh._frames = data.PRODUCTS.filter(function (p) { return (p.shops || []).indexOf(sh.id) > -1; }).map(function (p) { return p.id; }); });
    $('wa-msg').value = (data.SETTINGS && data.SETTINGS.waMessage) || WA_DEFAULT;
    $('show-sun').checked = !!(data.SETTINGS && data.SETTINGS.showSunglasses);
    show('list', false); show('shops', true); renderShopsEditor(); msg('');
  };
  $('shops-back').onclick = function () { show('shops', false); show('list', true); msg(''); };
  $('wa-msg').oninput = updateWAPreview;
  $('shop-rows').addEventListener('input', function (e) {
    var t = e.target, i = t.dataset.i; if (i == null) return;
    shopDraft[+i][t.dataset.k] = t.value; if (t.dataset.k === 'name' && +i === 0) updateWAPreview();
  });
  $('shop-rows').addEventListener('change', function (e) {
    var t = e.target;
    if (t.tagName === 'SELECT') shopDraft[+t.dataset.i][t.dataset.k] = t.value;
    if (t.dataset.fi != null) {
      var fr = shopDraft[+t.dataset.fi]._frames, at = fr.indexOf(t.value);
      if (t.checked && at < 0) fr.push(t.value); if (!t.checked && at > -1) fr.splice(at, 1);
      var c = t.closest('.shop-frames').querySelector('.shop-id'); if (c) c.textContent = '(' + fr.length + ' ticked)';
    }
  });
  $('shop-rows').addEventListener('click', function (e) {
    var t = e.target;
    if (t.dataset.test != null) {
      var n = waNumber(shopDraft[+t.dataset.test].whatsapp);
      if (n.length < 10) { e.preventDefault(); msg('Type the WhatsApp number first (8 digits, or with 65 in front).', 'err'); return; }
      t.href = 'https://wa.me/' + n;
    }
    if (t.dataset.del != null) { shopDraft.splice(+t.dataset.del, 1); renderShopsEditor(); }
    if (t.dataset.all != null) { shopDraft[+t.dataset.all]._frames = data.PRODUCTS.map(function (p) { return p.id; }); renderShopsEditor(); }
    if (t.dataset.none != null) { shopDraft[+t.dataset.none]._frames = []; renderShopsEditor(); }
  });
  $('shop-add').onclick = function () {
    var max = shopDraft.concat(data.SHOPS || []).reduce(function (m, sh) { var n = +String(sh.id).replace(/\D/g, ''); return n > m ? n : m; }, 0);
    shopDraft.push({ id: 'shop' + (max + 1), name: '', area: 'central', address: '', hours: '', phone: '', whatsapp: '', maps: '', _frames: [] });
    renderShopsEditor();
    var rows = document.querySelectorAll('.shop-row'); rows[rows.length - 1].scrollIntoView({ block: 'center' });
  };
  $('shops-save').onclick = function () {
    var bad = shopDraft.filter(function (sh) { return !String(sh.name).trim(); });
    if (bad.length) { msg('Every shop needs a name.', 'err'); return; }
    var shops = shopDraft.map(function (sh) { var o = Object.assign({}, sh); delete o._frames; if (o.whatsapp && !/X/.test(o.whatsapp)) o.whatsapp = waNumber(o.whatsapp); return o; });
    // each frame's "Shops" = the shops that ticked it (removed shops drop off by themselves)
    var products = data.PRODUCTS.map(function (p) {
      return Object.assign({}, p, { shops: shopDraft.filter(function (sh) { return sh._frames.indexOf(p.id) > -1; }).map(function (sh) { return sh.id; }) });
    });
    var next = { SHOPS: shops, COLOURS: data.COLOURS, PRODUCTS: products, SETTINGS: Object.assign({}, data.SETTINGS, { waMessage: $('wa-msg').value.trim() || WA_DEFAULT, showSunglasses: $('show-sun').checked }) };
    var btn = $('shops-save'); btn.disabled = true; msg('Saving…');
    commit('Update shops and WhatsApp message', [{ path: 'js/data.js', blob: new Blob([writeDataJS(next)], { type: 'text/javascript' }) }], [], function () {})
      .then(function () { data = next; btn.disabled = false; renderShopsEditor(); msg('Shops and message saved. The website updates in about a minute.', 'ok'); })
      .catch(function (e) { btn.disabled = false; msg(errText(e), 'err'); });
  };

  // ---------------------------------------------------------
  // Colours: the colour names a frame can use, and the dot shown on the website.
  // Add, delete (only when no frame uses it) and change the dot, then Save colours.
  // ---------------------------------------------------------
  var colourDraft = null;
  function renderColoursEditor() {
    var used = {};
    (data.PRODUCTS || []).forEach(function (p) { (p.colours || []).forEach(function (c) { (used[c] = used[c] || []).push(p.id); }); });
    var names = Object.keys(colourDraft);
    $('colours-rows').innerHTML = '<table class="adm-list"><thead><tr><th>Dot</th><th>Colour</th><th>Used by</th><th></th></tr></thead><tbody>' +
      names.map(function (c) {
        var u = used[c] || [];
        return '<tr><td><input type="color" data-hex="' + esc(c) + '" value="' + esc(colourDraft[c] || '#999999') + '" aria-label="Dot colour for ' + esc(c) + '" style="padding:2px;height:36px;width:52px"></td>' +
          '<td><b>' + esc(c) + '</b></td>' +
          '<td>' + (u.length ? u.length + (u.length > 1 ? ' frames: ' : ' frame: ') + esc(u.join(', ')) : '<span style="opacity:.6">not used</span>') + '</td>' +
          '<td>' + (u.length ? '<span style="opacity:.6" title="Take this colour off those frames first">in use</span>'
            : '<button type="button" data-del="' + esc(c) + '" style="border:0;background:none;padding:0;color:#D7261E;text-decoration:underline;font:inherit;cursor:pointer">Delete</button>') + '</td></tr>';
      }).join('') + '</tbody></table>' +
      '<p class="adm-status" style="margin-top:10px">' + names.length + ' colours' + (JSON.stringify(colourDraft) !== JSON.stringify(data.COLOURS || {}) ? ' \u00b7 <b>not saved yet</b>' : '') + '</p>';
    [].forEach.call($('colours-rows').querySelectorAll('[data-del]'), function (b) {
      b.onclick = function () { delete colourDraft[b.getAttribute('data-del')]; renderColoursEditor(); };
    });
    [].forEach.call($('colours-rows').querySelectorAll('[data-hex]'), function (inp) {
      inp.onchange = function () { colourDraft[inp.getAttribute('data-hex')] = inp.value; renderColoursEditor(); };
    });
  }
  (function setupColours() {
    var list = $('list'), shopsBtn = $('open-shops');
    if (!list || !shopsBtn || $('colours')) return;
    var btn = document.createElement('button');
    btn.className = 'btn btn-white'; btn.id = 'open-colours'; btn.type = 'button'; btn.textContent = 'Colours';
    shopsBtn.parentNode.insertBefore(btn, shopsBtn);
    var sec = document.createElement('section');
    sec.className = 'adm-card'; sec.id = 'colours'; sec.hidden = true;
    sec.innerHTML =
      '<div class="adm-row" style="justify-content: space-between; margin-bottom: 8px"><h2>Colours</h2>' +
      '<button class="btn btn-white" id="colours-back" type="button">&larr; Back to frames</button></div>' +
      '<p>The colour names you can pick for a frame, and the dot shown on the website. A colour that a frame uses can\u2019t be deleted: take it off those frames first (Edit \u2192 Remove colour).</p>' +
      '<div id="colours-rows"></div>' +
      '<div class="adm-row" style="gap:8px; align-items:flex-end; margin-top:16px; flex-wrap:wrap">' +
      '<label class="adm-field">New colour name<input id="colour-new-name" placeholder="e.g. Leopard"></label>' +
      '<label class="adm-field">Dot colour<input id="colour-new-hex" type="color" value="#8a6a4a" style="padding:2px;height:44px;width:70px"></label>' +
      '<button class="btn btn-white" id="colour-add" type="button">+ Add colour</button></div>' +
      '<div class="adm-row" style="gap:8px; margin-top:20px"><button class="btn btn-red" id="colours-save" type="button">Save colours</button></div>';
    list.parentNode.insertBefore(sec, list.nextSibling);

    btn.onclick = function () {
      colourDraft = JSON.parse(JSON.stringify(data.COLOURS || {}));
      show('list', false); show('colours', true); renderColoursEditor(); window.scrollTo(0, 0);
    };
    $('colours-back').onclick = function () { show('colours', false); show('list', true); window.scrollTo(0, 0); };
    $('colour-add').onclick = function () {
      var name = $('colour-new-name').value.trim();
      if (!name) { msg('Type a colour name first.', 'err'); return; }
      var clash = Object.keys(colourDraft).filter(function (c) { return c.toLowerCase() === name.toLowerCase(); })[0];
      if (clash) { msg('\u201c' + clash + '\u201d is already in the list.', 'err'); return; }
      colourDraft[name] = $('colour-new-hex').value;
      $('colour-new-name').value = '';
      renderColoursEditor();
    };
    $('colour-new-name').onkeydown = function (e) { if (e.key === 'Enter') $('colour-add').click(); };
    $('colours-save').onclick = function () {
      var next = { SHOPS: data.SHOPS, COLOURS: colourDraft, PRODUCTS: data.PRODUCTS, SETTINGS: data.SETTINGS };
      var b = $('colours-save'); b.disabled = true; msg('Saving\u2026');
      commit('Update colours', [{ path: 'js/data.js', blob: new Blob([writeDataJS(next)], { type: 'text/javascript' }) }], [], function () {})
        .then(function () { data = next; colourDraft = JSON.parse(JSON.stringify(data.COLOURS)); b.disabled = false; renderColoursEditor(); msg('Colours saved. The website updates in about a minute.', 'ok'); })
        .catch(function (e) { b.disabled = false; msg(errText(e), 'err'); });
    };
    // when another admin screen opens, close this one
    new MutationObserver(function () {
      var others = ['connect', 'setup', 'list', 'editor', 'shops', 'popular'].some(function (id) { var el = $(id); return el && !el.hidden; });
      if (others && !sec.hidden) sec.hidden = true;
    }).observe(document.body, { subtree: true, attributes: true, attributeFilter: ['hidden'] });
  })();

  // Make the 45° picture for every frame colour from the 3D models already on GitHub, then publish once
  $('redo-angles').onclick = function () {
    var jobs = [];
    data.PRODUCTS.forEach(function (p) {
      if (p.type !== 'frame' || !p.photos) return;
      p.colours.forEach(function (c) { var ph = p.photos[c]; if (ph && ph.model3d) jobs.push({ p: p, c: c, ph: ph }); });
    });
    if (!jobs.length) { msg('No frames with 3D models found.', 'err'); return; }
    if (!confirm('Make 45° pictures for ' + jobs.length + ' frame colours? Keep this tab open until it finishes (about ' + Math.ceil(jobs.length / 10) + ' min).')) return;
    var btn = this; btn.disabled = true; msg('');
    var raw = 'https://raw.githubusercontent.com/' + cfg.owner + '/' + cfg.repo + '/' + cfg.branch + '/';
    var next = JSON.parse(JSON.stringify(data)), files = [], failed = [], n = 0;
    $('studio').hidden = false;
    var chain = jobs.reduce(function (pr, j) {
      return pr.then(function () {
        n++; $('studio-msg').textContent = 'Making 45° pictures… ' + n + ' / ' + jobs.length + ' (' + j.p.id + ' ' + j.c + '). Keep this tab open.';
        return fetch(raw + j.ph.model3d + '?t=' + Date.now(), { cache: 'no-store' }).then(function (r) {
          if (!r.ok) throw new Error('missing'); return r.blob();
        }).then(function (b) {
          var url = URL.createObjectURL(b);
          return loadInStudio(url).then(shootAngle).then(function (pic) {
            URL.revokeObjectURL(url);
            var path = j.ph.model3d.replace(/\.glb$/, '') + '-angle.png';
            files.push({ path: path, blob: pic });
            var np = next.PRODUCTS.filter(function (x) { return x.id === j.p.id; })[0];
            np.photos[j.c].angle = path;
          });
        }).catch(function () { failed.push(j.p.id + ' ' + j.c); });
      });
    }, Promise.resolve());
    chain.then(function () {
      $('studio').hidden = true; if (mv) { mv.remove(); mv = null; }
      if (!files.length) throw new Error('No pictures could be made.');
      files.push({ path: 'js/data.js', blob: new Blob([writeDataJS(next)], { type: 'text/javascript' }) });
      return commit('Add 45° pictures', files, [], function (a, t) { msg('Uploading ' + a + ' / ' + t + '…'); });
    }).then(function () {
      data = next; renderList(); btn.disabled = false;
      msg('45° pictures added for ' + (files.length - 1) + ' colours.' + (failed.length ? ' Could not do: ' + failed.join(', ') + '.' : '') + ' The website updates in about a minute.', failed.length ? 'info' : 'ok');
    }).catch(function (e) { $('studio').hidden = true; btn.disabled = false; msg(errText(e), 'err'); });
  };
  $('cancel').onclick = function () { show('editor', false); show('list', true); msg(''); };
  $('f-type').onchange = function () { var sun = this.value === 'sunglasses'; $('f-rim-box').hidden = sun; $('f-pol-box').hidden = !sun; };
  $('add-colour').onclick = function () { colourRows.push(newRow()); renderColours(); };

  function newRow() { return { name: '', hex: '#1A1A1A', isNewColour: false, files: null, photos: null, cut: null, srcBytes: null, status: '' }; }

  function openEditor(p) {
    editing = p; msg('');
    $('ed-title').textContent = p ? 'Edit ' + p.id : 'Add a frame';
    var s = p ? sizeOf(p) : {};
    $('f-id').value = p ? p.id : ''; $('f-id').disabled = false;   // the code can be changed too; files move with it
    $('f-name').value = p ? p.name : '';
    $('f-type').value = p ? p.type : 'frame'; $('f-type').onchange();
    $('f-gender').value = p ? p.gender : 'unisex';
    $('f-shape').value = p ? p.shape : 'round';
    $('f-rim').value = (p && p.rim) || 'full';
    $('f-polarised').value = p && p.polarised === false ? 'false' : 'true';
    $('f-material').value = p ? p.material : 'acetate';
    $('f-lens').value = s.lens || ''; $('f-bridge').value = s.bridge || ''; $('f-temple').value = s.temple || '';
    $('f-fits').value = p && p.fits && p.fits.indexOf('[') === -1 ? p.fits : '';
    $('f-price').value = p && p.price && p.price.indexOf('[') === -1 ? p.price : '';
    $('f-new').checked = p ? !!p.isNew : true;
    $('f-popular').checked = p ? !!p.isPopular : false;
    $('f-shops').innerHTML = data.SHOPS.map(function (sh) {
      return '<label><input type="checkbox" value="' + esc(sh.id) + '"' + (p && p.shops.indexOf(sh.id) !== -1 ? ' checked' : '') + '> ' + esc(sh.name) + '</label>';
    }).join('');
    colourRows = p ? p.colours.map(function (c) {
      return { name: c, hex: data.COLOURS[c] || '#1A1A1A', isNewColour: false, files: null, photos: (p.photos && p.photos[c]) || null, cut: null, srcBytes: null, status: '' };
    }) : [newRow()];
    renderColours();
    show('list', false); show('editor', true); window.scrollTo(0, 0);
  }

  function sizeOf(p) {
    if (p.fit) return p.fit;
    var m = /(\d+)\D+(\d+)\D+(\d+)/.exec(p.size || ''); return m ? { lens: +m[1], bridge: +m[2], temple: +m[3] } : {};
  }
  function sizeNow() {
    var s = { lens: +$('f-lens').value, bridge: +$('f-bridge').value, temple: +$('f-temple').value };
    return s.lens && s.bridge && s.temple ? s : null;
  }
  function fitsText(s) {
    var w = 2 * s.lens + s.bridge + 14;
    return w < 130 ? 'Small face' : w < 138 ? 'Small–medium face' : w < 145 ? 'Medium face' : w < 151 ? 'Medium–large face' : 'Large face';
  }

  function colourOptions(sel) {
    return Object.keys(data.COLOURS).map(function (c) { return '<option' + (c === sel ? ' selected' : '') + '>' + esc(c) + '</option>'; }).join('') +
      '<option value="__new"' + (sel === '__new' ? ' selected' : '') + '>+ New colour…</option>';
  }
  function renderColours() {
    $('f-colours').innerHTML = colourRows.map(function (r, i) {
      var pics = r.files ? { angle: r.files.angle ? URL.createObjectURL(r.files.angle) : '', front: URL.createObjectURL(r.files.front), side: URL.createObjectURL(r.files.side), fit: URL.createObjectURL(r.files.fit) } : r.photos;
      var picHTML = pics && pics.front ? '<div class="adm-pics">' + ['angle', 'front', 'side', 'fit'].filter(function (k) { return k !== 'angle' || pics.angle; }).map(function (k) {
        return '<div class="adm-pic"><span>' + (k === 'fit' ? 'TRY-ON' : k === 'angle' ? '45°' : k.toUpperCase()) + '</span>' + (pics[k] ? '<img src="' + esc(pics[k]) + '" alt="">' : '') + '</div>';
      }).join('') + '</div>' : '';
      return '<div class="adm-colour" data-i="' + i + '">' +
        '<div class="adm-colour-head">' +
          '<label class="adm-field">Colour<select data-k="name">' + (r.name ? '' : '<option value="" selected>Choose…</option>') + colourOptions(r.isNewColour ? '__new' : r.name) + '</select></label>' +
          (r.isNewColour ? '<label class="adm-field">New colour name<input data-k="newname" value="' + esc(r.name) + '" placeholder="e.g. Brown"></label>' +
            '<label class="adm-field">Dot colour<input data-k="hex" type="color" value="' + esc(r.hex) + '" style="padding:2px;height:44px;width:70px"></label>' : '') +
          '<label class="adm-field">3D model (.glb)' + (r.photos ? ' — leave empty to keep' : '') + '<input data-k="glb" type="file" accept=".glb,model/gltf-binary"></label>' +
          '<button class="adm-link danger" data-k="remove" type="button">Remove colour</button>' +
        '</div>' +
        (r.status ? '<p class="adm-status">' + esc(r.status) + '</p>' : '') +
        picHTML +
        (r.files && r.files.hasArms ? '<div class="adm-cut">Try-on picture still shows bits of the arms? Move right. Parts of the front missing? Move left.' +
          '<input data-k="cut" type="range" min="0" max="100" value="' + Math.round(r.cutPos * 100) + '"><button class="adm-link" data-k="recut" type="button">Redo try-on picture</button></div>' : '') +
      '</div>';
    }).join('');
    $('f-colours').querySelectorAll('.adm-colour').forEach(function (box) {
      var r = colourRows[+box.dataset.i];
      var q = function (k) { return box.querySelector('[data-k="' + k + '"]'); };
      q('name').onchange = function () {
        if (this.value === '__new') { r.isNewColour = true; r.name = ''; }
        else { r.isNewColour = false; r.name = this.value; r.hex = data.COLOURS[this.value]; }
        renderColours();
      };
      if (q('newname')) q('newname').oninput = function () { r.name = this.value.trim(); };
      if (q('hex')) q('hex').oninput = function () { r.hex = this.value; };
      q('glb').onchange = function () { if (this.files[0]) processRow(r, this.files[0]); };
      q('remove').onclick = function () { colourRows.splice(colourRows.indexOf(r), 1); renderColours(); };
      if (q('cut')) q('cut').oninput = function () { r.cutPos = this.value / 100; };
      if (q('recut')) q('recut').onclick = function () { processRow(r, null, true); };
    });
  }

  // ---------------------------------------------------------
  // 3D model → web model + pictures
  // ---------------------------------------------------------
  var io = new GLTF.WebIO().registerExtensions(GLTF.ALL_EXTENSIONS);

  // every vertex actually used by a triangle, in world space
  function usedPoints(doc) {
    var out = [];
    doc.getRoot().listNodes().forEach(function (node) {
      var mesh = node.getMesh(); if (!mesh) return;
      var m = node.getWorldMatrix();
      mesh.listPrimitives().forEach(function (prim) {
        var pos = prim.getAttribute('POSITION'), idx = prim.getIndices(); if (!pos) return;
        var seen = new Uint8Array(pos.getCount()), v = [0, 0, 0];
        var n = idx ? idx.getCount() : pos.getCount();
        for (var i = 0; i < n; i++) {
          var k = idx ? idx.getScalar(i) : i; if (seen[k]) continue; seen[k] = 1;
          pos.getElement(k, v);
          out.push([m[0] * v[0] + m[4] * v[1] + m[8] * v[2] + m[12], m[1] * v[0] + m[5] * v[1] + m[9] * v[2] + m[13], m[2] * v[0] + m[6] * v[1] + m[10] * v[2] + m[14]]);
        }
      });
    });
    return out;
  }

  // Look at the shape: is there a long tail of arms behind the front, and where does the front end?
  function analyse(pts) {
    var min = [1e9, 1e9, 1e9], max = [-1e9, -1e9, -1e9];
    pts.forEach(function (p) { for (var a = 0; a < 3; a++) { if (p[a] < min[a]) min[a] = p[a]; if (p[a] > max[a]) max[a] = p[a]; } });
    var width = max[0] - min[0], depth = max[2] - min[2];
    var hasArms = depth > width * 0.5;
    var res = { min: min, max: max, width: width, hasArms: hasArms, flip: false, cutLow: min[2], cutHigh: max[2], cut: min[2] };
    if (!hasArms) { res.frontWidth = width; return res; }
    var bins = 100, h = new Array(bins).fill(0), step = depth / bins;
    pts.forEach(function (p) { h[Math.min(bins - 1, Math.floor((p[2] - min[2]) / step))]++; });
    // the front is the dense end; Meshy puts it at +z but check
    var top = h.slice(80).reduce(function (a, b) { return a + b; }, 0), bot = h.slice(0, 20).reduce(function (a, b) { return a + b; }, 0);
    if (bot > top) { h.reverse(); res.flip = true; }
    var arm = h.slice(15, 60).slice().sort(function (a, b) { return a - b; })[22] || 1;   // typical arm density (median)
    var i = bins - 1; while (i > 0 && h[i] < arm * 2.5) i--;                         // skip empty top
    while (i > 1 && !(h[i] < arm * 2.5 && h[i - 1] < arm * 2.5)) i--;               // walk down to where only arms remain
    var cutZ = min[2] + (i + 1) * step;                                                 // in flipped space when flip
    res.cutLow = min[2] + (bins * 0.55) * step; res.cutHigh = min[2] + (bins * 0.95) * step;
    res.cut = cutZ;
    res.pos = (cutZ - res.cutLow) / (res.cutHigh - res.cutLow);
    return res;
  }

  function resizeTextures(doc) {
    var jobs = doc.getRoot().listTextures().map(function (tex) {
      var img = tex.getImage(), mime = tex.getMimeType() || 'image/png'; if (!img) return null;
      return createImageBitmap(new Blob([img], { type: mime })).then(function (bmp) {
        var k = Math.min(1, 1024 / Math.max(bmp.width, bmp.height)); if (k >= 1) return;
        var c = document.createElement('canvas'); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
        c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
        var outMime = mime === 'image/jpeg' ? 'image/jpeg' : 'image/png';
        return new Promise(function (res) { c.toBlob(res, outMime, 0.88); }).then(function (b) { return b.arrayBuffer(); })
          .then(function (ab) { tex.setImage(new Uint8Array(ab)).setMimeType(outMime); });
      }).catch(function () {});   // a texture we cannot read stays as it is
    }).filter(Boolean);
    return Promise.all(jobs);
  }

  // build one GLB: sized to the real frame width; optionally with the arms cut off (for the try-on picture)
  function buildGLB(bytes, info, realWidthM, cutArms) {
    return io.readBinary(new Uint8Array(bytes)).then(function (doc) {
      var root = doc.getRoot(), scene = root.getDefaultScene() || root.listScenes()[0];
      if (cutArms && info.hasArms) {
        root.listNodes().forEach(function (node) {
          var mesh = node.getMesh(); if (!mesh) return;
          var m = node.getWorldMatrix();
          mesh.listPrimitives().forEach(function (prim) {
            var pos = prim.getAttribute('POSITION'), idx = prim.getIndices(); if (!pos || !idx) return;
            var keep = [], v = [0, 0, 0], arr = idx.getArray(), cutZ = info.cutNow;
            // z measured with the front facing +z (mirrored when the model faced the other way)
            var zf = function (k) { pos.getElement(k, v); var z = m[2] * v[0] + m[6] * v[1] + m[10] * v[2] + m[14]; return info.flip ? info.min[2] + info.max[2] - z : z; };
            for (var t = 0; t < arr.length; t += 3) {
              if (zf(arr[t]) >= cutZ && zf(arr[t + 1]) >= cutZ && zf(arr[t + 2]) >= cutZ) keep.push(arr[t], arr[t + 1], arr[t + 2]);
            }
            idx.setArray(new Uint32Array(keep));
          });
        });
      }
      // wrap everything in one node: scale to real size, turn round if the front faced backwards
      var k = realWidthM / info.frontWidth;
      var wrap = doc.createNode('philliz-frame').setScale([k, k, k]);
      if (info.flip) wrap.setRotation([0, 1, 0, 0]);
      scene.listChildren().forEach(function (n) { scene.removeChild(n); wrap.addChild(n); });
      scene.addChild(wrap);
      return resizeTextures(doc).then(function () {
        return doc.transform(GLTF.dedup(), GLTF.prune(), GLTF.quantize({ quantizePosition: 16, quantizeNormal: 10, quantizeTexcoord: 14 }));
      }).then(function () { return io.writeBinary(doc); });
    }).then(function (u8) { return new Blob([u8], { type: 'model/gltf-binary' }); });
  }

  // ---------- picture taking ----------
  // a fresh 3D viewer for every model: re-using one keeps the old framing
  var mv = null;
  // keep full quality: the viewer otherwise lowers its resolution on slow computers, which cuts pictures off
  customElements.whenDefined('model-viewer').then(function (c) { c.minimumRenderScale = 1; });
  function frame() { return new Promise(function (r) { requestAnimationFrame(function () { requestAnimationFrame(r); }); }); }
  function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function loadInStudio(url) {
    if (mv) mv.remove();
    mv = document.createElement('model-viewer');
    ['field-of-view:18deg', 'exposure:1.05', 'shadow-intensity:0', 'environment-image:neutral', 'interaction-prompt:none'].forEach(function (a) {
      var i = a.indexOf(':'); mv.setAttribute(a.slice(0, i), a.slice(i + 1));
    });
    $('studio').appendChild(mv);
    return new Promise(function (res, rej) {
      mv.addEventListener('load', function () { res(); }, { once: true });
      mv.addEventListener('error', function () { rej(new Error('The 3D model could not be opened.')); }, { once: true });
      mv.src = url;
    }).then(frame).then(function () { return wait(300); });
  }
  function shoot(orbit, pad) {
    mv.cameraOrbit = orbit; mv.jumpCameraToGoal();
    return frame().then(function () { return wait(400); }).then(frame).then(function () {
      return mv.toBlob({ mimeType: 'image/png', idealAspect: false });
    }).then(function (b) { return cropToContent(b, pad); });
  }
  // the 45° shop picture: front turned to the left, arms going back to the right, soft shadow underneath
  function shootAngle() {
    mv.setAttribute('shadow-intensity', '0.55'); mv.setAttribute('shadow-softness', '0.9');
    return frame().then(function () { return wait(200); }).then(function () { return shoot('40deg 72deg 0.6m', 30); })
      .then(function (b) { mv.setAttribute('shadow-intensity', '0'); return b; });
  }
  function cropToContent(blob, pad) {
    return createImageBitmap(blob).then(function (bmp) {
      var c = document.createElement('canvas'); c.width = bmp.width; c.height = bmp.height;
      var g = c.getContext('2d'); g.drawImage(bmp, 0, 0);
      var d = g.getImageData(0, 0, c.width, c.height).data, x0 = c.width, y0 = c.height, x1 = -1, y1 = -1;
      for (var y = 0; y < c.height; y++) for (var x = 0; x < c.width; x++) {
        if (d[(y * c.width + x) * 4 + 3] > 8) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
      }
      if (x1 < 0) throw new Error('The picture came out empty.');
      var p = Math.round(pad * c.width / 1600);
      x0 = Math.max(0, x0 - p); y0 = Math.max(0, y0 - p); x1 = Math.min(c.width - 1, x1 + p); y1 = Math.min(c.height - 1, y1 + p);
      var o = document.createElement('canvas'); o.width = x1 - x0 + 1; o.height = y1 - y0 + 1;
      o.getContext('2d').drawImage(c, x0, y0, o.width, o.height, 0, 0, o.width, o.height);
      return new Promise(function (res) { o.toBlob(res, 'image/png'); });
    });
  }
  // where the try-on arms start: top outer corner of the front, as a fraction of the picture
  function hingeOf(blob) {
    return createImageBitmap(blob).then(function (bmp) {
      var c = document.createElement('canvas'); c.width = bmp.width; c.height = bmp.height;
      var g = c.getContext('2d'); g.drawImage(bmp, 0, 0);
      var W = c.width, H = c.height, d = g.getImageData(0, 0, W, H).data, x1 = 0;
      for (var x = 0; x < W; x++) for (var y = 0; y < H; y++) if (d[(y * W + x) * 4 + 3] > 60) { x1 = x; break; }
      var band = Math.round(W * 0.03), top = H, bot = 0;
      for (var yy = 0; yy < H; yy++) for (var xx = x1 - band; xx <= x1; xx++) if (d[(yy * W + xx) * 4 + 3] > 60) { if (yy < top) top = yy; if (yy > bot) bot = yy; }
      var hx = (x1 - W * 0.015 - W / 2) / W - 0.045, hy = (H / 2 - (top + bot) / 2) / H;
      return [Math.round(hx * 1000) / 1000, Math.round(hy * 1000) / 1000];
    });
  }

  function processRow(r, file, redoFitOnly) {
    var s = sizeNow();
    if (!s) { msg('Fill in lens width, bridge and arm length first — the model is sized from them.', 'err'); return; }
    var realW = (2 * s.lens + s.bridge + 14) / 1000;
    var bytesP = file ? file.arrayBuffer() : Promise.resolve(r.srcBytes);
    r.status = redoFitOnly ? 'Redoing the try-on picture…' : 'Reading the 3D model…'; renderColours(); msg('');
    $('studio-msg').textContent = 'Making pictures of ' + (r.name || 'the frame') + '… keep this tab open.';
    $('studio').hidden = false;
    var info, files = r.files ? Object.assign({}, r.files) : {};
    bytesP.then(function (bytes) {
      r.srcBytes = bytes;
      return io.readBinary(new Uint8Array(bytes)).then(function (doc) {
        info = analyse(usedPoints(doc));
        if (info.hasArms) {
          if (redoFitOnly && r.cutPos != null) info.cutNow = info.cutLow + r.cutPos * (info.cutHigh - info.cutLow);
          else { info.cutNow = info.cut; r.cutPos = info.pos; }
          // front width = width of what is in front of the cut
          var lo = 1e9, hi = -1e9;
          usedPoints(doc).forEach(function (p) { var z = info.flip ? info.min[2] + info.max[2] - p[2] : p[2]; if (z >= info.cut) { if (p[0] < lo) lo = p[0]; if (p[0] > hi) hi = p[0]; } });
          info.frontWidth = hi - lo;
        }
        return bytes;
      });
    }).then(function (bytes) {
      if (redoFitOnly) return null;
      r.status = 'Shrinking and sizing the model…'; renderColours();
      return buildGLB(bytes, info, realW, false).then(function (glb) {
        files.glb = glb; r.status = 'Taking front and side pictures…'; renderColours();
        var url = URL.createObjectURL(glb);
        return loadInStudio(url).then(function () { return shoot('0deg 90deg 0.5m', 8); }).then(function (b) { files.front = b; return shoot('-35deg 90deg 0.62m', 30); })
          .then(function (b) { files.side = b; return shootAngle(); }).then(function (b) { files.angle = b; URL.revokeObjectURL(url); });
      });
    }).then(function () {
      r.status = 'Taking the try-on picture…'; renderColours();
      return buildGLB(r.srcBytes, info, realW, true).then(function (fitGlb) {
        var url = URL.createObjectURL(fitGlb);
        return loadInStudio(url).then(function () { return shoot('0deg 90deg 0.5m', 8); }).then(function (b) { URL.revokeObjectURL(url); files.fit = b; return hingeOf(b); });
      });
    }).then(function (hinge) {
      files.hinge = hinge; files.hasArms = info.hasArms;
      r.files = files;
      r.status = 'Done. ' + (files.glb.size / 1048576).toFixed(1) + ' MB model. Check the pictures, then press Publish.';
      $('studio').hidden = true; if (mv) { mv.remove(); mv = null; } renderColours();
    }).catch(function (e) {
      $('studio').hidden = true; r.status = ''; renderColours(); msg(e.message || String(e), 'err');
    });
  }

  // ---------------------------------------------------------
  // Publish
  // ---------------------------------------------------------
  $('publish').onclick = function () {
    var id = $('f-id').value.trim().toUpperCase().replace(/\s+/g, '');
    var s = sizeNow();
    var problems = [];
    if (!/^[A-Z0-9][A-Z0-9-]{1,30}$/.test(id)) problems.push('a code (letters, numbers, dashes)');
    if (data.PRODUCTS.some(function (p) { return p.id === id && p !== editing; })) problems.push('a code that is not used yet (' + id + ' exists)');
    if (!$('f-name').value.trim()) problems.push('a name');
    if (!s) problems.push('the size (lens, bridge, arm)');
    if (!colourRows.length) problems.push('at least one colour');
    colourRows.forEach(function (r, i) {
      if (!r.name) problems.push('a name for colour ' + (i + 1));
      if (!r.files && !r.photos) problems.push('a 3D model for ' + (r.name || 'colour ' + (i + 1)));
      if (r.status && !r.files && r.status.indexOf('Done') !== 0) problems.push('to wait for ' + (r.name || 'the model') + ' to finish');
    });
    var names = colourRows.map(function (r) { return r.name; });
    if (names.some(function (n, i) { return n && names.indexOf(n) !== i; })) problems.push('each colour only once');
    if (problems.length) { msg('Still needed: ' + problems.join(', ') + '.', 'err'); return; }

    var p = editing ? JSON.parse(JSON.stringify(editing)) : {};
    p.id = id; p.type = $('f-type').value; p.name = $('f-name').value.trim();
    p.gender = $('f-gender').value; p.shape = $('f-shape').value; p.material = $('f-material').value.trim() || 'acetate';
    if (p.type === 'sunglasses') { p.polarised = $('f-polarised').value === 'true'; delete p.rim; } else { p.rim = $('f-rim').value; delete p.polarised; }
    p.size = s.lens + '□' + s.bridge + '-' + s.temple; p.fit = s;
    p.fits = $('f-fits').value.trim() || fitsText(s);
    p.price = $('f-price').value.trim() || '[FROM $XX]';
    p.isNew = $('f-new').checked; p.isPopular = $('f-popular').checked; p.photo = p.photo || '';
    p.shops = Array.prototype.map.call($('f-shops').querySelectorAll('input:checked'), function (c) { return c.value; });
    p.colours = names;

    var files = [], deletes = [], colours = Object.assign({}, data.COLOURS), photos = {};
    var dir = 'images/products/' + id + '/';
    colourRows.forEach(function (r) {
      if (r.isNewColour || !colours[r.name]) colours[r.name] = r.hex;
      if (r.files) {
        var base = dir + slug(r.name);
        files.push({ path: base + '.glb', blob: r.files.glb }, { path: base + '-front.png', blob: r.files.front },
          { path: base + '-side.png', blob: r.files.side }, { path: base + '-fit.png', blob: r.files.fit });
        photos[r.name] = { front: base + '-front.png', side: base + '-side.png', fit: base + '-fit.png', model3d: base + '.glb' };
        if (r.files.angle) { files.push({ path: base + '-angle.png', blob: r.files.angle }); photos[r.name].angle = base + '-angle.png'; }
        if (!p.hinge || colourRows[0] === r) p.hinge = r.files.hinge;
      } else if (r.photos) photos[r.name] = Object.assign({}, r.photos);
    });
    p.photos = photos;
    // files of colours that were removed or replaced
    // code changed: the pictures and 3D models move to the new code's folder
    var moves = [];
    if (editing && editing.id !== id) {
      var oldDir = 'images/products/' + editing.id + '/';
      Object.keys(photos).forEach(function (c) {
        ['angle', 'front', 'side', 'fit', 'model3d'].forEach(function (k) {
          var ph = photos[c];
          if (ph[k] && ph[k].indexOf(oldDir) === 0) { var to = dir + ph[k].slice(oldDir.length); moves.push({ from: ph[k], to: to }); ph[k] = to; }
        });
      });
    }
    if (editing && editing.photos) Object.keys(editing.photos).forEach(function (c) {
      var old = editing.photos[c], now = photos[c];
      ['angle', 'front', 'side', 'fit', 'model3d'].forEach(function (k) {
        if (old[k] && (!now || now[k] !== old[k] || colourRows.some(function (r) { return r.name === c && r.files; }))) {
          if (!files.some(function (f) { return f.path === old[k]; })) deletes.push(old[k]);
        }
      });
    });

    var list = data.PRODUCTS.slice();
    if (editing) list[list.indexOf(editing)] = p;
    else { var firstSun = list.findIndex(function (x) { return x.type === 'sunglasses'; }); if (p.type === 'frame' && firstSun !== -1) list.splice(firstSun, 0, p); else list.push(p); }
    var next = { SHOPS: data.SHOPS, COLOURS: colours, PRODUCTS: list, SETTINGS: data.SETTINGS || {} };
    files.push({ path: 'js/data.js', blob: new Blob([writeDataJS(next)], { type: 'text/javascript' }) });

    var btn = $('publish'); btn.disabled = true;
    msg('Publishing…');
    var copyMoves = moves.reduce(function (chain, m) {
      return chain.then(function () {
        msg('Copying ' + m.from.split('/').pop() + ' to ' + id + '…');
        return fetch(m.from, { cache: 'no-store' }).then(function (r) {
          if (!r.ok) throw new Error('Could not copy ' + m.from + '. Wait a minute for the site to update, then try again.');
          return r.blob();
        }).then(function (b) { files.unshift({ path: m.to, blob: b }); });
      });
    }, Promise.resolve());
    var title = editing ? (editing.id !== id ? 'Rename ' + editing.id + ' to ' + id : 'Update ' + id) : 'Add ' + id;
    copyMoves.then(function () {
      return commit(title, files, deletes, function (n, t) { msg('Uploading ' + n + ' / ' + t + '…'); });
    })
      .then(function () {
        data = next; btn.disabled = false; show('editor', false); renderList(); show('list', true);
        msg(id + (editing ? ' updated' : ' added') + '. The website updates in about a minute.', 'ok');
      }).catch(function (e) { btn.disabled = false; msg(errText(e), 'err'); });
  };

  start();
})();
