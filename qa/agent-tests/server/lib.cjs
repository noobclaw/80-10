'use strict';
// Shared helpers for the server/client agent tests. Nothing here touches assets/, server/ or tools/.
// Servers are only ever started on 127.0.0.1 with a temp DATA_DIR and a random high port.
const fs = require('fs'), os = require('os'), path = require('path'), http = require('http'), net = require('net'), { spawn } = require('child_process');
const candidates = [process.env.REPO, path.resolve(__dirname, '..', '..', '..'), '/home/claude/80-10'].filter(Boolean);
const ROOT = candidates.find(r => fs.existsSync(path.join(r, 'server', 'index.cjs')));
if (!ROOT) throw new Error('repo root not found; set REPO=/path/to/repo');
const SERVER = path.join(ROOT, 'server', 'index.cjs'), ENGINE = path.join(ROOT, 'assets', 'scripts', 'Engine.js');
const E = require(ENGINE); E.bindStorage({ getItem: () => null, setItem: () => { } });
const TAG = E.dataTag();
const tmpDir = (p = 'life-agent-') => fs.mkdtempSync(path.join(os.tmpdir(), p));
const randPort = () => 20000 + Math.floor(Math.random() * 20000);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const children = new Set();
process.on('exit', () => { for (const c of children) try { c.kill('SIGKILL'); } catch { } });

// Start a server. opts: {dir, port, env, file (alternative server file), nodeArgs}
function start(opts = {}) {
    const dir = opts.dir || tmpDir(), port = opts.port || randPort();
    return new Promise((res, rej) => {
        const p = spawn(opts.shellPrefix ? 'sh' : process.execPath, opts.shellPrefix ? ['-c', opts.shellPrefix + '; exec "$0" "$@"', process.execPath, opts.file || SERVER] : [...(opts.nodeArgs || []), opts.file || SERVER], { env: { ...process.env, PORT: String(port), HOST: '127.0.0.1', DATA_DIR: dir, ENGINE, ...(opts.env || {}) }, stdio: ['ignore', 'pipe', 'pipe'] });
        children.add(p);
        const h = { p, dir, port, base: `http://127.0.0.1:${port}`, file: path.join(dir, `lives-${TAG}.jsonl`), stderr: '', stdout: '', exited: null, t0: Date.now(), bootMs: null };
        p.stdout.on('data', d => { h.stdout += d; if (String(d).includes('life server')) { h.bootMs = Date.now() - h.t0; res(h); } });
        p.stderr.on('data', d => { h.stderr += d; });
        p.on('exit', (c, sig) => { h.exited = { code: c, sig }; children.delete(p); rej(new Error('server exited ' + c + ' ' + sig + ' ' + h.stderr.slice(0, 400))); });
        h.stop = (sig = 'SIGTERM') => new Promise(r => { if (h.exited) return r(); p.once('exit', () => r()); p.kill(sig); });
        h.rss = () => { try { return +/VmRSS:\s+(\d+)/.exec(fs.readFileSync(`/proc/${p.pid}/status`, 'utf8'))[1] / 1024; } catch { return null; } };
    });
}
// A patched copy of server/index.cjs in a temp dir (used ONLY for shortened rate-limit windows; always reported).
function patchedServer(replacements) {
    let src = fs.readFileSync(SERVER, 'utf8');
    for (const [from, to, all] of replacements) { if (!src.includes(from)) throw new Error('patch target missing: ' + from); src = all ? src.split(from).join(to) : src.replace(from, to); }
    const f = path.join(tmpDir('life-patched-'), 'index.cjs'); fs.writeFileSync(f, src); return f;
}
const agent = new http.Agent({ keepAlive: true, maxSockets: 256 });
// HTTP request with full control of the raw path and headers. Returns {status, headers, text, json, ms}.
function req(h, method, rawPath, body, headers = {}) {
    return new Promise(resolve => {
        const t0 = process.hrtime.bigint();
        const data = body == null ? null : Buffer.isBuffer(body) ? body : typeof body === 'string' ? Buffer.from(body) : Buffer.from(JSON.stringify(body));
        const r = http.request({ host: '127.0.0.1', port: h.port, method, path: rawPath, agent, headers: { ...(data ? { 'content-type': 'application/json', 'content-length': data.length } : {}), ...headers } }, res => {
            const parts = []; res.on('data', c => parts.push(c)); res.on('end', () => { const text = Buffer.concat(parts).toString('utf8'); let json = null; try { json = JSON.parse(text); } catch { } resolve({ status: res.statusCode, headers: res.headers, text, json, ms: Number(process.hrtime.bigint() - t0) / 1e6 }); });
            res.on('error', e => resolve({ status: 0, error: e.code || e.message, ms: Number(process.hrtime.bigint() - t0) / 1e6 }));
        });
        r.on('error', e => resolve({ status: 0, error: e.code || e.message, ms: Number(process.hrtime.bigint() - t0) / 1e6 }));
        if (data) r.write(data); r.end();
    });
}
// Raw socket: send bytes exactly as given, collect whatever comes back until close or timeout.
function raw(h, bytes, { timeout = 3000, keepOpen = false } = {}) {
    return new Promise(resolve => {
        const s = net.connect(h.port, '127.0.0.1'), parts = []; const t0 = Date.now();
        const fin = () => { s.destroy(); const text = Buffer.concat(parts).toString('utf8'); resolve({ text, status: +(/^HTTP\/1\.1 (\d+)/.exec(text) || [])[1] || 0, ms: Date.now() - t0 }); };
        s.on('connect', () => { s.write(bytes); if (!keepOpen) { } });
        s.on('data', c => { parts.push(c); }); s.on('end', fin); s.on('error', fin); s.on('close', fin); setTimeout(fin, timeout);
    });
}
// A finished life (auto, always picks choice 0 when a decision is pending).
function live(seed, mode = 'world', extra = {}) {
    const s = E.newPerson({ auto: true, seed, mode, ...extra }); s.mode = 'life';
    for (let i = 0; i < 400 && s.mode === 'life'; i++) { E.nextDecision(s); if (s.pending) E.choose(s, 0); }
    return s;
}
const code = (seed, mode, extra) => E.lifeCode(live(seed, mode, extra));
const b64 = { enc: t => Buffer.from(t, 'utf8').toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''), dec: t => Buffer.from(t.replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8') };
const decode = c => JSON.parse(b64.dec(c)), encode = v => b64.enc(typeof v === 'string' ? v : JSON.stringify(v));
// Result table collector.
function table(name) {
    const rows = [];
    const t = { rows, add(id, what, pass, evidence) { rows.push({ id, what, result: pass === true ? 'PASS' : pass === false ? 'FAIL' : String(pass), evidence: String(evidence) }); console.log(`${rows[rows.length - 1].result.padEnd(5)} ${id}  ${what}  — ${String(evidence).slice(0, 400)}`); },
        done() { const out = path.join(os.tmpdir(), `agent-test-${name}.json`); fs.writeFileSync(out, JSON.stringify(rows, null, 1)); console.log(`\n${name}: ${rows.filter(r => r.result === 'PASS').length} pass, ${rows.filter(r => r.result === 'FAIL').length} fail, ${rows.filter(r => !/PASS|FAIL/.test(r.result)).length} info → ${out}`); } };
    return t;
}
const stat = a => { const s = a.slice().sort((x, y) => x - y), q = p => s[Math.min(s.length - 1, Math.floor(p * s.length))]; return { n: s.length, min: +s[0].toFixed(2), median: +q(.5).toFixed(2), p95: +q(.95).toFixed(2), p99: +q(.99).toFixed(2), max: +s[s.length - 1].toFixed(2), mean: +(s.reduce((n, v) => n + v, 0) / s.length).toFixed(2) }; };
module.exports = { ROOT, SERVER, ENGINE, E, TAG, tmpDir, randPort, sleep, start, patchedServer, req, raw, live, code, decode, encode, b64, table, stat, fs, os, path };
