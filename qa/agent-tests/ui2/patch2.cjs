'use strict';
// Second adaptation step: decision buttons ignore taps in the first 450 ms after the dialog appears (new in this build),
// so the harness clock jumps 1 s ahead on every tap. Real elapsed time is kept in L.realNow().
const fs = require('fs'), path = require('path');
function patch(file, reps) { const p = path.join(__dirname, file); let s = fs.readFileSync(p, 'utf8'); for (const [a, b] of reps) { if (!s.includes(a)) throw new Error(file + ': no match ' + a.slice(0, 50)); s = s.split(a).join(b); } fs.writeFileSync(p, s); }
patch('lib.cjs', [
  ["function tapItem(it) { it.node.handlers['touch-end'].forEach(f => f()); }", "const realNow = Date.now.bind(Date); let skew = 0; Date.now = () => realNow() + skew;\nfunction tapItem(it, quick = false) { if (!quick) skew += 1000; it.node.handlers['touch-end'].forEach(f => f()); }"],
  ["checks, badText, BAD,", "checks, badText, BAD, realNow,"],
  ["const LATIN_OK = /US\\$|GDP|PPP|TapTap|V\\d|AI/g;", "const LATIN_OK = /US\\$|GDP|PPP|TapTap|V\\d|AI|World Bank|WDI/g;"],
]);
patch('play.cjs', [["Date.now()", "L.realNow()"]]); patch('crawl.cjs', [["Date.now()", "L.realNow()"]]);
console.log('patched 2');
