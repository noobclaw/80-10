// T5b: tampered life codes. replay() must return null or a sane state, and must never throw.
// usage: node t5-tamper.cjs <start> <count>
const fs = require('fs'), path = require('path');
const { E, rng, Tally, BAD_TEXT } = require('./lib.cjs');
const [startS, countS] = process.argv.slice(2); const P = new Tally();
const enc = v => Buffer.from(JSON.stringify(v), 'utf8').toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const dec = c => JSON.parse(Buffer.from(c.replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8'));
const hist = s => JSON.stringify(s.history.map(h => h.age + h.text));
const st = { codes: 0, cases: 0, byKind: {} };
const sane = s => s && Number.isFinite(s.age) && ['health', 'happiness', 'knowledge', 'relations'].every(k => s[k] >= 0 && s[k] <= 100) && Number.isFinite(s.assets) && Number.isFinite(s.income) && !s.history.some(h => BAD_TEXT.test(h.text)) && typeof s.name === 'string' && [1, 2, 3, 4, 5].includes(s.quintile) && Number.isFinite(s.year);
function attempt(kind, code, orig) {
  st.cases++; const K = st.byKind[kind] = st.byKind[kind] || { n: 0, null: 0, same: 0, other: 0, garbage: 0, threw: 0, slowMs: 0 };
  K.n++; const t0 = Date.now(); let r;
  try { r = E.replay(code); } catch (e) { K.threw++; P.hit('THROW replay on tampered code [' + kind + ']', String(e.message).slice(0, 80) + ' code=' + String(code).slice(0, 60)); return; }
  K.slowMs = Math.max(K.slowMs, Date.now() - t0);
  if (r === null) K.null++;
  else if (!sane(r)) { K.garbage++; P.hit('GARBAGE state accepted from tampered code [' + kind + ']', 'year=' + r.year + ' quintile=' + r.quintile + ' age=' + r.age + ' assets=' + r.assets + ' income=' + r.income + ' first line: ' + (r.history[r.history.length - 1] || {}).text + ' | from ' + orig); }
  else if (hist(r) === hist(orig.s)) K.same++;
  else K.other++;
}
for (let i = +startS; i < +startS + +countS; i++) {
  const seed = 99991 + i * 2750159, r = rng(seed), mode = i % 2 ? 'china' : 'world';
  const s = E.newPerson({ seed, mode }); s.mode = 'life';
  for (let g = 0; g < 5000 && s.mode === 'life'; g++) { if (s.pending) E.choose(s, Math.floor(r() * s.pending.choices.length)); else E.nextDecision(s); }
  const code = E.lifeCode(s), v = dec(code), o = { s, toString: () => JSON.stringify({ seed, mode }) }; st.codes++;
  if (!E.replay(code)) { P.hit('baseline code did not replay', String(o)); continue; }
  const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
  for (let k = 0; k < 12; k++) attempt('truncate', code.slice(0, Math.floor(r() * code.length)), o);
  attempt('truncate-1', code.slice(0, -1), o); attempt('truncate-6', code.slice(0, -6), o); attempt('drop-first', code.slice(1), o);
  for (let k = 0; k < 25; k++) { const p = Math.floor(r() * code.length); let ch; do { ch = A[Math.floor(r() * 64)]; } while (ch === code[p]); attempt('flip-char', code.slice(0, p) + ch + code.slice(p + 1), o); }
  for (let k = 0; k < 4; k++) { const p = Math.floor(r() * code.length); attempt('insert-char', code.slice(0, p) + A[Math.floor(r() * 64)] + code.slice(p), o); }
  attempt('append-junk', code + 'AAAA', o); attempt('non-base64', code.replace(/.$/, '!') + '%$#', o); attempt('doubled', code + code, o);
  const edit = (kind, f) => { const w = JSON.parse(JSON.stringify(v)); f(w); attempt(kind, enc(w), o); };
  edit('version:rules', w => { w[0] = w[0].replace(/^\d+\.\d+\.\d+/, '0.3.1'); }); edit('version:datahash', w => { w[0] = w[0] + 'x'; }); edit('version:number', w => { w[0] = 3; }); edit('version:null', w => { w[0] = null; });
  edit('seed+1', w => { w[1] = w[1] + 1; }); edit('seed:string', w => { w[1] = 'abc'; }); edit('seed:0', w => { w[1] = 0; }); edit('seed:float', w => { w[1] = w[1] + .5; });
  edit('mode-swapped', w => { w[2] = w[2] ? 0 : 1; });
  edit('year:string', w => { w[4] = 'abc'; }); edit('year:huge', w => { w[4] = 1e15; }); edit('year:neg', w => { w[4] = -500; }); edit('year:float', w => { w[4] = 2026.5; }); edit('year:object', w => { w[4] = { a: 1 }; });
  edit('country:unknown', w => { w[5] = 'ZZZ'; }); edit('country:number', w => { w[5] = 7; }); edit('country:proto', w => { w[5] = '__proto__'; });
  edit('quintile:9', w => { w[6] = 9; }); edit('quintile:-1', w => { w[6] = -1; }); edit('quintile:2.5', w => { w[6] = 2.5; }); edit('quintile:string', w => { w[6] = '3'; });
  edit('age-1', w => { w[7] = Math.max(0, w[7] - 1); }); edit('age+1', w => { w[7] = w[7] + 1; }); edit('age:116', w => { w[7] = 116; }); edit('age:string', w => { w[7] = '40'; }); edit('age:float', w => { w[7] = w[7] - .5; });
  edit('choices:drop-last', w => { w[8].pop(); }); edit('choices:extra', w => { w[8].push(0); }); edit('choices:one-changed', w => { if (w[8].length) { const p = Math.floor(r() * w[8].length); w[8][p] = w[8][p] ^ 2; } else w[8].push(1); }); edit('choices:auto-bit', w => { if (w[8].length) w[8][0] ^= 1; else w[8].push(1); }); edit('choices:401', w => { w[8] = Array(401).fill(0); }); edit('choices:strings', w => { w[8] = w[8].map(String); }); edit('choices:neg', w => { w[8] = w[8].map(() => -3); }); edit('choices:huge-index', w => { w[8] = w[8].map(() => 2e9); });
  edit('focus:unknown', w => { w[9] = w[9].map(x => [x[0], 'nonsense']); }); edit('focus:proto', w => { w[9] = [[0, '__proto__'], [5, 'constructor']]; }); edit('focus:not-pairs', w => { w[9] = [1, 2, 3]; }); edit('focus:nulls', w => { w[9] = [null, null]; }); edit('focus:huge', w => { w[9] = Array(50000).fill([1, 'work']); });
  edit('auto:garbage', w => { w[10] = [[0, 'yes'], null]; }); edit('theme:99', w => { w[12] = 99; }); edit('theme:string', w => { w[12] = 'x'; }); edit('theme:changed', w => { w[12] = w[12] === 3 ? 4 : 3; }); edit('gentle-flipped', w => { w[11] = w[11] ? 0 : 1; }); edit('era:1960', w => { w[13] = 1960; });
  edit('short-array', w => { w.length = 5; });
  attempt('json:object', enc({ 0: v[0] }), o); attempt('json:number', enc(5), o); attempt('json:string', enc('hello'), o); attempt('json:deep', enc([v[0], [[[[[[]]]]]]]), o);
}
for (const junk of ['', ' ', 'abc', null, undefined, 0, {}, [], '....', '🙂', 'W10', 'bnVsbA', 'e30', '-'.repeat(5000), 'A'.repeat(200000)]) attempt('junk-input', junk, { s: { history: [] }, toString: () => 'junk' });
fs.writeFileSync(path.join(__dirname, 'out', 't5-tamper-' + startS + '.json'), JSON.stringify({ st, problems: P }));
console.log('codes', st.codes, 'cases', st.cases); for (const k in st.byKind) { const K = st.byKind[k]; console.log(k.padEnd(22), 'n', K.n, 'null', K.null, 'same', K.same, 'otherLife', K.other, 'GARBAGE', K.garbage, 'THREW', K.threw, 'maxMs', K.slowMs); }
for (const k in P.ex) console.log('  ', k, P.n[k], '=>', P.ex[k][0].slice(0, 300));
