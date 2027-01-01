// Nightly popular-frames score (run by .github/workflows/popularity.yml).
//
// Points:  heart 3 · try-on 2 · click 1
// Window:  last 30 days; the last 7 days count double
// Clicks:  at most 30 click points per frame, so clicks alone can't decide the order
//
// Reads counts from GoatCounter and writes js/popularity.js (only when the scores changed).

import { readFileSync, writeFileSync } from 'node:fs';

const POINTS = { heart: 3, tryon: 2, view: 1 };
const CLICK_CAP = 30;
const RECENT_DAYS = 7, WINDOW_DAYS = 30, RECENT_WEIGHT = 2;
const OUT = 'js/popularity.js';

const code = (readFileSync('js/stats.js', 'utf8').match(/var GC_CODE\s*=\s*'([^']*)'/) || [])[1];
const token = process.env.GOATCOUNTER_TOKEN;
const api = process.env.GOATCOUNTER_API || (code ? `https://${code}.goatcounter.com/api/v0` : '');
if (!api || !token) {
  console.log('GoatCounter is not set up yet (GC_CODE in js/stats.js, GOATCOUNTER_TOKEN secret) - nothing to do.');
  process.exit(0);
}

const sleep = ms => new Promise(r => setTimeout(r, ms));
const hourISO = ms => { const d = new Date(ms); d.setUTCMinutes(0, 0, 0); return d.toISOString().replace('.000Z', 'Z'); };

// GET /stats/hits; returns { ok, status, json, text }
async function request(params) {
  for (let attempt = 0; attempt < 5; attempt++) {
    const r = await fetch(`${api}/stats/hits${params ? '?' + params : ''}`, {
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    });
    if (r.status === 429) { await sleep(1500 * (attempt + 1)); continue; }
    const text = await r.text();
    let json = null; try { json = JSON.parse(text); } catch (e) {}
    return { ok: r.ok, status: r.status, json, text };
  }
  return { ok: false, status: 429, json: null, text: 'too many requests' };
}

// GoatCounter has answered "not found" to some date formats, so try a few and keep the first that works
async function pickStyle(startMs, endMs) {
  const date = ms => new Date(ms).toISOString().slice(0, 10);
  const styles = [
    { name: 'hour, end now',  make: () => ({ start: hourISO(startMs), end: hourISO(endMs) }) },
    { name: 'dates',          make: () => ({ start: date(startMs), end: date(endMs) }) },
    { name: 'start only',     make: () => ({ start: hourISO(startMs) }) },
    { name: 'no dates (last 7 days only)', make: () => ({}) },
  ];
  for (const st of styles) {
    const p = new URLSearchParams({ ...st.make(), limit: '100' });
    const r = await request(p.toString());
    console.log(`Try "${st.name}": ${r.status} ${r.ok ? '' : r.text.slice(0, 120)}`);
    if (r.ok && r.json) return { st, first: r.json };
    await sleep(300);
  }
  throw new Error('GoatCounter refused every request style - see the lines above');
}

// per-path, per-day counts for the whole window: { "heart-KN6085": { "2027-01-01": 4, ... } }
async function dailyCounts(startMs, endMs) {
  const { st, first } = await pickStyle(startMs, endMs);
  const out = {}, seen = new Set();
  let commaStyle = false, j = first;
  for (let page = 0; page < 100; page++) {
    const hits = j.hits || [];
    const repeats = hits.filter(h => seen.has(String(h.path_id)));
    if (repeats.length) {
      if (commaStyle) throw new Error('GoatCounter returned the same paths twice - stopping');
      commaStyle = true;
    } else {
      for (const h of hits) {
        seen.add(String(h.path_id));
        if (!h.event) continue;
        const days = out[h.path] ||= {};
        if (Array.isArray(h.stats) && h.stats.length) {
          for (const d of h.stats) days[d.day] = (days[d.day] || 0) + (d.daily || 0);
        } else {
          days['?'] = (days['?'] || 0) + (h.count || 0);   // no per-day numbers: treat as recent
        }
      }
      if (!j.more || !hits.length) break;
    }
    const p = new URLSearchParams({ ...st.make(), limit: '100' });
    if (commaStyle) p.set('exclude_paths', [...seen].join(','));
    else seen.forEach(id => p.append('exclude_paths', id));
    await sleep(300);                     // API limit: 4 requests a second
    const r = await request(p.toString());
    if (!r.ok || !r.json) throw new Error(`GoatCounter ${r.status}: ${r.text.slice(0, 300)}`);
    j = r.json;
  }
  return out;
}

function split(c) {                       // { KN6085: { heart, tryon, view } }
  const by = {};
  for (const [path, n] of Object.entries(c)) {
    const m = /^(heart|tryon|view)-(.+)$/.exec(path);
    if (!m) continue;
    (by[m[2]] ||= { heart: 0, tryon: 0, view: 0 })[m[1]] += n;
  }
  return by;
}

const now = Date.now(), DAY = 864e5;
const mid = hourISO(now - RECENT_DAYS * DAY);
const start = hourISO(now - WINDOW_DAYS * DAY);

const daily = await dailyCounts(Date.parse(start), Date.parse(hourISO(now)));
const midDay = mid.slice(0, 10);
const recentC = {}, olderC = {};
for (const [path, days] of Object.entries(daily)) {
  for (const [day, n] of Object.entries(days)) {
    const bucket = (day === '?' || day >= midDay) ? recentC : olderC;   // last 7 days vs 8-30 days ago
    bucket[path] = (bucket[path] || 0) + n;
  }
}
const recent = split(recentC);
const older = split(olderC);

// ---------- daily history for the admin "Popular" tab ----------
// Saved on the "stats" branch (the public site only serves "main"), one entry per day:
// { "updated": "...", "days": { "2027-01-01": { "M921": { "h": 1, "t": 0, "v": 0 } } } }
const HISTORY = process.env.HISTORY_FILE;
if (HISTORY) {
  let hist = { days: {} };
  try { hist = JSON.parse(readFileSync(HISTORY, 'utf8')); hist.days ||= {}; } catch (e) {}
  const fresh = {};
  const key = { heart: 'h', tryon: 't', view: 'v' };
  for (const [path, days] of Object.entries(daily)) {
    const m = /^(heart|tryon|view)-(.+)$/.exec(path);
    if (!m) continue;
    for (const [day, n] of Object.entries(days)) {
      if (day === '?' || !n) continue;
      const f = ((fresh[day] ||= {})[m[2]] ||= { h: 0, t: 0, v: 0 });
      f[key[m[1]]] += n;
    }
  }
  // the last 30 days are read again every night, so replace them; older days stay as saved
  const firstDay = start.slice(0, 10);
  for (const day of Object.keys(hist.days)) if (day >= firstDay) delete hist.days[day];
  Object.assign(hist.days, fresh);
  hist.days = Object.fromEntries(Object.entries(hist.days).sort((a, b) => (a[0] < b[0] ? -1 : 1)));
  hist.updated = new Date(now).toISOString();
  writeFileSync(HISTORY, JSON.stringify(hist));
  console.log(`History: ${Object.keys(hist.days).length} days saved.`);
}

const scores = {};
for (const id of new Set([...Object.keys(recent), ...Object.keys(older)])) {
  const a = recent[id] || { heart: 0, tryon: 0, view: 0 };
  const b = older[id] || { heart: 0, tryon: 0, view: 0 };
  const pts = (x) => POINTS.heart * x.heart + POINTS.tryon * x.tryon;
  // clicks: last 7 days double too, but all clicks together give at most CLICK_CAP points
  const clickPts = Math.min(CLICK_CAP, POINTS.view * (RECENT_WEIGHT * a.view + b.view));
  const score = Math.round((RECENT_WEIGHT * pts(a) + pts(b) + clickPts) * 10) / 10;
  if (score > 0) scores[id] = score;
}

const sorted = Object.fromEntries(Object.entries(scores).sort((x, y) => y[1] - x[1] || (x[0] < y[0] ? -1 : 1)));

let old = {};
try { old = JSON.parse(readFileSync(OUT, 'utf8').match(/var POPULARITY = (\{.*\});/)[1]).scores || {}; } catch (e) {}
if (JSON.stringify(old) === JSON.stringify(sorted)) {
  console.log('Scores unchanged.');
  process.exit(0);
}

const body = JSON.stringify({ updated: new Date(now).toISOString().slice(0, 10), scores: sorted });
writeFileSync(OUT,
  "// Written every night by .github/workflows/popularity.yml - don't edit by hand.\n" +
  '// Score per frame: heart 3, try-on 2, click 1 (clicks capped), last 30 days, last 7 days count double.\n' +
  `var POPULARITY = ${body};\n`);
console.log('Top frames:', Object.entries(sorted).slice(0, 10).map(([id, s]) => `${id} ${s}`).join(', ') || '(none yet)');
