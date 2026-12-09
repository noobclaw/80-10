'use strict';
// T2: can attacker-controlled strings reach stored data / other players' responses? JSONL injection,
// prototype pollution, regex DoS on route + code patterns, id/prefix collision, de-duplication bypass.
const L = require('./lib.cjs'), { req, raw, E, TAG, fs } = L, T = L.table('t2-injection'), crypto = require('crypto');
let ipn = 0; const fresh = () => ({ 'x-real-ip': '10.2.' + (++ipn >> 8) + '.' + (ipn & 255) });
const idOf = code => BigInt('0x' + crypto.createHash('sha256').update(code).digest('hex').slice(0, 16)).toString(36);
(async () => {
    const h = await L.start();
    const post = code => req(h, 'POST', '/lives', { code }, fresh());
    const lines = () => fs.readFileSync(h.file, 'utf8').split('\n').filter(Boolean);
    // honest life first
    const honest = L.code(3001); let r = await post(honest); const honestId = r.json.id;

    // ---- I01: free text through the "year" option (code slot 4) ----
    const AD = '加V信 abc_888 领红包 http://evil.example';
    let c = E.lifeCode(L.live(3002, 'world', { year: AD })); r = await post(c);
    let g = await req(h, 'GET', '/lives?limit=30', null, fresh()); let hit = g.json.list.find(e => e.id === (r.json || {}).id);
    T.add('I01', 'arbitrary attacker text stored and served to other players via code slot 4 (birth year)', r.status === 201 && hit && hit.year === AD ? 'FAIL' : true, `POST→${r.status}; GET /lives → year=${JSON.stringify(hit && hit.year)}; client shows e.year in the memorial list (LifeApp.ts:284) and result page (:405)`);
    // ---- I02: html / control characters / bidi in year ----
    const NASTY = '<img src=x onerror=alert(1)>‮\u0000 \r\n{"f":"' + honestId + '"}\n';
    c = E.lifeCode(L.live(3003, 'world', { year: NASTY })); r = await post(c); g = await req(h, 'GET', '/lives/' + r.json.id, null, fresh());
    T.add('I02', 'HTML, NUL, U+202E, U+2028 and CR/LF survive into the stored record and the API response', g.json && g.json.year === NASTY ? 'FAIL' : true, `POST→${r.status}; served year=${JSON.stringify(g.json && g.json.year).slice(0, 120)}`);
    // ---- I03: JSONL structure is not broken by the newline payload ----
    const before = lines(); await h.stop(); const h2 = await L.start({ dir: h.dir, port: h.port }); Object.assign(h, { p: h2.p, stop: h2.stop, rss: h2.rss });
    r = await req(h, 'GET', '/lives/' + honestId, null, fresh());
    T.add('I03', 'JSONL injection via embedded newline: one record stays one line (JSON.stringify escapes it); forged flower line is NOT created', before.length === 3 && before.every(l => { try { JSON.parse(l); return true; } catch { return false; } }) && r.json.flowers === 0, `${before.length} lines for 3 records; after restart flowers on the targeted life = ${r.json.flowers}`);
    // ---- I04: non-string types and max payload ----
    c = E.lifeCode(L.live(3004, 'world', { year: ['any', { json: 'structure' }, 1] })); r = await post(c); g = await req(h, 'GET', '/lives/' + (r.json || {}).id, null, fresh());
    T.add('I04', 'year may be an arbitrary JSON array (type confusion reaches other clients: e.year + e.age)', r.status === 201 ? 'FAIL' : true, `POST→${r.status}; served year=${JSON.stringify(g.json && g.json.year)}`);
    let lo = 0, hi = 3000; const fits = n => { const cc = E.lifeCode(L.live(15, 'world', { year: 'A'.repeat(n) })); return cc.length <= 4000 ? cc : null; };
    while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (fits(mid)) lo = mid; else hi = mid - 1; }
    r = await post(fits(lo)); T.add('I05', 'largest free-text payload that fits one accepted code', r.status === 201 ? 'FAIL' : true, `${lo} ASCII chars (~${Math.floor(lo / 3)} CJK chars) in year for a 64-year life; POST→${r.status}`);
    // ---- I06: quintile ----
    c = E.lifeCode(L.live(3006, 'world', { quintile: '任意文字 <b>' })); r = await post(c); g = await req(h, 'GET', '/lives/' + (r.json || {}).id, null, fresh());
    T.add('I06', 'arbitrary text / objects stored via code slot 6 (quintile)', r.status === 201 && g.json.quintile === '任意文字 <b>' ? 'FAIL' : true, `POST→${r.status}; served quintile=${JSON.stringify(g.json && g.json.quintile)} age=${g.json && g.json.age}`);
    const ages = []; for (let i = 0; i < 12; i++) { const s = L.live(3100 + i, 'world', { quintile: 6 }); const x = await post(E.lifeCode(s)); ages.push(x.status + ':' + s.age); }
    T.add('I07', 'quintile outside 1..5 disables mortality (WEALTH_RISK[q-1] undefined → NaN risk): every such life "replays" to 115 and is accepted', ages.every(a => a === '201:115') ? 'FAIL' : true, ages.join(' '));
    r = await req(h, 'GET', '/stats', null, fresh()); T.add('I08', '…which poisons /stats (mean age, top list) with impossible lives', 'INFO', `after 12 forged + ${r.json.lives - 12} other lives: meanAge=${r.json.meanAge}`);
    // ---- I09: other slots ----
    const base = L.decode(honest), variants = { 'trailing junk element': v => v.push('FREE TEXT '.repeat(20)), 'junk in focus list (age never reached)': v => v[9].push([999, 'FREE TEXT']), 'junk in auto list': v => v[10].push([999, { any: 'thing' }]), 'seed + 2^32': v => v[1] += 4294967296, 'seed as string': v => v[1] = String(v[1]), 'seed + 0.5': v => v[1] += .5, 'picks as floats': v => v[8] = v[8].map(n => n + .25), 'picks as strings': v => v[8] = v[8].map(String), 'picks as [n]': v => v[8] = v[8].map(n => [n]), 'era "__proto__"': v => v[13] = '__proto__', 'theme 0': v => v[12] = 0, 'JSON whitespace': null };
    const al = []; const aliasIds = new Set([honestId]);
    for (const [label, f] of Object.entries(variants)) { const v = JSON.parse(JSON.stringify(base)); let code; if (f) { f(v); code = L.encode(v); } else code = L.encode(JSON.stringify(base, null, 2)); const x = await post(code); al.push(`${label}→${x.status}${x.json && x.json.known ? ' known' : ''}`); if (x.status === 201) aliasIds.add(x.json.id); }
    g = await req(h, 'GET', '/lives/' + honestId, null, fresh()); const me = g.json; let same = 0; for (const id of aliasIds) { const x = await req(h, 'GET', '/lives/' + id, null, fresh()); if (x.json && x.json.name === me.name && x.json.age === me.age && x.json.headline === me.headline) same++; }
    T.add('I09', 'duplicate detection is by hash of the code TEXT, not of the life: one life can be stored under unlimited ids', aliasIds.size > 1 ? 'FAIL' : true, `${same} stored records are the identical life (${me.name}, ${me.age}); variants: ${al.join('; ')}`);
    T.add('I10', 'codes are stored verbatim and served by /lives/:id — trailing array elements are an arbitrary ~2.9 KB hidden payload per record', 'INFO', 'see "trailing junk element→201" above');
    // ---- I11: ids starting with now|stats|lives|health are unreachable ----
    let bad = null, tries = 0; for (let n = 0; n < 400000 && !bad; n++) { tries++; const v = base.slice(); v.push(n); const code = L.encode(v); if (/^(now|stats|lives|health)/.test(idOf(code))) bad = code; }
    if (bad) { r = await post(bad); const id = r.json.id; g = await req(h, 'GET', '/lives/' + id, null, fresh()); const f = await req(h, 'POST', '/lives/' + id + '/flower', null, fresh()); const l = await req(h, 'GET', '/lives?limit=1', null, fresh());
        T.add('I11', 'a life whose id starts with "now"/"stats"/"lives"/"health" is listed but can never be opened or flowered (prefix-strip regex eats the path)', g.status === 404 && f.status === 404 && l.json.list[0].id === id ? 'FAIL' : true, `id=${id} (found after ${tries} hash tries, natural rate ≈1/46,656); POST→${r.status}; listed first=${l.json.list[0].id === id}; GET /lives/${id}→${g.status}; flower→${f.status}`); }
    else T.add('I11', 'id prefix collision', 'INFO', 'no colliding id found in 400k tries');
    // ---- I12: prototype pollution ----
    const pp = [];
    for (const body of ['{"__proto__":{"code":"' + honest + '","polluted":1}}', '{"constructor":{"prototype":{"polluted":1}},"code":"x"}', '{"code":{"__proto__":{"toString":1}}}']) { const x = await req(h, 'POST', '/lives', body, fresh()); pp.push(x.status); }
    for (const payload of [['__proto__'], { __proto__: { polluted: 1 } }]) { const v = JSON.parse(JSON.stringify(base)); v[5] = '__proto__'; v[13] = 'constructor'; v.push(payload); E.replay(L.encode(JSON.stringify(v).replace('["__proto__"]', '{"__proto__":{"polluted":1}}'))); }
    E.replay(L.encode('{"__proto__":[],"length":14,"0":"' + TAG + '"}'));
    const x = await req(h, 'POST', '/now', '{"__proto__":{"id":"pollute99","born":"' + E.places()[0] + '"}}', fresh());
    r = await req(h, 'GET', '/lives?limit=1', null, fresh());
    T.add('I12', 'prototype pollution: __proto__/constructor keys in request bodies and inside codes have no effect', pp.every(s => s === 400) && ({}).polluted === undefined && !('polluted' in r.json) && x.json.recent.every(e => e.kind !== 'born'), `POST statuses ${pp.join(',')}; Object.prototype clean in-process after hostile E.replay(); /now with __proto__ body did not register a birth`);
    // ---- I13: regex DoS ----
    const timePath = async p => { let best = 1e9; for (let i = 0; i < 3; i++) { const t0 = process.hrtime.bigint(); await raw(h, `GET ${p} HTTP/1.1\r\nHost: x\r\nX-Real-IP: 10.3.0.${i}\r\nConnection: close\r\n\r\n`, { timeout: 20000 }); best = Math.min(best, Number(process.hrtime.bigint() - t0) / 1e6); } return best; };
    const rd = []; for (const n of [1000, 2000, 4000, 8000, 15000]) rd.push(`${n}: slashes ${(await timePath('/a' + '/'.repeat(n) + 'a')).toFixed(1)}ms vs letters ${(await timePath('/' + 'a'.repeat(n))).toFixed(1)}ms`);
    const worst = await timePath('/a' + '/'.repeat(15000) + 'a'); const t0b = Date.now(); const flood = await Promise.all(Array.from({ length: 30 }, () => raw(h, `GET /a${'/'.repeat(15000)}a HTTP/1.1\r\nHost: x\r\nConnection: close\r\n\r\n`, { timeout: 60000 }))); const hp = await req(h, 'GET', '/health'); rd.push(`30 such requests in parallel: /health answered after ${Date.now() - t0b}ms (statuses ${[...new Set(flood.map(f => f.status))].join(',')})`);
    T.add('I13', 'ReDoS: pathname.replace(/\\/+$/,"") is quadratic on a long run of slashes that is not at the end (/a////…///a; unauthenticated, any method, runs before any rate limit)', worst > 20 ? 'FAIL' : true, rd.join('; '));
    const rx = /^[A-Za-z0-9_-]{20,4000}$/, t = s => { const t0 = process.hrtime.bigint(); for (let i = 0; i < 200; i++) rx.test(s); return Number(process.hrtime.bigint() - t0) / 1e6 / 200; };
    const idrx = /^\/lives\/([a-z0-9]{6,20})\/flower$/, t2 = s => { const t0 = process.hrtime.bigint(); for (let i = 0; i < 200; i++) idrx.test(s); return Number(process.hrtime.bigint() - t0) / 1e6 / 200; };
    const strip = /^.*\/(?=lives|stats|health|now)/, t3 = s => { const t0 = process.hrtime.bigint(); for (let i = 0; i < 50; i++) s.replace(strip, '/'); return Number(process.hrtime.bigint() - t0) / 1e6 / 50; };
    T.add('I14', 'code pattern, id patterns and prefix-strip pattern are linear (checked in-process with worst-case inputs at the size limits)', t('A'.repeat(4000) + '!') < 1 && t('A'.repeat(5990)) < 1 && t2('/lives/' + 'a'.repeat(15000) + '/flowe') < 1 && t3('/l'.repeat(8000)) < 5 && t3('/'.repeat(16000)) < 5, `code 4000+"!" ${t('A'.repeat(4000) + '!').toFixed(4)}ms; code 5990 ${t('A'.repeat(5990)).toFixed(4)}ms; id 15000 ${t2('/lives/' + 'a'.repeat(15000) + '/flowe').toFixed(4)}ms; strip "/l"×8000 ${t3('/l'.repeat(8000)).toFixed(3)}ms; strip "/"×16000 ${t3('/'.repeat(16000)).toFixed(3)}ms`);
    // ---- I15: nothing from query/header is reflected ----
    r = await req(h, 'GET', '/lives?tag=' + encodeURIComponent('<script>alert(1)</script>') + '&game=' + encodeURIComponent('"><x>'), null, { 'x-real-ip': '<ip-xss>', origin: 'https://<o>' });
    T.add('I15', 'query params, X-Real-IP and Origin are never reflected in a response body', !/<script>|<x>|<ip-xss>|<o>/.test(r.text) && !/<o>/.test(JSON.stringify(r.headers)), `${r.status} ${r.text}`);
    // ---- I16: tampered code still rejected (sanity, different angle than check-server) ----
    const tv = JSON.parse(JSON.stringify(base)); tv[7] += 5; const t1 = await post(L.encode(tv)); const tw = JSON.parse(JSON.stringify(base)); tw[8][0] ^= 2; const t2r = await post(L.encode(tw)); const tx = JSON.parse(JSON.stringify(base)); tx[0] = '0.0.0.old'; const t3r = await post(L.encode(tx));
    T.add('I16', 'changing age, a choice, or the rules tag makes the code unreplayable', t1.status === 422 && t2r.status === 422 && t3r.status === 422, `age+5→${t1.status}; choice flipped→${t2r.status}; other tag→${t3r.status} ${t3r.text}`);
    fs.writeFileSync(L.path.join(L.os.tmpdir(), 'agent-test-t2-sample.jsonl'), fs.readFileSync(h.file));
    await h.stop(); T.done(); process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
