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

async function get(params) {
  for (let attempt = 0; attempt < 5; attempt++) {
    const r = await fetch(`${api}/stats/hits?${params}`, {
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    });
    if (r.status === 429) { await sleep(1500 * (attempt + 1)); continue; }
    if (!r.ok) throw new Error(`GoatCounter ${r.status}: ${(await r.text()).slice(0, 300)}`);
    return r.json();
  }
  throw new Error('GoatCounter kept saying "too many requests"');
}

// all event counts between start and end: { "heart-KN6085": 4, ... }
async function counts(start, end) {
  const out = {}, seen = new Set();
  let commaStyle = false;                 // how the API wants the list of paths to skip
  for (let page = 0; page < 100; page++) {
    const p = new URLSearchParams({ start, end, limit: '100' });
    if (seen.size) {
      if (commaStyle) p.set('exclude_paths', [...seen].join(','));
      else seen.forEach(id => p.append('exclude_paths', id));
    }
    const j = await get(p);
    const hits = j.hits || [];
    const repeats = hits.filter(h => seen.has(String(h.path_id)));
    if (repeats.length) {
      if (commaStyle) throw new Error('GoatCounter returned the same paths twice - stopping');
      commaStyle = true; page--; continue;  // try the other way of listing paths to skip
    }
    for (const h of hits) {
      seen.add(String(h.path_id));
      if (h.event) out[h.path] = (out[h.path] || 0) + (h.count || 0);
    }
    if (!j.more || !hits.length) break;
    await sleep(300);                     // API limit: 4 requests a second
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
const end = hourISO(now + 3600e3);
const mid = hourISO(now - RECENT_DAYS * DAY);
const start = hourISO(now - WINDOW_DAYS * DAY);

const recent = split(await counts(mid, end));     // last 7 days
const older = split(await counts(start, mid));    // 8-30 days ago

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
