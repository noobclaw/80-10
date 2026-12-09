// node run.cjs <name> <mode> <country|-> <n> <seedBase> [variant=mix|auto|step|next] [gentle=0|1] [theme=-|0..6|rot] [replay=1]
const { Agg, runLife } = require('./lib2.cjs'), fs = require('fs');
const [name, mode, country, n, base, variant = 'mix', gentle = '0', theme = '-', replay = '1'] = process.argv.slice(2);
const A = new Agg(), t0 = Date.now();
for (let i = 0; i < +n; i++) {
  const o = { seed: ((+base + i * 7919) >>> 0) || 1, mode, v: variant === 'mix' ? ['auto', 'step', 'auto', 'next'][i % 4] : variant };
  if (country !== '-') o.country = country; if (gentle === '1') o.gentle = true; if (theme !== '-') o.theme = theme === 'rot' ? i % 7 : +theme;
  runLife(o, A, { replay: replay === '1' });
}
fs.writeFileSync(__dirname + '/out/' + name + '.json', JSON.stringify({ name, args: process.argv.slice(2), A }));
console.log(name, 'lives', A.n.lives, 'meanAge', (A.sum.age / A.n.lives).toFixed(2), 'meanLE', (A.sum.le / A.n['lives with le']).toFixed(2), 'ms', Date.now() - t0, 'keys', Object.keys(A.n).filter(k => /^(INV|E-|R1|I8|NEW|D10 )/.test(k) && !/^E-1[13] (civil|lives|admissions)/.test(k)).map(k => k + '=' + A.n[k]).join('; '));
