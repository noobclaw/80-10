// T9: the real-time path. Frame size, speed and odd inputs must not change the life; decisions block the clock.
const fs = require('fs'), path = require('path');
const { E, rng, Tally } = require('./lib.cjs');
const P = new Tally(), st = { lives: 0, sameAcrossFrameSizes: 0, oddInputs: 0, blocked: 0, youngCauses: {}, young: 0 };
const hist = s => JSON.stringify(s.history.map(h => h.age + h.text));
function run(seed, mode, frame, speedOf) { const s = E.newPerson({ seed, mode, auto: true }); s.mode = 'life'; for (let g = 0; g < 5e6 && s.mode === 'life'; g++) { s.speed = speedOf(g); E.advance(s, frame(g)); } return s; }
for (let i = 0; i < 300; i++) {
  const seed = 6100001 + i * 86028121 >>> 0, mode = i % 2 ? 'china' : 'world', r = rng(seed);
  const a = run(seed, mode, () => 1e12, () => 16), b = run(seed, mode, () => 16.7, () => 16), c = run(seed, mode, () => r() * 5000, g => [1, 2, 4, 8, 16][g % 5]);
  const d = E.newPerson({ seed, mode, auto: true }); d.mode = 'life'; for (let g = 0; g < 500 && d.mode === 'life'; g++) E.nextDecision(d);
  st.lives++; if (hist(a) === hist(b) && hist(a) === hist(c) && hist(a) === hist(d) && a.age === d.age && a.assets === c.assets) st.sameAcrossFrameSizes++; else P.hit('life depends on frame size / speed / stepping method', JSON.stringify({ seed, mode }) + ' ages ' + [a.age, b.age, c.age, d.age]);
  if (a.mode !== 'result' || b.mode !== 'result') P.hit('did not end', String(seed));
  if (a.age < 30 && a.age > 5) { st.young++; st.youngCauses[a.cause] = (st.youngCauses[a.cause] || 0) + 1; }
}
// odd inputs: none may throw, move time backwards, or skip a pending decision
for (let i = 0; i < 200; i++) {
  const s = E.newPerson({ seed: 9100 + i, mode: i % 2 ? 'china' : 'world' }); s.mode = 'life';
  for (let g = 0; g < 400 && s.mode === 'life'; g++) {
    const before = JSON.stringify([s.age, s.part, s.history.length]);
    for (const [ms, sp] of [[NaN, 1], [-5000, 1], [0, 16], [1000, 0], [1000, -4], [1000, NaN], [undefined, 1], ['abc', 1], [null, 1]]) { st.oddInputs++; s.speed = sp; try { E.advance(s, ms); } catch (e) { P.hit('THROW advance(' + ms + ') speed ' + sp, e.message); } if (JSON.stringify([s.age, s.part, s.history.length]) !== before) P.hit('odd advance input moved the clock: ms=' + ms + ' speed=' + sp, 'seed ' + (9100 + i) + ' age ' + s.age + ' part ' + s.part); if (!(s.part >= 0 && s.part < 1.0000001)) P.hit('part out of 0..1', String(s.part)); }
    s.speed = 16; s.paused = true; E.advance(s, 1e9); if (JSON.stringify([s.age, s.part, s.history.length]) !== before) P.hit('paused life moved', ''); s.paused = false;
    if (s.pending) { st.blocked++; const a0 = s.age; E.advance(s, 1e9); E.nextDecision(s); if (s.age !== a0) P.hit('clock ran during a pending decision', ''); E.choose(s, s.pending.choices.length - 1); }
    else E.advance(s, 30000);
  }
  // string speed and string ms that happen to be numeric
  const t = E.newPerson({ seed: 5 }); t.mode = 'life'; t.speed = '16'; E.advance(t, '100000'); if (!Number.isFinite(t.part) || !Number.isFinite(t.age)) P.hit('string speed/ms broke the clock', '');
}
{ let threw = 0; for (const bad of [null, undefined, {}, 5, 'x']) { for (const fn of ['advance', 'nextDecision', 'choose']) try { E[fn](bad, 1000); } catch (e) { threw++; P.hit('THROW ' + fn + '(' + JSON.stringify(bad) + ')', e.message.slice(0, 60)); } } st.badStateThrows = threw; }
fs.writeFileSync(path.join(__dirname, 'out', 't9.json'), JSON.stringify({ st, problems: P })); console.log(JSON.stringify(st)); console.log(JSON.stringify(P.n, null, 1)); for (const k in P.ex) console.log('  ', k, '=>', P.ex[k][0]);
