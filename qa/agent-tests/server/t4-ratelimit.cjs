'use strict';
// T4: every limiter triggers at its documented threshold (REAL server file); window reset (PATCHED COPY with
// 3 s / 2 s windows — clearly marked); memory growth of the hits / seen / flowered maps under many addresses.
const L = require('./lib.cjs'), { req, E, fs } = L, T = L.table('t4-ratelimit');
const pool = async (n, conc, f) => { let i = 0; await Promise.all(Array.from({ length: conc }, async () => { while (i < n) { const k = i++; await f(k); } })); };
const firstLimit = async (max, f) => { for (let i = 1; i <= max; i++) { const r = await f(i); if (r.status === 429) return i; } return 0; };
(async () => {
    // ================= real file: thresholds =================
    const h = await L.start(); const A = { 'x-real-ip': '10.4.0.1' }, B = { 'x-real-ip': '10.4.0.2' };
    const c1 = L.code(1), id = (await req(h, 'POST', '/lives', { code: c1 }, B)).json.id;
    let n = await firstLimit(50, () => req(h, 'POST', '/lives', { code: c1 }, A));
    T.add('L01', 'submit limiter: 40/hour/address (known codes count too)', n === 41, `first 429 at #${n}`);
    let r = await req(h, 'POST', '/lives', { code: c1 }, B); T.add('L02', 'another address is unaffected', r.status === 200, String(r.status));
    n = await firstLimit(300, i => req(h, 'GET', ['/lives', '/stats', '/lives/' + id, '/lives/random', '/nope'][i % 5], null, A));
    T.add('L03', 'read limiter: 240/minute/address shared by /lives, /stats, /lives/:id, /lives/random and 404s', n === 241, `first 429 at #${n}`);
    r = await req(h, 'GET', '/health', null, A); const o = await req(h, 'OPTIONS', '/lives', null, A); const p404 = await req(h, 'POST', '/nope', {}, A); const pf404 = await req(h, 'POST', '/lives/zzzzzzzz/flower', null, A);
    T.add('L04', 'not limited at all: GET /health, OPTIONS *, POST to unknown paths, flower on unknown ids', 'INFO', `while read-limited: /health→${r.status}; OPTIONS→${o.status}; POST /nope→${p404.status}; POST /lives/zzzzzzzz/flower→${pf404.status}`);
    n = await firstLimit(130, () => req(h, 'POST', '/lives/' + id + '/flower', null, A));
    T.add('L05', 'flower limiter: 120/hour/address', n === 121, `first 429 at #${n}`);
    n = await firstLimit(130, () => req(h, 'POST', '/now', { id: 'abc123xyz' }, A));
    T.add('L06', '/now limiter: 120/minute/address', n === 121, `first 429 at #${n}`);
    const place = E.places(), C = { 'x-real-ip': '10.4.0.3' }; let births = 0; for (let i = 0; i < 40; i++) { const x = await req(h, 'POST', '/now', { id: 'abc123xyz', born: place[i] }, C); if (x.json.recent[0] && x.json.recent[0].place === place[i]) births++; }
    T.add('L07', 'birth-event limiter: 30/hour/address (silently dropped afterwards, no 429)', births === 30, `${births} of 40 births reached the feed`);
    r = await req(h, 'POST', '/now', { id: 'abc123xyz' }, B); T.add('L08', 'one address can own the whole "recent" ticker (5 shown, 20 kept, 30 births/hour allowed)', r.json.recent.every(e => e.kind === 'born') ? 'INFO' : true, r.json.recent.map(e => e.kind + ':' + e.place).join(', '));
    // online inflation from one address
    const D = { 'x-real-ip': '10.4.0.4' }; let online = 0; for (let i = 0; i < 119; i++) online = (await req(h, 'POST', '/now', { id: 'fake' + String(i).padStart(4, '0') }, D)).json.online;
    T.add('L09', '"online" counts (session id × address) pairs; ids are client-chosen → one address can add 120 fake sessions per minute (≈600 standing)', online >= 119 ? 'INFO' : true, `online=${online} after 119 requests from one address`);
    // flowers: memory of who flowered is process-local
    const F = { 'x-real-ip': '10.4.0.9' }; const f1 = (await req(h, 'POST', '/lives/' + id + '/flower', null, F)).json.flowers; const f2 = (await req(h, 'POST', '/lives/' + id + '/flower', null, F)).json.flowers;
    await h.stop(); const hb = await L.start({ dir: h.dir }); const f3 = (await req(hb, 'POST', '/lives/' + id + '/flower', null, F)).json.flowers;
    T.add('L10', 'one flower per address per life only holds until restart (the "who flowered" set is in memory, the count is on disk)', f1 === f2 && f3 === f2 + 1 ? 'INFO' : true, `before restart ${f1},${f2}; same address after restart → ${f3}`);
    await hb.stop();

    // ================= PATCHED COPY: window reset =================
    const patched = L.patchedServer([["limited(ip, 'w', 40, 3600e3)", "limited(ip, 'w', 40, 3e3)"], ["limited(ip, 'f', 120, 3600e3)", "limited(ip, 'f', 120, 3e3)"], ["limited(ip, 'b', 30, 3600e3)", "limited(ip, 'b', 30, 3e3)"], ["limited(ip, 'r', 240, 60e3)", "limited(ip, 'r', 240, 2e3)"], ["limited(ip, 'n', 120, 60e3)", "limited(ip, 'n', 120, 2e3)"], ["require(process.env.ENGINE || path.join(__dirname, '..', 'assets', 'scripts', 'Engine.js'))", 'require(process.env.ENGINE)']]);
    const hp = await L.start({ file: patched }); const pid = (await req(hp, 'POST', '/lives', { code: c1 }, B)).json.id;
    const w1 = await firstLimit(50, () => req(hp, 'POST', '/lives', { code: c1 }, A)), r1 = await firstLimit(300, () => req(hp, 'GET', '/lives', null, A)), fl1 = await firstLimit(130, () => req(hp, 'POST', '/lives/' + pid + '/flower', null, A)), n1 = await firstLimit(130, () => req(hp, 'POST', '/now', { id: 'abc123xyz' }, A));
    const still = [(await req(hp, 'POST', '/lives', { code: c1 }, A)).status, (await req(hp, 'GET', '/lives', null, A)).status, (await req(hp, 'POST', '/lives/' + pid + '/flower', null, A)).status, (await req(hp, 'POST', '/now', { id: 'abc123xyz' }, A)).status];
    await L.sleep(3300);
    const after = [(await req(hp, 'POST', '/lives', { code: c1 }, A)).status, (await req(hp, 'GET', '/lives', null, A)).status, (await req(hp, 'POST', '/lives/' + pid + '/flower', null, A)).status, (await req(hp, 'POST', '/now', { id: 'abc123xyz' }, A)).status];
    T.add('L11', '[PATCHED COPY: windows 3600 s→3 s, 60 s→2 s] all four limiters trip at 41/241/121/121, stay tripped, and reset after the window', w1 === 41 && r1 === 241 && fl1 === 121 && n1 === 121 && still.every(s => s === 429) && after.every(s => s === 200), `trip at ${w1}/${r1}/${fl1}/${n1}; during window ${still.join(',')}; after window ${after.join(',')}`);
    // fixed window: burst of 2×max across the boundary
    const G = { 'x-real-ip': '10.4.0.7' }; let okc = 0; await req(hp, 'POST', '/lives', { code: 'A'.repeat(30) }, G); await L.sleep(2700); for (let i = 0; i < 39; i++) if ((await req(hp, 'POST', '/lives', { code: 'A'.repeat(30) }, G)).status !== 429) okc++; await L.sleep(400); for (let i = 0; i < 40; i++) if ((await req(hp, 'POST', '/lives', { code: 'A'.repeat(30) }, G)).status !== 429) okc++;
    T.add('L12', '[PATCHED COPY] fixed window anchored at the first hit: 79 submits pass within ~0.5 s around the boundary (2× the nominal rate)', okc >= 79 ? 'INFO' : true, `${okc + 1} of 80 not limited`);
    await hp.stop();

    T.done(); process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
