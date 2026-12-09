// Item 9: names. 177 countries x 17 seeds = 3,009 world births (names are fixed at birth), plus 34 regions x 30 china births.
const { E, D, I } = require('./lib2.cjs');
const grp = {}; for (const [k, ids] of Object.entries(I.NAME_IDS)) for (const id of ids.split(' ')) grp[id] = k;
const BADCH = /[가-힯ᄀ-ᇿ㄰-㆏぀-ヿㇰ-ㇿA-Za-zＡ-ｚ]/, NONCJK = /[^一-鿿·]/;
const sets = {}, per = {}, bad = [], odd = []; let lives = 0, names = 0;
const note = (g, n, who) => { (sets[g] || (sets[g] = new Set())).add(n); names++; if (BADCH.test(n)) bad.push(who + ':' + n); else if (NONCJK.test(n)) odd.push(who + ':' + n); };
for (const c of D.countries) for (let i = 0; i < 17; i++) {
  const seed = 500000 + lives * 104729, s = E.newPerson({ seed, mode: 'world', country: c.id, auto: true }); lives++;
  if (s.country !== c.id) console.log('country option ignored', c.id);
  const g = grp[c.id] || 'FALLBACK'; note(g, s.name, c.id + ' seed ' + seed); (per[c.id] || (per[c.id] = new Set())).add(s.name);
  for (const p of s.peers) note(grp[p.cid] || 'FALLBACK', p.name, 'peer ' + p.cid + ' seed ' + seed);
}
console.log('world births', lives, 'names checked', names, 'Hangul/kana/Latin', bad.length, bad.slice(0, 5), 'other non-CJK chars', odd.length, odd.slice(0, 5));
for (const g of Object.keys(sets).sort()) console.log(g, 'distinct', sets[g].size, 'countries', D.countries.filter(c => (grp[c.id] || 'FALLBACK') === g).length, [...sets[g]].slice(0, 16).join(' '));
console.log('countries with no name group (fall back to English names):', D.countries.filter(c => !grp[c.id]).map(c => c.id + ' ' + c.ko).join(', ') || 'none');
console.log('ids in NAME_IDS not in data:', Object.keys(grp).filter(id => !D.countries.some(c => c.id === id)).join(' ') || 'none');
console.log('max distinct own-names in one country over 17 births:', Math.max(...Object.values(per).map(x => x.size)));
const cn = new Set(); let cb = 0, cl = 0;
for (const c of D.china) for (let i = 0; i < 30; i++) { const s = E.newPerson({ seed: 900000 + cl * 7919, mode: 'china', country: c.id, auto: true }); cl++; for (const n of [s.name, ...s.peers.map(p => p.name)]) { cn.add(n); if (NONCJK.test(n)) cb++; } }
console.log('china births', cl, 'distinct names', cn.size, 'non-CJK', cb, [...cn].slice(0, 8).join(' '));
