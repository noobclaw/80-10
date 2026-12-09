'use strict';
// Merges out/crawl_*.json (and out/play_*.json when present) into one list of layout findings, worst first.
const fs = require('fs'), path = require('path'), dir = path.join(__dirname, 'out');
const agg = new Map(); let states = 0, taps = 0, exc = 0, stuck = 0, uncl = 0, drift = 0;
for (const f of fs.readdirSync(dir).filter(f => /^(crawl|play)_.*\.json$/.test(f))) { const o = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')), size = o.tag.split('_')[0];
    if (f.startsWith('crawl')) { states += o.states.length; taps += o.taps; exc += o.exceptions.length; stuck += o.stuck.length; uncl += o.unclosable.length; drift += o.drift.length; }
    for (const [sig, list] of Object.entries(o.layout || {})) for (const c of list) { const scr = sig.replace(/\/(world|china)/, '').replace(/\/(run|paused)\/(manual|auto)\/(undo)?/, '').replace(/^result\/(own|guest)\/(undo)?/, 'result/$1').replace(/home\/(idle|living)/, 'home');
        const key = [size, c.check, c.check === 'shrunk' || c.check === 'overlap' ? c.text.replace(/\d+/g, '#') : c.text, c.where.replace(/\d+/g, m => String(Math.round(m / 20) * 20))].join('|'); const e = agg.get(key);
        if (!e) agg.set(key, { size, check: c.check, screen: scr, text: c.text, where: c.where, detail: c.detail, score: c.score, n: 1, tags: new Set([o.tag]) }); else { e.n++; e.tags.add(o.tag); if (c.score > e.score) Object.assign(e, { text: c.text, where: c.where, detail: c.detail, score: c.score, screen: scr }); } } }
console.log(`crawl totals: states=${states} taps=${taps} exceptions=${exc} stuck=${stuck} unclosable=${uncl} drift=${drift}`);
const want = process.argv[2];
const by = {}; for (const e of agg.values()) (by[e.size + ' ' + e.check] = by[e.size + ' ' + e.check] || []).push(e);
for (const k of Object.keys(by).sort()) { if (want && !k.includes(want)) continue; const l = by[k].sort((a, b) => b.score - a.score); console.log(`\n== ${k}  (${l.length} distinct)`); for (const e of l.slice(0, +process.argv[3] || 12)) console.log(`  [${e.screen}] "${e.text}" ${e.where} — ${e.detail}  (seen ${e.n}x)`); }
