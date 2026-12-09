// T7: save/load round trips and corrupted storage.  usage: node t7-saveload.cjs
const fs = require('fs'), path = require('path');
const { E, mem, store, nullStore, rng, Tally, stepYear } = require('./lib.cjs');
const P = new Tally(), st = { midRoundTrips: 0, midContinuedSame: 0, resultRoundTrips: 0, truncations: 0, truncNull: 0, wrongVersion: 0, fieldDeletes: 0, fieldDeleteRejected: 0, fieldDeleteLoadedPlayable: 0, fieldDeleteLoadedThrows: 0, fieldDeleteLoadedBroken: 0, typeMutations: 0, typeRejected: 0, typePlayable: 0, typeThrows: 0, typeBroken: 0 };
E.bindStorage(store);
const hist = s => JSON.stringify(s.history.map(h => h.age + h.text));
const finish = (s, r) => { for (let g = 0; g < 5000 && s.mode === 'life'; g++) { if (s.pending) E.choose(s, Math.floor(r() * s.pending.choices.length)); else stepYear(s); } return s; };
const healthy = s => s.mode === 'result' && Number.isFinite(s.age) && ['health', 'happiness', 'knowledge', 'relations'].every(k => s[k] >= 0 && s[k] <= 100) && Number.isFinite(s.assets) && Number.isFinite(s.income) && !s.history.some(h => /undefined|NaN|\[object/.test(h.text)) && typeof s.cause === 'string';
// ---- 1. mid-life round trip at a random point, then both copies must live the same life ----
for (let i = 0; i < 600; i++) {
  const seed = 5550001 + i * 6700417 >>> 0, mode = i % 2 ? 'china' : 'world', auto = i % 3 === 0, r = rng(seed), who = JSON.stringify({ seed, mode, auto });
  const s = E.newPerson({ seed, mode, auto, gentle: i % 5 === 0, theme: i % 4 === 0 ? i % 7 : undefined }); s.mode = 'life';
  const stopAt = Math.floor(r() * 80);
  for (let g = 0; g < 5000 && s.mode === 'life' && s.age < stopAt; g++) { if (s.pending && r() < .7) E.choose(s, Math.floor(r() * s.pending.choices.length)); else if (s.pending) break; else if (r() < .5) stepYear(s); else E.advance(s, r() * 40000); }
  if (!E.save(s)) P.hit('save returned false', who);
  const raw = mem[E.liveKey], back = E.load(); st.midRoundTrips++;
  if (!back) { P.hit('load returned null for a fresh save', who + ' age ' + s.age + ' mode ' + s.mode); continue; }
  if (JSON.stringify(back) !== raw || JSON.stringify(back) !== JSON.stringify(s)) P.hit('loaded state differs from saved state', who);
  if (E.lifeCode(back) !== E.lifeCode(s)) P.hit('life code differs after load', who);
  const r1 = rng(seed + 1), r2 = rng(seed + 1), a = finish(s, r1), b = finish(back, r2);
  if (a.age === b.age && a.cause === b.cause && hist(a) === hist(b) && E.lifeCode(a) === E.lifeCode(b)) st.midContinuedSame++; else P.hit('life diverged after save/load', who + ' saved at ' + stopAt + ': ' + a.age + ' vs ' + b.age);
  // ---- 2. result round trip ----
  E.save(a); const rb = E.load(); st.resultRoundTrips++;
  if (!rb || rb.mode !== 'result' || JSON.stringify(rb) !== JSON.stringify(a)) P.hit('result did not round trip', who);
  if (rb) { const snap = JSON.stringify(rb); E.nextDecision(rb); E.advance(rb, 1e7); E.choose(rb, 0); if (JSON.stringify(rb) !== snap) P.hit('loaded result changed after more calls', who); const rp = E.replay(E.lifeCode(rb)); if (!rp || hist(rp) !== hist(a)) P.hit('replay of loaded result differs', who); try { E.memorial(rb); E.biography(rb); } catch (e) { P.hit('THROW memorial/biography on loaded result', who + e.message); } }
}
const arch = E.loadArchive(); st.archiveLen = arch.length; st.archiveBytes = (mem[E.archiveKey] || '').length;
if (arch.length > 50) P.hit('archive longer than 50', String(arch.length)); if (new Set(arch.map(x => x.id)).size !== arch.length) P.hit('archive has duplicate ids', ''); if (arch.some(x => x.mode !== 'result')) P.hit('archive holds an unfinished life', '');
// ---- 3. corrupted live save ----
const base = (() => { const s = E.newPerson({ seed: 8675309, mode: 'china' }); s.mode = 'life'; const r = rng(4); for (let g = 0; g < 500 && s.age < 30; g++) { if (s.pending) E.choose(s, Math.floor(r() * s.pending.choices.length)); else stepYear(s); } E.save(s); return mem[E.liveKey]; })();
const tryLoad = (label, raw) => { mem[E.liveKey] = raw; try { return { s: E.load() }; } catch (e) { P.hit('THROW load: ' + label, e.message); return { threw: true }; } };
{ const r = rng(77); for (let k = 0; k < 400; k++) { st.truncations++; const cut = Math.floor(r() * base.length), x = tryLoad('truncated at ' + cut, base.slice(0, cut)); if (x.s === null) st.truncNull++; else if (x.s) P.hit('truncated save accepted', 'cut ' + cut); } }
for (const junk of ['', ' ', '{', 'null', '[]', '[1]', '0', '"x"', 'true', '{"version":2}', '\u0000', base + base, base.replace(/"/g, "'")]) { const x = tryLoad('junk', junk); if (x.s) P.hit('junk save accepted', junk.slice(0, 30)); }
for (const v of [1, 3, '2', null, 2.5, [2], undefined]) { st.wrongVersion++; const o = JSON.parse(base); if (v === undefined) delete o.version; else o.version = v; const x = tryLoad('version ' + v, JSON.stringify(o)); if (x.s) P.hit('wrong version accepted', String(v)); }
const play = (label, o, counter) => {   // returns 'rejected' | 'playable' | 'throws' | 'broken'
  const x = tryLoad(label, JSON.stringify(o)); if (x.threw) return 'throws'; if (!x.s) return 'rejected';
  const s = x.s, r = rng(9);
  try { for (let g = 0; g < 400 && s.mode === 'life'; g++) { if (g === 399) throw new Error('life never ends (400 steps)'); if (s.pending) { const n = s.pending.choices.length, before = s.decisions.length; E.choose(s, Math.floor(r() * n)); if (s.pending && s.decisions.length === before) throw new Error('decision cannot be answered'); } else { const a = s.age; E.nextDecision(s); if (!(s.age > a) && !s.pending && s.mode === 'life') throw new Error('clock does not move / age is not a number'); } } E.summary(s); E.biography(s); E.memorial(s); E.sceneModel(s); }
  catch (e) { P.hit('LOAD accepted a save that then crashes: ' + label, String(e.message).slice(0, 90)); return 'throws'; }
  if (!healthy(s)) { P.hit('LOAD accepted a save that then plays into a broken state: ' + label, 'mode=' + s.mode + ' age=' + s.age + ' assets=' + s.assets + ' health=' + s.health); return 'broken'; }
  return 'playable';
};
const keys = Object.keys(JSON.parse(base)); st.keys = keys.length; const delRes = {}, typeRes = {};
for (const k of keys) { st.fieldDeletes++; const o = JSON.parse(base); delete o[k]; const res = play('missing "' + k + '"', o); delRes[k] = res; st[{ rejected: 'fieldDeleteRejected', playable: 'fieldDeleteLoadedPlayable', throws: 'fieldDeleteLoadedThrows', broken: 'fieldDeleteLoadedBroken' }[res]]++; }
for (const k of keys) for (const [tn, val] of [['null', null], ['string', 'x'], ['-1', -1], ['[]', []], ['{}', {}], ['1e308', 1e308]]) { st.typeMutations++; const o = JSON.parse(base); if (JSON.stringify(o[k]) === JSON.stringify(val)) continue; o[k] = val; const res = play('"' + k + '" = ' + tn, o); (typeRes[k] = typeRes[k] || {})[tn] = res; st[{ rejected: 'typeRejected', playable: 'typePlayable', throws: 'typeThrows', broken: 'typeBroken' }[res]]++; }
st.deleteCrashKeys = keys.filter(k => delRes[k] === 'throws'); st.deleteBrokenKeys = keys.filter(k => delRes[k] === 'broken'); st.typeCrashKeys = keys.filter(k => Object.values(typeRes[k] || {}).includes('throws'));
// ---- 4. corrupted archive, and a death while the archive is corrupt ----
const die = seed => { const s = E.newPerson({ seed, auto: true }); s.mode = 'life'; for (let g = 0; g < 500 && s.mode === 'life'; g++) E.nextDecision(s); return s; };
for (const junk of ['{bad', 'null', '{}', '5', '"x"', '[null]', '[1,"x",null]', '[{"id":null}]', '[[]]', '']) {
  mem[E.archiveKey] = junk; let a; try { a = E.loadArchive(); if (!Array.isArray(a)) P.hit('loadArchive did not return an array', junk); } catch (e) { P.hit('THROW loadArchive', junk + ' ' + e.message); }
  try { const s = die(1234567); if (s.mode !== 'result') P.hit('life did not end with corrupt archive', junk); else { const after = E.loadArchive(); if (!after.some(x => x && x.id === s.id)) P.hit('finished life not archived when archive was corrupt', junk); } } catch (e) { P.hit('DEATH THROWS when the stored archive is ' + junk, String(e.message).slice(0, 100)); }
}
// ---- 5. storage that fails ----
const cases = { 'setItem throws (quota)': { getItem: k => (k in mem ? mem[k] : null), setItem: () => { throw new Error('QuotaExceededError'); } }, 'getItem throws': { getItem: () => { throw new Error('SecurityError'); }, setItem: () => { } }, 'getItem returns undefined': { getItem: () => undefined, setItem: () => { } }, 'getItem returns object': { getItem: () => ({}), setItem: () => { } }, 'storage unbound (undefined)': undefined, 'storage null': null };
for (const [label, adapter] of Object.entries(cases)) { E.bindStorage(adapter); try { const s = die(424242); if (s.mode !== 'result') P.hit('life did not end: ' + label, ''); const ok = E.save(s); st['save():' + label] = ok; if (E.load() !== null && label !== 'setItem throws (quota)') P.hit('load not null: ' + label, ''); E.loadArchive(); const m = E.newPerson({ seed: 5 }); m.mode = 'life'; E.advance(m, 1e6); if (m.pending) E.choose(m, 0); } catch (e) { P.hit('THROW with failing storage: ' + label, String(e.message).slice(0, 100)); } }
E.bindStorage(nullStore);
fs.writeFileSync(path.join(__dirname, 'out', 't7.json'), JSON.stringify({ st, delRes, typeRes, problems: P }));
console.log(JSON.stringify(st, null, 1)); console.log(JSON.stringify(P.n, null, 1)); for (const k in P.ex) if (!/crashes|broken state/.test(k)) console.log('  ', k, '=>', P.ex[k][0]);
