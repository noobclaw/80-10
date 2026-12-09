// Item 12b: tampered life codes. Every slot gets wrong types / out-of-range values; replay must return null and never throw.
const { E, Agg, runLife } = require('./lib2.cjs');
const enc = v => Buffer.from(typeof v === 'string' ? v : JSON.stringify(v), 'utf8').toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const dec = c => JSON.parse(Buffer.from(c.replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8'));
const A = new Agg(), codes = [];
for (let i = 0; i < 40; i++) runLife({ seed: 660001 + i * 7919, mode: i % 2 ? 'china' : 'world', v: ['auto', 'step', 'next'][i % 3] }, A, { replay: true, codes });
const common = ['x', '<script>alert(1)</script>', {}, [[]], true, 1.5, -1, 1e99, undefined, { length: 3 }, '__proto__'];
const BADV = { 0: [0, null, 'x', '0.3.3.abc', []], 1: [0, null, '5', 2 ** 32, -7], 2: [2, null, '1'], 3: [2, null, '1'], 4: [1899, 2101, null, '2026'], 5: [5, 'XXX', 'CHN<b>', ['CHN'], 0],
  6: [0, 6, '3'], 7: [117, null, '40'], 8: [null, 5, 'abc', [64], [-1], [1.5], ['1'], [null], Array(401).fill(0), { 0: 1 }], 9: [null, 5, 'abc', [[1]], [[1, 'nosuchfocus']], [[1, 5]], [['1', 'balance']], [[200, 'balance']], [[1, 'constructor']], [[1, 'toString']], Array(131).fill([1, 'balance'])],
  10: [null, 5, 'abc', [[1]], [[1, 2]], [[-1, 1]], [[1, '1']], Array(131).fill([1, 1])], 11: [2, null, '1'], 12: [-2, 99, null, '0'], 13: [-5, null, '0', 3001, 1234.5] };
let tried = 0, nonNull = 0, threw = 0, okBase = 0; const ex = [];
const probe = (code, what) => { tried++; try { const r = E.replay(code); if (r) { nonNull++; if (ex.length < 5) ex.push(what); } } catch (e) { threw++; if (ex.length < 5) ex.push('THROW ' + what + ' ' + e); } };
for (const code of codes) {
  if (E.replay(code)) okBase++;
  const v = dec(code);
  for (let i = 0; i < 14; i++) for (const b of BADV[i].concat(common)) { if ((b === undefined && (i === 5 || i === 6)) || JSON.stringify(b) === JSON.stringify(v[i])) continue; const w = v.slice(); w[i] = b; probe(enc(w), `slot ${i} <- ${JSON.stringify(b)} (${code.slice(0, 24)}…)`); }
  probe(enc(v.slice(0, 13)), 'length 13'); probe(enc(v.concat([0])), 'length 15'); probe(enc({ ...v }), 'object not array'); probe(code.slice(0, -5), 'truncated'); probe(code + 'AAAA', 'junk appended');
}
for (const g of ['', 'null', '%%%', enc('null'), enc('[]'), enc('{"a":1}'), enc('[' .repeat(5000)), 'A'.repeat(100000)]) probe(g, 'garbage ' + String(g).slice(0, 12));
for (const g of [undefined, null, 0, {}, [], () => 1, Symbol.iterator]) { tried++; try { if (E.replay(g)) { nonNull++; ex.push('non-string ' + String(g)); } } catch (e) { threw++; ex.push('THROW non-string arg ' + typeof g + ' ' + e); } }
console.log('codes', codes.length, 'untampered replay ok', okBase, 'tampered probes', tried, 'returned a life', nonNull, 'threw', threw, ex);
