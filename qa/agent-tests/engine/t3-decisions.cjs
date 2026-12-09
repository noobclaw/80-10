// T3: at every pending decision of manual lives, branch a clone per choice; test bad indexes and double choose.
// usage: node t3-decisions.cjs <mode> <start> <count>
const fs = require('fs'), path = require('path');
const { E, rng, BAD_TEXT, stepYear, Tally } = require('./lib.cjs');
const [mode, startS, countS] = process.argv.slice(2); const P = new Tally();
const clone = s => JSON.parse(JSON.stringify(s));
const st = { lives: 0, decisions: 0, branches: 0, badIndexCalls: 0, doubleCalls: 0, doubleWithQueue: 0, doubleAppliedTwice: 0, ids: {} };
const BAD = [-1, 99, NaN, 1.5, null, undefined, 'x', {}, Infinity, -0.5];
for (let i = +startS; i < +startS + +countS; i++) {
  const seed = 31337 + i * 104729, r = rng(seed), who = JSON.stringify({ seed, mode, auto: false });
  const s = E.newPerson({ seed, mode }); s.mode = 'life'; st.lives++;
  for (let g = 0; g < 3000 && s.mode === 'life'; g++) {
    if (!s.pending) { stepYear(s); continue; }
    const d = s.pending, n = d.choices.length; st.decisions++; const idk = d.id.replace(/\d+$/, ''); st.ids[idk] = (st.ids[idk] || 0) + 1;
    if (n < 2) P.hit('<2 choices', who + ' ' + d.id);
    // (a) out-of-range / wrong-type indexes must leave the state untouched
    const snap = JSON.stringify(s);
    for (const b of BAD) { st.badIndexCalls++; try { E.choose(s, b); } catch (e) { P.hit('THROW on bad index ' + String(b), who + ' ' + d.id + ' ' + e.message); } if (JSON.stringify(s) !== snap) { P.hit('bad index changed state: ' + String(b), who + ' ' + d.id); Object.assign(s, JSON.parse(snap)); } }
    // string index: "0" is silently accepted by JS array lookup
    { const c = clone(s); E.choose(c, '0'); if (!c.pending || c.pending.id !== d.id) { st.stringAccepted = (st.stringAccepted || 0) + 1; if (c.trail.p.some(x => typeof x[0] !== 'number')) P.hit('string index "0" accepted and stored as a string in the trail', who + ' ' + d.id); } }
    // (b) every choice works on its own clone, then the clone lives 3 more years
    for (let k = 0; k < n; k++) {
      const c = clone(s); st.branches++;
      try {
        E.choose(c, k);
        if (c.decisions[s.decisions.length] !== d.id) P.hit('choice not recorded', who + ' ' + d.id + ' #' + k);
        if (c.trail.p.length < s.trail.p.length + 1) P.hit('trail not extended', who);
        if (c.pending && c.pending.id === d.id && c.decisions.filter(x => x === d.id).length === s.decisions.filter(x => x === d.id).length) P.hit('same decision still pending', who + ' ' + d.id);
        if (!new RegExp('^' + d.title.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '：').test((c.history.find(h => h.text.startsWith(d.title + '：')) || { text: '' }).text)) P.hit('no history line for the choice', who + ' ' + d.id);
        for (const key of ['health', 'happiness', 'knowledge', 'relations']) if (!(c[key] >= 0 && c[key] <= 100)) P.hit('stat out of range after choice', who + ' ' + d.id + ' #' + k + ' ' + key + '=' + c[key]);
        for (const key of ['assets', 'income']) if (!Number.isFinite(c[key])) P.hit('non-finite after choice', who + ' ' + d.id);
        if (c.history.some(h => BAD_TEXT.test(h.text))) P.hit('bad text after choice', who + ' ' + d.id + ' #' + k);
        for (let y = 0, g2 = 0; y < 3 && c.mode === 'life' && g2 < 50; g2++) { if (c.pending) E.choose(c, 0); else { stepYear(c); y++; } }
      } catch (e) { P.hit('THROW in choice', who + ' ' + d.id + ' #' + k + ' ' + e.message); }
    }
    // (c) double tap: the same index sent twice in a row
    const pickK = Math.floor(r() * n), once = clone(s), twice = clone(s);
    E.choose(once, pickK); E.choose(twice, pickK); E.choose(twice, pickK); st.doubleCalls++;
    if (s.queue.length) st.doubleWithQueue++;
    if (JSON.stringify(once) !== JSON.stringify(twice)) { st.doubleAppliedTwice++; P.hit('DOUBLE TAP answered the next queued decision too', who + ' age ' + s.age + ' first=' + d.id + ' next=' + (once.pending && once.pending.id) + ' choice#' + pickK); if (twice.decisions.filter(x => x === d.id).length > once.decisions.filter(x => x === d.id).length) P.hit('DOUBLE TAP applied the SAME decision twice', who + ' ' + d.id); }
    E.choose(s, pickK);
  }
  if (s.mode !== 'result') P.hit('life did not end', who);
}
fs.writeFileSync(path.join(__dirname, 'out', 't3-' + mode + '-' + startS + '.json'), JSON.stringify({ st, problems: P }));
console.log(JSON.stringify(st), JSON.stringify(P.n)); for (const k in P.ex) console.log('  ', k, '=>', P.ex[k][0]);
