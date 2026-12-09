// T1b: China-mode details on real data: province flavour lines stay in their province and on the right side (U:/R:),
// emigrants from China mode (war abroad), hk/mo/tw wording samples.   usage: node t1b-china-detail.cjs <start> <count>
const fs = require('fs'), path = require('path');
const { E, D, Tally } = require('./lib.cjs');
const [startS, countS] = process.argv.slice(2); const P = new Tally(), st = { lives: 0, provincesSeen: {}, flavourLines: 0, abroad: 0, abroadDest: {}, warAbroad: 0, refugeeAbroad: 0, regionSamples: {} };
const owner = new Map(), side = new Map();
for (const c of D.china) { const f = c.flavor; if (!f) { st.noFlavor = (st.noFlavor || []).concat(c.id); continue; } for (const key of Object.keys(f)) for (const raw of (Array.isArray(f) ? f : f[key])) { const l = raw.replace(/^[UR]:/, ''); (owner.get(l) || owner.set(l, new Set()).get(l)).add(c.id); if (/^[UR]:/.test(raw)) side.set(c.id + '|' + l, raw[0]); } if (Array.isArray(f)) break; }
st.flavourLinesInData = owner.size; st.sharedLines = [...owner.entries()].filter(([, s]) => s.size > 1).length;
for (let i = +startS; i < +startS + +countS; i++) {
  const seed = 5000011 + i * 104729, o = { seed, mode: 'china', auto: true }; if (i % 5 === 0) o.country = D.china[(i / 5) % D.china.length].id;
  const who = JSON.stringify(o), s = E.newPerson(o); s.mode = 'life'; st.lives++; const born = s.country; let seen = 0, got = 0;
  for (let g = 0; g < 400 && s.mode === 'life'; g++) {
    const urbanBefore = s.urban; E.advance(s, s.yearSec * 1000 + 1e-6);
    const fresh = s.history.slice(0, s.history.length - seen); seen = s.history.length;
    for (const h of fresh) { const own = owner.get(h.text); if (!own) continue; got++; st.flavourLines++;
      if (!own.has(born)) P.hit('province line shown to someone born elsewhere', who + ' born ' + born + ' line of ' + [...own] + ': ' + h.text);
      if (s.abroad != null || s.flags.migrant) P.hit('province line after leaving the province', who + ' ' + h.text);
      const sd = side.get(born + '|' + h.text); if (sd && sd !== (s.urban ? 'U' : 'R') && sd !== (urbanBefore ? 'U' : 'R')) P.hit('town/village line on the wrong side', who + ' urban=' + s.urban + ' ' + sd + ': ' + h.text); }
    if (s.abroad != null && (s.war || s.refugee)) { if (s.war && !s._w) { s._w = 1; st.warAbroad++; P.hit('CHINA-MODE life at war after emigrating', who + ' age ' + s.age + ' in ' + E.area(s).ko + ' (born ' + born + ')'); } if (s.refugee && !s._r) { s._r = 1; st.refugeeAbroad++; } }
  }
  if (got) st.provincesSeen[born] = (st.provincesSeen[born] || 0) + 1;
  if (s.abroad != null) { st.abroad++; st.abroadDest[E.area(s).ko] = (st.abroadDest[E.area(s).ko] || 0) + 1; }
  const rg = E.birthArea(s).region; if (rg && !st.regionSamples[rg] && s.age > 70) st.regionSamples[rg] = s.history.slice().reverse().filter(h => /（|：|强积金|现金分享|劳保|户口|出生在/.test(h.text)).map(h => h.age + ' ' + h.text).slice(0, 40);
}
st.provincesNeverShowingOwnLine = D.china.filter(c => !st.provincesSeen[c.id]).map(c => c.id);
fs.writeFileSync(path.join(__dirname, 'out', 't1b-' + startS + '.json'), JSON.stringify({ st, problems: P }));
const { regionSamples, provincesSeen, ...rest } = st; console.log(JSON.stringify(rest)); console.log(JSON.stringify(P.n)); for (const k in P.ex) console.log('  ', k, '=>', P.ex[k].slice(0, 3).join(' || ').slice(0, 500));
for (const r in regionSamples) console.log('--', r, '\n   ' + regionSamples[r].join('\n   '));
