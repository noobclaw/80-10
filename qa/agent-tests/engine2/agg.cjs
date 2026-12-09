// node agg.cjs [groupRegex]  -> merges out/*.json by group (file name before the first dot)
const fs = require('fs'), { Agg } = require('./lib2.cjs'), G = {};
for (const f of fs.readdirSync(__dirname + '/out')) { if (!f.endsWith('.json') || f.startsWith('smoke')) continue; const j = JSON.parse(fs.readFileSync(__dirname + '/out/' + f)), g = f.split('.')[0]; (G[g] || (G[g] = new Agg())).merge(j.A); }
const re = process.argv[2] ? new RegExp(process.argv[2]) : /./, kre = process.argv[3] ? new RegExp(process.argv[3]) : /./;
for (const g of Object.keys(G).sort()) { if (!re.test(g)) continue; const A = G[g], N = A.n.lives;
  console.log(`\n== ${g}: lives ${N} meanAge ${(A.sum.age / N).toFixed(2)} meanLE ${(A.sum.le / A.n['lives with le']).toFixed(2)} M ${(A.sum['age_男'] / A.n['lives_男']).toFixed(1)} F ${(A.sum['age_女'] / A.n['lives_女']).toFixed(1)} mins ${JSON.stringify(A.min)}`);
  for (const k of Object.keys(A.n).sort()) { if (!kre.test(k)) continue; const flag = /^(INV|E-|R1|I8|NEW|D10)/.test(k) && !/^E-1[13] (civil|lives|admissions)/.test(k); console.log(`  ${k}: ${A.n[k]}` + (flag && A.ex[k] ? '   e.g. ' + A.ex[k].slice(0, process.argv[4] ? 3 : 1).join(' || ') : '')); } }
