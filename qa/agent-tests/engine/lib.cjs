// Shared helpers for the agent-written engine tests. Real Data.js, no mocks.
const path = require('path');
const root = path.resolve(__dirname, '../../..');
const E = require(root + '/assets/scripts/Engine.js');
const D = require(root + '/assets/scripts/Data.js');
const mem = {};
const store = { getItem: k => (k in mem ? mem[k] : null), setItem: (k, v) => { mem[k] = String(v); } };
const nullStore = { getItem: () => null, setItem: () => {} };
E.bindStorage(nullStore);
// small deterministic PRNG for the *tester's* choices (independent of the engine's seed)
function rng(seed) { let x = (seed >>> 0) || 1; return () => { x ^= x << 13; x >>>= 0; x ^= x >>> 17; x ^= x << 5; x >>>= 0; return x / 4294967296; }; }
const BAD_TEXT = /undefined|NaN|null|\[object|Infinity|[UR]:/;
// advance exactly one year (or stop at a pending decision). returns years advanced
function stepYear(s) { const a = s.age; E.advance(s, s.yearSec * 1000 / s.speed * (1 - s.part) + 1e-6); return s.age - a; }
class Tally {
  constructor() { this.n = {}; this.ex = {}; }
  hit(k, example) { this.n[k] = (this.n[k] || 0) + 1; if (example !== undefined) { (this.ex[k] = this.ex[k] || []); if (this.ex[k].length < 4) this.ex[k].push(example); } }
  merge(o) { for (const k in o.n) { this.n[k] = (this.n[k] || 0) + o.n[k]; } for (const k in o.ex) { this.ex[k] = (this.ex[k] || []).concat(o.ex[k]).slice(0, 4); } }
}
const optTag = o => JSON.stringify(o);
module.exports = { E, D, root, mem, store, nullStore, rng, BAD_TEXT, stepYear, Tally, optTag };
