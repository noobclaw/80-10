// Collates out/*.json from run-lives.cjs into the numbers used in qa/AGENT-TEST-engine.md.  usage: node report.cjs [section]
const fs = require('fs'), path = require('path');
const { E, D } = require('./lib.cjs');
const dir = path.join(__dirname, 'out'), sec = process.argv[2] || 'all';
const L = {}; for (const f of fs.readdirSync(dir)) { if (!f.endsWith('.json')) continue; const o = JSON.parse(fs.readFileSync(path.join(dir, f))); if (o.stats && o.tag) L[o.tag] = o; }
const pct = (a, b) => (b ? (a / b * 100).toFixed(2) + '%' : '-'), top = (o, n = 8) => Object.entries(o).sort((a, b) => b[1] - a[1]).slice(0, n).map(x => x[0] + ' ' + x[1]).join(', ');
const main = ['world-auto', 'world-manual', 'china-auto', 'china-manual', 'world-pop', 'china-pop', 'world-birthopt', 'world-gentle'];
if (sec === 'all' || sec === 'stats') {
  console.log('== per batch =='); let tl = 0, ty = 0, td = 0;
  for (const t of Object.keys(L)) { const s = L[t].stats; tl += s.lives; ty += s.years; td += s.decisions; console.log(t.padEnd(16), 'lives', s.lives, 'years', s.years, 'dec', s.decisions, 'meanAge', (s.sumAge / s.lives).toFixed(2), 'modelE', (s.sumExp / s.lives).toFixed(2), 'dataLE', (s.sumLe / s.lives).toFixed(2), 'age<=1', pct(s.age1, s.lives), 'age<=5', pct(s.u5, s.lives), '100+', pct(s.c100, s.lives), 'min/max', s.minAge + '/' + s.maxAge, 'kids', (s.kidsSum / s.lives).toFixed(2), 'school', (s.schoolSum / s.lives).toFixed(1), 'negAssets', pct(s.negAssetsAtDeath, s.lives), 'maxCode', s.maxCode, 'maxHist', s.maxHistory); }
  console.log('TOTAL lives', tl, 'years', ty, 'decisions', td);
  for (const t of main) if (L[t]) { const s = L[t].stats; console.log('\n' + t, 'causes:', top(s.causes, 14)); console.log('  age hist:', Object.keys(s.ageHist).sort((a, b) => a - b).map(k => k + ':' + pct(s.ageHist[k], s.lives)).join(' ')); console.log('  decision ids:', top(s.decisionIds, 60)); console.log('  minChoices', s.minChoices, 'queuedBehind', s.queuedBehind, 'maxQueue', s.maxQueue, 'minAssets', s.minAssets, 'maxAssets', s.maxAssets, 'maxIncome', s.maxIncome, 'minPartnerAge', s.minPartnerAge, 'minMeetAge', s.minMeetAge, 'kidAt', s.minKidAt + '..' + s.maxKidAt, 'minJobAge', s.minJobAge, 'sex', JSON.stringify(s.sex), 'quint', JSON.stringify(s.quint)); }
}
if (sec === 'all' || sec === 'problems') {
  console.log('\n== problems (all batches merged) =='); const n = {}, ex = {}, where = {};
  for (const t of Object.keys(L)) for (const k in L[t].problems.n) { n[k] = (n[k] || 0) + L[t].problems.n[k]; ex[k] = (ex[k] || []).concat((L[t].problems.ex[k] || []).slice(0, 1)); (where[k] = where[k] || []).push(t + ':' + L[t].problems.n[k]); }
  for (const k of Object.keys(n).sort()) { console.log('#', k, n[k]); console.log('    in:', where[k].slice(0, 12).join(' ')); ex[k].slice(0, 3).forEach(e => console.log('    e.g.', String(e).slice(0, 260))); }
}
if (sec === 'all' || sec === 'features') {
  console.log('\n== features =='); const keys = new Set(); for (const t of main) if (L[t]) Object.keys(L[t].features.n).forEach(k => keys.add(k));
  console.log('feature'.padEnd(46), main.map(t => t.padStart(13)).join(''));
  for (const k of [...keys].sort()) console.log(k.padEnd(46), main.map(t => String(L[t] ? L[t].features.n[k] || 0 : '-').padStart(13)).join(''));
  for (const t of Object.keys(L)) if (/^fix-CN-(香港|澳门|台湾)|^war-|^gentle-/.test(t)) console.log(t, JSON.stringify(Object.fromEntries(Object.entries(L[t].features.n).filter(([k]) => /region|war|refugee|served|resettled|hukou|zhongkao|gaokao|house|parent|wedding|emigrated|pension|fact says/.test(k)))));
}
if (sec === 'all' || sec === 'draw') {
  console.log('\n== draw: observed birthplace share vs data weights ==');
  for (const [tb, tp, list] of [['world-auto', 'world-pop', D.countries], ['china-auto', 'china-pop', D.china]]) {
    if (!L[tb] || !L[tp]) continue; const B = L[tb].stats.birth, Pp = L[tp].stats.birth, nb = L[tb].stats.lives, np = L[tp].stats.lives, sb = list.reduce((n, c) => n + c.b, 0), sp = list.reduce((n, c) => n + c.pop, 0);
    let chiBB = 0, chiBP = 0, chiPP = 0, chiPB = 0, k = 0; const rows = [];
    for (const c of list) { const eb = c.b / sb, ep = c.pop / sp, ob = (B[c.id] || 0) / nb, op = (Pp[c.id] || 0) / np; if (eb * nb >= 5 && ep * np >= 5) { k++; chiBB += (ob - eb) ** 2 * nb / eb; chiBP += (ob - ep) ** 2 * nb / ep; chiPP += (op - ep) ** 2 * np / ep; chiPB += (op - eb) ** 2 * np / eb; } rows.push([c.id, c.ko, eb, ob, ep, op]); }
    console.log(tb, 'vs', tp, 'cells', k, 'chi2: birth-draw vs b-weights', chiBB.toFixed(1), '| birth-draw vs pop-weights', chiBP.toFixed(1), '| pop-draw vs pop-weights', chiPP.toFixed(1), '| pop-draw vs b-weights', chiPB.toFixed(1));
    rows.sort((a, b) => Math.abs(b[2] - b[4]) - Math.abs(a[2] - a[4])); for (const r of rows.slice(0, 8)) console.log('  ', r[0], r[1], 'births-weight', (r[2] * 100).toFixed(2) + '%', 'obs(birth)', (r[3] * 100).toFixed(2) + '%', '| pop-weight', (r[4] * 100).toFixed(2) + '%', 'obs(pop)', (r[5] * 100).toFixed(2) + '%');
    if (L['world-birthopt'] && tb === 'world-auto') console.log('   draw:"birth" identical to default draw:', JSON.stringify(L['world-birthopt'].stats.birth) === JSON.stringify(B));
  }
}
if (sec === 'all' || sec === 'areas') {
  console.log('\n== mean age at death vs target, fixed areas (3000 lives each) ==');
  for (const t of Object.keys(L)) if (t.startsWith('fix-')) { const s = L[t].stats, id = L[t].extra.country, c = D.countries.find(x => x.id === id) || D.china.find(x => x.id === id); console.log(id.padEnd(8), c.ko.padEnd(6), 'data LE', c.le, 'model E', (s.sumExp / s.lives).toFixed(2), 'mean age', (s.sumAge / s.lives).toFixed(2), 'diff vs LE', (s.sumAge / s.lives - c.le).toFixed(2), '| u5 data', c.u5, 'per 1000; died<=5:', (s.u5 / s.lives * 1000).toFixed(1), '| 100+', pct(s.c100, s.lives), '| top causes:', top(s.causes, 6)); }
  console.log('\n== per-area mean vs LE inside the random-birth batches (areas with >=150 lives) ==');
  for (const ts of [['world-auto', 'world-manual'], ['china-auto', 'china-manual']]) { const A = {}; for (const t of ts) if (L[t]) for (const id in L[t].stats.byArea) { const a = L[t].stats.byArea[id], x = A[id] = A[id] || { n: 0, age: 0, exp: 0, u5: 0, c100: 0, war: 0, refugee: 0, moved: 0 }; for (const k in x) x[k] += a[k]; }
    const rows = Object.entries(A).filter(([, a]) => a.n >= 150).map(([id, a]) => { const c = D.countries.find(x => x.id === id) || D.china.find(x => x.id === id); return { id, ko: c.ko, n: a.n, le: c.le, mean: a.age / a.n, d: a.age / a.n - c.le, u5: a.u5 / a.n * 1000, u5d: c.u5, war: a.war / a.n, refugee: a.refugee / a.n, moved: a.moved / a.n, conf: c.conf || 0 }; });
    const ds = rows.map(r => r.d); console.log(ts.join('+'), 'areas', rows.length, 'mean diff', (ds.reduce((a, b) => a + b, 0) / ds.length).toFixed(2), 'min', Math.min(...ds).toFixed(2), 'max', Math.max(...ds).toFixed(2));
    rows.sort((a, b) => Math.abs(b.d) - Math.abs(a.d)); for (const r of rows.slice(0, 6)) console.log('   worst', r.id, r.ko, 'n', r.n, 'LE', r.le, 'mean', r.mean.toFixed(2), 'diff', r.d.toFixed(2), 'u5', r.u5.toFixed(1), 'vs', r.u5d);
    if (ts[0] === 'world-auto') { rows.sort((a, b) => b.war - a.war); for (const r of rows.slice(0, 8)) console.log('   war', r.id, r.ko, 'conf', r.conf, 'n', r.n, 'saw war', pct(r.war * r.n, r.n), 'refugee', pct(r.refugee * r.n, r.n), 'moved abroad', pct(r.moved * r.n, r.n)); const nowar = rows.filter(r => !r.conf && r.war > 0 && false); }
    const all = Object.entries(A).map(([id, a]) => { const c = D.countries.find(x => x.id === id) || D.china.find(x => x.id === id); return [c, a]; }); const noConfWar = all.filter(([c, a]) => !(c.conf > 0) && a.war > 0); console.log('   areas with conf=0 but a war seen among people BORN there (may be emigrants):', noConfWar.map(([c, a]) => c.id + ':' + a.war).join(' ') || 'none'); }
}
if (sec === 'all' || sec === 'ills') {
  console.log('\n== illnesses by birthplace group (world-auto + world-manual) =='); const hi = new Set(D.countries.filter(c => c.ppp > 40000 && c.dcom < 8).map(c => c.id)); const agg = {};
  for (const t of ['world-auto', 'world-manual']) if (L[t]) for (const ill in L[t].stats.illByArea) for (const id in L[t].stats.illByArea[ill]) { const g = hi.has(id) ? 'rich' : 'other'; (agg[ill] = agg[ill] || { rich: 0, other: 0, ex: {} })[g] += L[t].stats.illByArea[ill][id]; if (g === 'rich') agg[ill].ex[id] = (agg[ill].ex[id] || 0) + L[t].stats.illByArea[ill][id]; }
  let nr = 0, no = 0; for (const t of ['world-auto', 'world-manual']) if (L[t]) for (const id in L[t].stats.byArea) { if (hi.has(id)) nr += L[t].stats.byArea[id].n; else no += L[t].stats.byArea[id].n; }
  console.log('rich group = ppp>40000 and communicable-death share <8%:', hi.size, 'countries,', nr, 'lives; other', no, 'lives');
  for (const ill of ['malaria', 'tb', 'gut', 'pneu', 'hep']) if (agg[ill]) console.log('  ', ill, 'cases per 1000 lives: rich', (agg[ill].rich / nr * 1000).toFixed(1), 'other', (agg[ill].other / no * 1000).toFixed(1), '| rich examples:', top(agg[ill].ex, 8));
  for (const t of Object.keys(L)) if (/^fix-/.test(t)) { const s = L[t].stats; console.log('  ', t, 'malaria cases', Object.values(s.illByArea.malaria || {}).reduce((a, b) => a + b, 0), 'per', s.lives, 'lives; deaths recorded as 疟疾:', s.causes['疟疾'] || 0, '肺结核:', s.causes['肺结核'] || 0, '战乱:', s.causes['战乱'] || 0); }
}
