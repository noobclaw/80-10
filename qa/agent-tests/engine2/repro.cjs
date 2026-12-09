// node repro.cjs '<tag json printed in the report>' [grep]   -> prints the life (oldest first) and summary.jobs
const { Agg, runLife, E } = require('./lib2.cjs');
const o = JSON.parse(process.argv[2]), A = new Agg(), s = runLife(o, A, { replay: true });
for (const h of s.history.slice().reverse()) if (!process.argv[3] || new RegExp(process.argv[3]).test(h.text)) console.log(h.age, h.text);
console.log('jobs', JSON.stringify(E.summary(s).jobs), 'cause', s.cause, 'age', s.age, '\nhits', JSON.stringify(Object.keys(A.ex)));
