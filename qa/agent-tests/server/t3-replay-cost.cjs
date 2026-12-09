'use strict';
// T3: replay cost as a DoS vector. Timing of POST /lives over 200 valid codes, crafted-but-valid codes,
// event-loop blocking under a burst, and how the per-IP submit limit behaves with / without X-Real-IP.
const L = require('./lib.cjs'), { req, E, TAG, fs } = L, T = L.table('t3-replay-cost');
const ms = f => { const t0 = process.hrtime.bigint(); const v = f(); return [Number(process.hrtime.bigint() - t0) / 1e6, v]; };
let ipn = 0; const fresh = () => ({ 'x-real-ip': '10.3.' + (++ipn >> 8) + '.' + (ipn & 255) });
(async () => {
    const h = await L.start();
    // ---- 200 valid codes ----
    const codes = [], gen = []; for (let i = 0; i < 200; i++) { const [t, c] = ms(() => L.code(50000 + i * 17, i % 2 ? 'china' : 'world')); gen.push(t); codes.push(c); }
    const lens = codes.map(c => c.length);
    const lat = [], st = new Set(); for (const c of codes) { const r = await req(h, 'POST', '/lives', { code: c }, fresh()); lat.push(r.ms); st.add(r.status); }
    const S = L.stat(lat); T.add('P01', 'POST /lives latency over 200 distinct valid codes, sequential, keep-alive, loopback (includes JSON, sha256, replay, summary, write)', [...st].join() === '201', `ms min ${S.min} / median ${S.median} / p95 ${S.p95} / max ${S.max} / mean ${S.mean}; code length ${Math.min(...lens)}–${Math.max(...lens)} chars`);
    // in-process breakdown (same engine file, this process)
    const rp = [], sm = []; for (const c of codes) { const [t, s] = ms(() => E.replay(c)); rp.push(t); sm.push(ms(() => { const m = E.summary(s), b = E.biography(s); return [m, b]; })[0]); }
    const R = L.stat(rp), M = L.stat(sm); T.add('P02', 'in-process breakdown for the same 200 codes (warm JIT)', true, `E.replay ms min ${R.min} / median ${R.median} / p95 ${R.p95} / max ${R.max}; summary+biography ms min ${M.min} / median ${M.median} / max ${M.max}`);
    const dup = []; for (const c of codes.slice(0, 50)) dup.push((await req(h, 'POST', '/lives', { code: c }, fresh())).ms); const D = L.stat(dup);
    T.add('P03', 'known code (duplicate) short-circuits before replay', D.median < S.median, `ms min ${D.min} / median ${D.median} / max ${D.max}`);
    // ---- rejected codes cost the same as accepted ones ----
    const late = codes.slice(0, 50).map(c => { const v = L.decode(c); v[8].push(0); return L.encode(v); }); const lt = []; const ls = new Set(); for (const c of late) { const r = await req(h, 'POST', '/lives', { code: c }, fresh()); lt.push(r.ms); ls.add(r.status); } const LS = L.stat(lt);
    T.add('P04', 'a code that only fails at the very end (one surplus choice) costs a full replay and leaves no trace', [...ls].join() === '422' ? 'INFO' : false, `422 ×50: ms min ${LS.min} / median ${LS.median} / max ${LS.max} — replay CPU can be burned forever without creating records`);
    // ---- crafted but valid: longest possible lives (immortal via quintile 6) ----
    const imm = []; let slowest = { t: 0 }; for (let i = 0; i < 150; i++) { const s = L.live(70000 + i, i % 2 ? 'china' : 'world', { quintile: 6 }); const c = E.lifeCode(s); const [t, r] = ms(() => E.replay(c)); imm.push(t); if (t > slowest.t) slowest = { t, c, age: s.age, picks: s.trail.p.length, len: c.length, ok: !!r }; }
    const IM = L.stat(imm); const sr = await req(h, 'POST', '/lives', { code: slowest.c }, fresh());
    T.add('P05', 'worst "valid" case found: 115-year lives (quintile=6 trick), 150 samples', IM.max < 100, `E.replay ms min ${IM.min} / median ${IM.median} / max ${IM.max}; slowest: age ${slowest.age}, ${slowest.picks} picks, ${slowest.len} chars → POST ${sr.status} in ${sr.ms.toFixed(1)}ms`);
    // ---- crafted: structure abuse inside the 4000-char budget ----
    const base = L.decode(codes[0]), mk = f => { const v = JSON.parse(JSON.stringify(base)); f(v); return v; };
    const fill = (n, x) => Array.from({ length: n }, () => x);
    const crafted = {
        'p = 400 × 0': mk(v => v[8] = fill(400, 0)), 'p = 400 × 1 (all "auto")': mk(v => v[8] = fill(400, 1)), 'p = 401 items': mk(v => v[8] = fill(401, 0)), 'p = 330 × 1e308': mk(v => { v[8] = fill(330, 1e308); v[9] = []; v[10] = []; }), 'p = 330 nested [[[]]]': mk(v => { v[8] = fill(330, [[[]]]); v[9] = []; v[10] = []; }),
        'f = 440 × [0,0]': mk(v => { v[9] = fill(440, [0, 0]); v[10] = []; v[8] = []; }), 'a = 440 × [0,1]': mk(v => { v[10] = fill(440, [0, 1]); v[9] = []; v[8] = []; }), 'f = 440 × [n,"x"] ascending ages': mk(v => { v[9] = Array.from({ length: 300 }, (_, i) => [i % 116, 0]); v[10] = []; }), 'f sparse-looking [[1e9,"x"]]': mk(v => v[9] = [[1e9, 'x']]),
        'age 116, no picks': mk(v => { v[7] = 116; v[8] = []; }), 'age 1e308': mk(v => v[7] = 1e308), 'age -0': mk(v => v[7] = -0), 'age 0.5': mk(v => v[7] = .5),
        'seed 1e308': mk(v => v[1] = 1e308), 'seed -1': mk(v => v[1] = -1), 'seed 0 (server picks Math.random)': mk(v => v[1] = 0), 'year 1e308': mk(v => v[4] = 1e308), 'year 2600-char string': mk(v => v[4] = 'y'.repeat(2500)),
        'theme 1e308': mk(v => v[12] = 1e308), 'era huge': mk(v => v[13] = 1e308), 'country number': mk(v => v[5] = 12345), 'country array': mk(v => v[5] = ['CHN']),
    };
    const rawCrafted = { 'nesting depth 2900 "["': '['.repeat(2900) + ']'.repeat(0), 'balanced nesting depth 1450': '['.repeat(1450) + ']'.repeat(1450), 'tag then 1400-deep slot': JSON.stringify([TAG, 1, 0, 0, 2026, null, null, 50, [], [], []]).slice(0, -1) + ',' + '['.repeat(1300) + ']'.repeat(1300) + ']', 'number 1e9999 / -1e9999': JSON.stringify(base).replace(/^\["[^"]+",\d+/, m => m.replace(/\d+$/, '1e9999')), '2900 digits number': '[' + '9'.repeat(2900) + ']', 'string of 2900 \\u0000 escapes': '["' + '\\u0000'.repeat(480) + '"]', 'object instead of array': '{"0":"' + TAG + '","length":14}' };
    const cr = []; let worst = 0, worstName = '';
    for (const [name, v] of [...Object.entries(crafted).map(([k, v]) => [k, JSON.stringify(v)]), ...Object.entries(rawCrafted)]) {
        const code = L.encode(v); if (code.length > 4000) { cr.push(`${name}: too long (${code.length})`); continue; }
        const rssBefore = h.rss(); const r = await req(h, 'POST', '/lives', { code }, fresh()); const [t] = ms(() => { try { E.replay(code); } catch (e) { return 'THROW ' + e.message; } });
        if (r.ms > worst) { worst = r.ms; worstName = name; } cr.push(`${name}→${r.status} ${r.ms.toFixed(1)}ms (replay ${t.toFixed(2)}ms, Δrss ${(h.rss() - rssBefore).toFixed(1)}MB)`);
    }
    const hl = await req(h, 'GET', '/health');
    T.add('P06', 'crafted, syntactically valid codes (huge/nested arrays, huge numbers, deep nesting): none makes replay long or memory-hungry', worst < 100 && hl.status === 200, `worst ${worst.toFixed(1)}ms (${worstName}); ` + cr.join('; '));
    const s0 = await req(h, 'POST', '/lives', { code: L.encode(crafted['seed 0 (server picks Math.random)']) }, fresh());
    T.add('P07', 'seed 0 makes the server fall back to Math.random(): replay is non-deterministic, practically always 422', s0.status === 422, `status ${s0.status}`);
    // ---- random fuzz for slow paths (in-process) ----
    let fz = 0, fzMax = 0, fzThrow = 0, fzOk = 0; const rnd = (() => { let x = 12345; return () => (x = (x * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff; })(); const junk = [0, 1, -1, 1e308, null, true, 'x', '', [], {}, [[]], '__proto__', 2 ** 31, 2 ** 32, .5, 'CHN', 116];
    const tEnd = Date.now() + 12000; while (Date.now() < tEnd) { const v = JSON.parse(JSON.stringify(L.decode(codes[Math.floor(rnd() * codes.length)]))); const k = 1 + Math.floor(rnd() * 3); for (let i = 0; i < k; i++) { const slot = 1 + Math.floor(rnd() * 13); const j = JSON.parse(JSON.stringify(junk[Math.floor(rnd() * junk.length)])); if (Array.isArray(v[slot]) && rnd() < .6) v[slot][Math.floor(rnd() * (v[slot].length + 1))] = j; else v[slot] = j; } const code = L.encode(v); let r; const t0 = process.hrtime.bigint(); try { r = E.replay(code); } catch { fzThrow++; } const t = Number(process.hrtime.bigint() - t0) / 1e6; fz++; if (r) fzOk++; if (t > fzMax) fzMax = t; }
    T.add('P08', 'mutation fuzz of valid codes against E.replay (12 s): never throws, never slow', fzThrow === 0 && fzMax < 100, `${fz} mutants, ${fzOk} still replay, ${fzThrow} uncaught throws, slowest ${fzMax.toFixed(1)}ms`);
    // ---- memory per replay ----
    const r0 = h.rss(); const more = []; for (let i = 0; i < 300; i++) more.push(L.code(90000 + i * 3)); for (const c of more) await req(h, 'POST', '/lives', { code: c }, fresh()); const r1 = h.rss(); const sz = fs.statSync(h.file).size, n = (await req(h, 'GET', '/health')).json.lives;
    T.add('P09', 'server memory and disk per stored life', true, `rss ${r0.toFixed(0)}→${r1.toFixed(0)} MB over 300 more lives; file ${sz} B for ${n} lives = ${(sz / n).toFixed(0)} B/life on disk`);
    await h.stop();

    // ---- event-loop blocking under a burst (spoofed X-Real-IP → limiter never triggers) ----
    const h2 = await L.start(); const burst = []; for (let i = 0; i < 400; i++) burst.push(L.code(120000 + i * 5, i % 2 ? 'china' : 'world'));
    const probe = []; let stop = false; const prober = (async () => { while (!stop) { const r = await req(h2, 'GET', '/health'); probe.push(r.ms); await L.sleep(5); } })();
    await L.sleep(100); const idle = L.stat(probe.slice()); probe.length = 0;
    const tB = Date.now(); const res = await Promise.all(burst.map((c, i) => req(h2, 'POST', '/lives', { code: c }, { 'x-real-ip': '172.16.' + (i >> 8) + '.' + (i & 255) }))); const wall = Date.now() - tB; stop = true; await prober;
    const PB = L.stat(probe.length ? probe : [wall]); const ok = res.filter(r => r.status === 201).length;
    T.add('P10', '400 parallel valid submits, each with a different (spoofed) X-Real-IP: limiter never fires, whole process is busy for the duration', ok === 400 ? 'FAIL' : 'INFO', `${ok}/400 accepted in ${wall}ms = ${(400 / wall * 1000).toFixed(0)} replays/s ceiling on one core; /health latency during burst: median ${PB.median}ms, max ${PB.max}ms (idle: median ${idle.median}ms, max ${idle.max}ms); ${probe.length} probes completed`);
    // sustained: how many req/s keep the loop saturated?
    T.add('P11', 'requests/second needed to pin this process’s core with late-failing 422 codes', 'INFO', `≈ ${(1000 / LS.median).toFixed(0)} req/s (1000 / median ${LS.median} ms); with a working per-IP limit one address is capped at 40/h = ${(40 * LS.median / 1000).toFixed(2)} s of CPU per hour`);
    await h2.stop();

    // ---- limiter vs X-Real-IP ----
    const h3 = await L.start(); let first429 = 0; for (let i = 1; i <= 45 && !first429; i++) { const r = await req(h3, 'POST', '/lives', { code: 'A'.repeat(30) }); if (r.status === 429) first429 = i; }
    const other = await req(h3, 'POST', '/lives', { code: L.code(777) });
    T.add('P12', 'NO X-Real-IP header (nginx line missing): every player is 127.0.0.1 → one shared bucket; 40 junk posts lock out ALL submissions for an hour', first429 === 41 && other.status === 429 ? 'FAIL' : true, `first 429 at request #${first429}; a different player's valid submit afterwards → ${other.status}`);
    const spoof = await req(h3, 'POST', '/lives', { code: L.code(777) }, { 'x-real-ip': '8.8.8.8' });
    T.add('P13', 'X-Real-IP is trusted blindly: a client-chosen value gets a fresh bucket (bypass whenever the header is not overwritten by the proxy)', spoof.status === 201 ? 'FAIL' : true, `same socket, header X-Real-IP: 8.8.8.8 → ${spoof.status}`);
    const fwd = await req(h3, 'POST', '/lives', { code: L.code(778) }, { 'x-forwarded-for': '9.9.9.9' });
    T.add('P14', 'X-Forwarded-For is ignored (only X-Real-IP is read)', fwd.status === 429, `→ ${fwd.status}`);
    let junk429 = 0; for (let i = 0; i < 40; i++) await req(h3, 'POST', '/lives', '{bad json', { 'x-real-ip': '7.7.7.7' }); const v = await req(h3, 'POST', '/lives', { code: L.code(779) }, { 'x-real-ip': '7.7.7.7' });
    T.add('P15', 'the limiter counts requests before validation: 40 malformed posts consume the hourly budget of everyone behind the same NAT address', v.status === 429 ? 'INFO' : true, `valid submit after 40 invalid-JSON posts from the same address → ${v.status}`);
    const t429 = []; for (let i = 0; i < 200; i++) t429.push((await req(h3, 'POST', '/lives', { code: L.code(779) }, { 'x-real-ip': '7.7.7.7' })).ms);
    T.add('P16', 'a limited (429) submit is cheap: no body read, no replay', L.stat(t429).median < 2, `429 latency median ${L.stat(t429).median}ms, max ${L.stat(t429).max}ms`);
    await h3.stop(); T.done(); process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
