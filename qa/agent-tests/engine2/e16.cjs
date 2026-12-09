// Item 6 denominators: how often the parents-migrate lines appear at all, and how many children lost a parent first.
const { E, D, Agg, runLife } = require('./lib2.cjs');
const A = new Agg(); let lines = 0, livesWith = 0, orphanBefore16 = 0, orphanThenLine = 0, n = 0;
for (let i = 0; i < 6000; i++) { const s = runLife({ seed: 41000003 + i * 7919, mode: 'china', v: i % 2 ? 'step' : 'auto' }, A); n++;
  const h = s.history.filter(x => /爸妈去外地打工|爸妈带你去/.test(x.text)); lines += h.length; if (h.length) livesWith++;
  const lost = Math.min(s.motherGone || 999, s.fatherGone || 999); if (lost < 16) { orphanBefore16++; if (h.some(x => x.age >= lost)) orphanThenLine++; } }
console.log('china lives', n, 'parents-migrate lines', lines, 'lives with one', livesWith, 'lost a parent before 16', orphanBefore16, 'of those with the line at/after the loss', orphanThenLine, 'hook hits', A.n['E-16 parents-migrate line after a parent died'] || 0);
for (const id of ['NOR', 'JPN', 'USA', 'RUS', 'POL', 'ROU', 'KWT', 'ARG', 'CHL', 'SGP', 'NGA']) { const c = D.countries.find(x => x.id === id), t = c.dcom + c.dncd + c.dinj; console.log(id, 'dcom', c.dcom, 'dncd', c.dncd, 'dinj', c.dinj, 'com share', (c.dcom / t).toFixed(3)); }
