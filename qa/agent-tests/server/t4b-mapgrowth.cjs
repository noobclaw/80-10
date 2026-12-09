'use strict';
// T4b: memory / CPU growth of the hits, seen and flowered maps under many distinct addresses (REAL server file).
const L = require('./lib.cjs'), { req, E, fs } = L, T = L.table('t4b-mapgrowth');
const pool = async (n, conc, f) => { let i = 0; await Promise.all(Array.from({ length: conc }, async () => { while (i < n) { const k = i++; await f(k); } })); };
const firstLimit = async (max, f) => { for (let i = 1; i <= max; i++) { const r = await f(i); if (r.status === 429) return i; } return 0; };
(async () => {
    // ================= real file: map growth =================
    const B = { 'x-real-ip': '10.4.0.2' }; const hm = await L.start(); const mid = (await req(hm, 'POST', '/lives', { code: L.code(1) }, B)).json.id; global.gc && global.gc();
    await pool(2000, 64, k => req(hm, 'POST', '/now', { id: 'warm' + String(k).padStart(5, '0') }, { 'x-real-ip': 'w' + k })); const rss0 = hm.rss();
    const N = 40000, chunks = []; const t0 = Date.now();
    for (let c = 0; c < 4; c++) { const tc = Date.now(); await pool(N / 4, 96, k0 => { const k = c * N / 4 + k0; return req(hm, 'POST', '/now', { id: 'sess' + String(k).padStart(6, '0') }, { 'x-real-ip': '2001:db8::' + (k >> 16).toString(16) + ':' + (k & 65535).toString(16) }); }); chunks.push(`${(c + 1) * N / 4 / 1000}k: ${((N / 4) / (Date.now() - tc) * 1000).toFixed(0)} req/s`); }
    const rss1 = hm.rss(); const dt = Date.now() - t0;
    const lat = []; for (let i = 0; i < 30; i++) lat.push((await req(hm, 'POST', '/now', { id: 'probe12345' }, { 'x-real-ip': 'probe' })).ms); const onl = (await req(hm, 'POST', '/now', { id: 'probe12345' }, { 'x-real-ip': 'probe' })).json.online;
    T.add('L13', `hits + seen maps under ${N} distinct addresses (POST /now, one session id each)`, 'INFO', `rss ${rss0.toFixed(0)}→${rss1.toFixed(0)} MB = ${((rss1 - rss0) * 1048576 / N).toFixed(0)} B per address (2 map entries); throughput falls as the map fills (online() walks every entry on every call): ${chunks.join(', ')}; online now reports ${onl}; /now latency with ${onl} live sessions: median ${L.stat(lat).median}ms max ${L.stat(lat).max}ms → extrapolated ≈${(L.stat(lat).median * 200000 / onl).toFixed(1)}ms per /now at the 200,000 cap`);
    // flowered set
    const rssF0 = hm.rss(); const NF = 30000; await pool(NF, 96, k => req(hm, 'POST', '/lives/' + mid + '/flower', null, { 'x-real-ip': 'f' + k })); const fl = (await req(hm, 'GET', '/lives/' + mid, null, B)).json.flowers; const rssF1 = hm.rss();
    T.add('L14', `flowers from ${NF} distinct (spoofed) addresses on one life: all counted, each appended to the JSONL`, fl >= NF ? 'INFO' : true, `flowers=${fl}; rss ${rssF0.toFixed(0)}→${rssF1.toFixed(0)} MB (${((rssF1 - rssF0) * 1048576 / NF).toFixed(0)} B per flower: flowered set + hits entry); file grew to ${fs.statSync(hm.file).size} B (${fs.readFileSync(hm.file, 'utf8').split('\n').length - 1} lines)`);
    // long header values as map keys
    const rssK0 = hm.rss(); const NK = 3000, big = 'x'.repeat(14000); await pool(NK, 32, k => req(hm, 'GET', '/lives?limit=1', null, { 'x-real-ip': big + k })); await L.sleep(300); const rssK1 = hm.rss();
    T.add('L15', 'X-Real-IP value is used as a map key with no length or format check: 14 KB "addresses" are retained for ≥1 hour', (rssK1 - rssK0) > 30 ? 'FAIL' : 'INFO', `${NK} requests with a 14 KB X-Real-IP: rss ${rssK0.toFixed(0)}→${rssK1.toFixed(0)} MB = ${((rssK1 - rssK0) * 1024 / NK).toFixed(1)} KB retained per request; entries are only swept every 10 min once older than 1 h`);
    const alive = await req(hm, 'GET', '/health'); T.add('L16', 'server still healthy after map-growth tests', alive.status === 200, alive.text);
    await hm.stop(); T.done(); process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
