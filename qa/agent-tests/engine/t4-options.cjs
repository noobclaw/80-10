// T4: themes, invalid options, fixed country/quintile edge cases.  usage: node t4-options.cjs
const fs = require('fs'), path = require('path');
const { E, D, rng, Tally } = require('./lib.cjs');
const P = new Tally(), st = { themes: {}, invalid: {} };
const LINES = ['出了一趟远门', '给家里写了一封信', '手把手教了你一样本事', '邻居家出了事', '给自己放了一个长假', '失散多年的老朋友', '亲手种下一棵小树'], AGES = [19, 24, 16, 33, 41, 52, 9], STATS = ['knowledge', 'relations', 'knowledge', 'relations', 'health', 'happiness', 'happiness'];
const live = (o, r) => { const s = E.newPerson(o); s.mode = 'life'; for (let g = 0; g < 5000 && s.mode === 'life'; g++) { if (s.pending) E.choose(s, Math.floor(r() * s.pending.choices.length)); else E.nextDecision(s); } return s; };
if (JSON.stringify(E.themes) !== JSON.stringify(['远行', '家书', '手艺', '邻里', '歇一歇', '重逢', '种树'])) P.hit('themes export changed', JSON.stringify(E.themes));
for (let th = 0; th < 7; th++) {
  const T = st.themes[th] = { name: E.themes[th], lives: 0, reached: 0, lineSeen: 0, diedBefore: 0 };
  for (let i = 0; i < 2000; i++) {
    const seed = 808081 + th * 1000003 + i * 7919, mode = i % 2 ? 'china' : 'world', o = { seed, mode, auto: i % 4 < 2, theme: th, gentle: i % 9 === 0 }, who = JSON.stringify(o), s = live(o, rng(seed));
    T.lives++; const hits = s.history.filter(h => h.text.includes(LINES[th]));
    if (s.age > AGES[th]) { T.reached++; if (hits.length === 1 && hits[0].age === AGES[th] && hits[0].big) T.lineSeen++; else P.hit('theme line missing/duplicated/wrong age', who + ' theme ' + th + ' hits ' + JSON.stringify(hits.map(h => h.age))); }
    else { T.diedBefore++; if (hits.length) P.hit('theme line for someone who died before the theme age', who); }
    for (let k = 0; k < 7; k++) if (k !== th && s.history.some(h => h.text.includes(LINES[k]))) P.hit('line of another theme appeared', who + ' saw ' + k);
    if (E.memorial(s).theme !== E.themes[th]) P.hit('memorial.theme wrong', who);
    if (s.opt.theme !== th) P.hit('opt.theme not stored', who);
    // same seed without the theme: the rest of the life must use the same random stream (theme consumes no randomness)
    if (i < 150) { const o2 = Object.assign({}, o); delete o2.theme; const b = live(o2, rng(seed)); if (b.history.some(h => LINES.some(l => h.text.includes(l)))) P.hit('theme line without a theme', who); if (b.name !== s.name || b.country !== s.country) P.hit('theme changed the birth draw', who); }
  }
}
// invalid theme values must mean "no theme"
for (const bad of [7, -1, '3', 2.5, null, NaN, {}, 'abc', 99]) { const s = live({ seed: 12345, theme: bad, auto: true }, rng(1)); st.invalid['theme=' + String(bad)] = s.opt.theme; if (s.opt.theme !== null || s.history.some(h => LINES.some(l => h.text.includes(l)))) P.hit('invalid theme accepted', String(bad)); }
// invalid quintile / country / mode combinations
for (const q of [0, 6, -1, 2.5, '3', 'x', NaN, null]) { let res; try { const s = live({ seed: 4242, quintile: q, auto: true }, rng(1)); res = { quintile: s.quintile, age: s.age, assets: s.assets, first: s.history[s.history.length - 1].text.slice(0, 60) }; if (![1, 2, 3, 4, 5].includes(s.quintile) || !Number.isFinite(s.assets) || /undefined/.test(res.first)) P.hit('INVALID quintile option accepted, state broken', 'quintile=' + String(q) + ' -> ' + JSON.stringify(res)); } catch (e) { res = 'THROW ' + e.message; P.hit('THROW newPerson/life with quintile', String(q) + ' ' + e.message); } st.invalid['quintile=' + String(q)] = res; }
for (const c of ['ZZZ', 'chn', '', 'CN-不存在', 42, '__proto__']) { try { const s = E.newPerson({ seed: 4242, country: c }); st.invalid['country=' + String(c)] = s.country; if (c !== '' && s.country !== c) P.hit('UNKNOWN country option silently replaced', 'country=' + String(c) + ' -> ' + s.country + ' (' + E.area(s).ko + ')'); } catch (e) { P.hit('THROW newPerson with country', String(c)); } }
{ const a = E.newPerson({ seed: 1, mode: 'china', country: 'CHN' }), b = E.newPerson({ seed: 1, mode: 'world', country: 'CN-四川' }); st.invalid['mode china + country CHN'] = { game: a.game, cn: a.cn, opt: a.opt.mode, hukou: a.hukou }; st.invalid['mode world + country CN-四川'] = { game: b.game, cn: b.cn, opt: b.opt.mode, hukou: b.hukou }; if (a.game !== 'china') P.hit('MODE/COUNTRY mismatch: mode china + country CHN gives a world game', JSON.stringify(st.invalid['mode china + country CHN'])); if (b.game !== 'world') P.hit('MODE/COUNTRY mismatch: mode world + country CN-四川 gives a china game', JSON.stringify(st.invalid['mode world + country CN-四川'])); }
for (const sd of [0, -1, 4294967296, 1.5, '77', NaN, null]) { const a = E.newPerson({ seed: sd }), b = E.newPerson({ seed: sd }); st.invalid['seed=' + String(sd)] = { seed0: a.seed0, deterministic: a.seed0 === b.seed0 && a.name === b.name }; }
st.facts = { CHN: E.facts('CHN'), 'CN-上海': E.facts('CN-上海'), ZZZ: E.facts('ZZZ'), first: D.countries[0].id }; if (E.facts('ZZZ') !== null) P.hit('facts() for an unknown id returns the first country instead of null', JSON.stringify(E.facts('ZZZ')) + ' = facts(' + D.countries[0].id + ')');
st.places = E.places().length; st.eras = E.eras(); st.themeOfDay = [E.themeOfDay(new Date('2026-12-08T15:59:00Z')), E.themeOfDay(new Date('2026-12-08T16:00:00Z')), E.themeOfDay(new Date('1960-01-01T00:00:00Z')), E.themeOfDay(new Date(NaN))];
for (const d of [new Date('1960-01-01'), new Date('1969-12-31T12:00:00Z'), new Date(0), new Date(NaN)]) { const t = E.themeOfDay(d); if (!(Number.isInteger(t) && t >= 0 && t <= 6)) P.hit('themeOfDay out of 0..6', String(d) + ' -> ' + t); }
for (let k = 0; k < 400; k++) { const t = E.themeOfDay(new Date(Date.UTC(2026, 0, 1) + k * 864e5 + 3600e3)); if (!(t >= 0 && t <= 6)) P.hit('themeOfDay out of range in 2026-27', String(k)); }
fs.writeFileSync(path.join(__dirname, 'out', 't4.json'), JSON.stringify({ st, problems: P }));
console.log(JSON.stringify(st, null, 1)); console.log(JSON.stringify(P.n, null, 1)); for (const k in P.ex) console.log('  ', k, '=>', P.ex[k].slice(0, 3).join(' || ').slice(0, 500));
