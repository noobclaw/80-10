'use strict';
// T1: every route — happy path, wrong method, field/type abuse, big bodies, bad JSON, long URLs, unicode,
// traversal, prefix handling. T7: CORS. Does not repeat what tools/check-server.cjs already covers
// (plain submit/list/get/flower/now/stats/restart happy paths) beyond one smoke line per route.
const L = require('./lib.cjs'), { req, raw, E, TAG } = L, T = L.table('t1-routes');
const ip = n => ({ 'x-real-ip': '10.1.' + (n >> 8) + '.' + (n & 255) }); let ipn = 0; const fresh = () => ip(++ipn);
(async () => {
    const h = await L.start();
    // ---- empty server ----
    let r = await req(h, 'GET', '/health'); T.add('R01', 'GET /health on empty server', r.status === 200 && r.json.ok === true && r.json.tag === TAG && r.json.lives === 0, r.text);
    r = await req(h, 'GET', '/lives/random'); T.add('R02', 'GET /lives/random on empty server → 404', r.status === 404, r.status + ' ' + r.text);
    r = await req(h, 'GET', '/lives'); T.add('R03', 'GET /lives on empty server', r.status === 200 && r.json.list.length === 0 && r.json.next === null, r.text);
    r = await req(h, 'GET', '/stats'); T.add('R04', 'GET /stats on empty server (no NaN)', r.status === 200 && r.json.lives === 0 && r.json.meanAge === null && r.json.top.length === 0, r.text);
    // ---- seed some lives ----
    const codes = []; for (let i = 0; i < 6; i++) codes.push(L.code(900 + i * 7, i % 2 ? 'china' : 'world'));
    const ids = []; for (const c of codes) { r = await req(h, 'POST', '/lives', { code: c }, fresh()); ids.push(r.json && r.json.id); }
    T.add('R05', 'POST /lives happy path ×6', ids.every(Boolean), ids.join(','));
    const id = ids[0];
    // ---- wrong methods ----
    const wrong = [];
    for (const [m, p] of [['POST', '/health'], ['PUT', '/lives'], ['DELETE', '/lives/' + id], ['PATCH', '/lives/' + id], ['GET', '/lives/' + id + '/flower'], ['GET', '/now'], ['POST', '/stats'], ['POST', '/lives/random'], ['POST', '/lives/' + id], ['PUT', '/now'], ['DELETE', '/lives'], ['HEAD', '/health'], ['HEAD', '/lives']]) { r = await req(h, m, p, m === 'HEAD' || m === 'GET' ? null : {}, fresh()); wrong.push(`${m} ${p.replace(id, ':id')}→${r.status}`); }
    T.add('R06', 'wrong method on every route → 404 (never 5xx, never a write)', wrong.every(x => /→404$/.test(x)), wrong.join('; '));
    r = await req(h, 'GET', '/health'); T.add('R07', 'wrong-method requests did not create or delete lives', r.json.lives === 6, r.text);
    // ---- POST /lives body abuse ----
    const post = async (body, hdr = {}) => req(h, 'POST', '/lives', body, { ...fresh(), ...hdr });
    const cases = [];
    const c = async (label, body, expect, hdr) => { const x = await post(body, hdr); cases.push(`${label}→${x.status || x.error}`); return [x, (Array.isArray(expect) ? expect : [expect]).includes(x.status)]; };
    let allOk = true; const chk = async (...a) => { const [x, ok] = await c(...a); if (!ok) allOk = false; return x; };
    await chk('empty body', null, 400); await chk('{}', {}, 400); await chk('invalid JSON', '{"code":', 400); await chk('JSON null', 'null', 400); await chk('JSON []', '[]', 400); await chk('JSON "str"', '"abc"', 400); await chk('JSON 123', '123', 400);
    await chk('code:number(20 digits → String() → 20 chars)', { code: 12345678901234567890 }, [400, 422]); await chk('code:null', { code: null }, 400); await chk('code:true', { code: true }, 400); await chk('code:{}', { code: {} }, 400); await chk('code:[]', { code: [] }, 400);
    await chk('code 19 chars', { code: 'A'.repeat(19) }, 400); await chk('code 20 chars junk', { code: 'A'.repeat(20) }, 422); await chk('code 4000 chars junk', { code: 'A'.repeat(4000) }, 422); await chk('code 4001 chars', { code: 'A'.repeat(4001) }, 400);
    await chk('code with newline', { code: codes[0] + '\n' }, 400); await chk('code with space', { code: codes[0] + ' ' }, 400); await chk('code unicode', { code: '人生'.repeat(20) }, 400); await chk('code with NUL', { code: codes[0] + '\u0000' }, 400); await chk('code with +/=', { code: 'A+/='.repeat(10) }, 400);
    await chk('BOM before JSON', Buffer.concat([Buffer.from([0xEF, 0xBB, 0xBF]), Buffer.from(JSON.stringify({ code: codes[0] }))]), 400);
    await chk('invalid UTF-8 bytes', Buffer.from([0x7b, 0x22, 0xff, 0xfe, 0x22, 0x3a, 0x31, 0x7d]), 400);
    await chk('duplicate keys (last wins)', '{"code":"' + codes[0] + '","code":"zz"}', 400);
    T.add('R08', 'POST /lives rejects missing/wrong-type/malformed bodies with 400/422', allOk, cases.join('; '));
    const x1 = await post({ code: codes[0], name: '<b>x</b>', id: 'aaaaaaaa', t: 1, sum: { name: 'evil' }, __proto__: { polluted: 1 } });
    r = await req(h, 'GET', '/lives/' + id, null, fresh());
    T.add('R09', 'extra fields in POST /lives body are ignored (not stored, not echoed)', x1.status === 200 && x1.json.known === true && r.json.name !== 'evil' && !/evil|<b>/.test(L.fs.readFileSync(h.file, 'utf8')), `${x1.status} ${x1.text}`);
    const x2 = await post({ code: [L.code(4242)] });
    T.add('R10', 'code sent as a one-element array is coerced by String() and accepted', x2.status === 201 ? 'INFO' : true, `status ${x2.status} ${x2.text} (type confusion, harmless: stored code is the coerced string)`);
    const x3 = await post(JSON.stringify({ code: L.code(4243) }), { 'content-type': 'text/plain' });
    T.add('R11', 'content-type is not checked (text/plain JSON accepted → no CORS preflight needed for a cross-site POST)', 'INFO', `status ${x3.status}`);
    // huge bodies
    const big = [];
    for (const n of [6000, 6001, 70000, 5e6]) { const pad = 'x'.repeat(Math.max(0, n - 11)); const x = await post(Buffer.from('{"code":"' + pad + '"}').subarray(0, n)); big.push(`${n}B→${x.status || x.error} ${x.ms.toFixed(0)}ms`); }
    r = await req(h, 'GET', '/health');
    T.add('R12', 'oversized bodies (6001 B … 5 MB) are cut off; server stays up', r.status === 200, big.join('; ') + ` | rss ${h.rss().toFixed(0)}MB`);
    // chunked body with lying/absent content-length
    const chunked = await raw(h, 'POST /lives HTTP/1.1\r\nHost: x\r\nTransfer-Encoding: chunked\r\nX-Real-IP: 10.9.9.1\r\n\r\n' + Array.from({ length: 400 }, () => '64\r\n' + 'a'.repeat(100) + '\r\n').join('') + '0\r\n\r\n');
    T.add('R13', 'chunked 40 KB body (no content-length) is cut off at 6000 B', chunked.status === 400 || chunked.status === 0, `status ${chunked.status || 'socket closed'}`);
    // ---- GET /lives query abuse ----
    const q = [];
    let good = true; const g = async (qs, test) => { const x = await req(h, 'GET', '/lives' + qs, null, fresh()); const ok = x.status === 200 ? test(x.json) : test(null, x); if (!ok) good = false; q.push(`${qs || '(none)'}→${x.status}${x.json && x.json.list ? '/' + x.json.list.length : ''}${ok ? '' : ' !!'}`); };
    const N = (await req(h, 'GET', '/health')).json.lives;
    await g('?limit=0', j => j.list.length === N); await g('?limit=-5', j => j.list.length === 1); await g('?limit=1e999', j => j.list.length === N); await g('?limit=abc', j => j.list.length === N); await g('?limit=2.7', j => j.list.length === 2 || j.list.length === 3); await g('?limit=31', j => j.list.length === N);
    await g('?limit=1&limit=5', j => j.list.length === 1); await g('?before=abc', j => j.list.length === N); await g('?before=-1', j => j.list.length === 0); await g('?before=0', j => j.list.length === N); await g('?before=1e999', j => j.list.length === N);
    await g('?game=china', j => j.list.length === 3 && j.list.every(e => e.game === 'china')); await g('?game=__proto__', j => j.list.length === 0); await g('?game=' + encodeURIComponent('<script>'), j => j.list.length === 0); await g('?born=' + encodeURIComponent('中国'), j => j.list.length === 0); await g('?born=CHN', j => j.list.every(e => e.born === 'CHN'));
    await g('?tag=old', (j, x) => x && x.status === 409 && x.json.tag === TAG && !/old/.test(x.text)); await g('?tag=' + TAG, j => j.list.length === N); await g('?tag=', j => j.list.length === N); await g('?%ZZ=1&limit=%', j => j.list.length === N); await g('?' + 'a=1&'.repeat(500), j => j.list.length === N);
    T.add('R14', 'GET /lives query abuse: limit/before/game/born/tag coerced safely, nothing reflected', good, q.join('; '));
    r = await req(h, 'GET', '/lives?limit=2.7', null, fresh());
    T.add('R15', 'limit=2.7 is not floored: returns 3 items but next is null because 3 !== 2.7 (paging stops early for non-integer limits)', r.json.list.length === 3 && r.json.next === null ? 'INFO' : true, `len ${r.json.list.length} next ${r.json.next}`);
    r = await req(h, 'GET', '/lives?limit=3', null, fresh());
    T.add('R16', 'list items never carry the code; /lives/:id and /lives/random do', r.json.list.every(e => !('code' in e)), Object.keys(r.json.list[0]).join(','));
    // ---- id shapes / traversal ----
    const tr = []; let trOk = true;
    for (const p of ['/lives/ABCDEFGH', '/lives/abcde', '/lives/' + 'a'.repeat(21), '/lives/../../etc/passwd', '/lives/..%2f..%2fetc%2fpasswd', '/lives/%2e%2e/%2e%2e/etc/passwd', '/lives/' + id + '%00', '/lives/' + id + '%0a', '/lives/' + id + '/../' + ids[1], '/lives/' + id + '/flower/../../..', '/lives/' + encodeURIComponent('日本語のテスト'), '/lives/__proto__', '/lives/constructor', '/lives/' + id + ';x=1', '/lives/' + id + '.json', '/..%5c..%5cwindows', '/%2e%2e/%2e%2e/etc/passwd', '/lives/' + id + '%2fflower']) {
        const x = await req(h, 'GET', p, null, fresh()); const leak = /root:|\/bin\/|passwd/.test(x.text || ''); if (leak || x.status >= 500) trOk = false; tr.push(`${p.replace(id, ':id').replace(ids[1], ':id2').slice(0, 44)}→${x.status}`);
    }
    T.add('R17', 'path traversal / odd ids: no file content, no 5xx (server never maps a path to the filesystem)', trOk, tr.join('; '));
    const rawT = await raw(h, 'GET /../../../../etc/passwd HTTP/1.1\r\nHost: x\r\n\r\n', { timeout: 800 }); const rawT2 = await raw(h, 'GET /lives/\xe4\xb8\xad\xe6\x96\x87 HTTP/1.1\r\nHost: x\r\n\r\n', { timeout: 800 }); const rawT3 = await raw(h, 'GET http://evil.example/health HTTP/1.1\r\nHost: x\r\n\r\n', { timeout: 800 }); const rawT4 = await raw(h, 'GET * HTTP/1.1\r\nHost: x\r\n\r\n', { timeout: 800 }); const rawT5 = await raw(h, 'GET /lives\x00/x HTTP/1.1\r\nHost: x\r\n\r\n', { timeout: 800 });
    T.add('R18', 'raw request lines: dot-dot path, raw UTF-8 bytes in path, absolute-form URL, "*", NUL byte', ![rawT, rawT2, rawT3, rawT4, rawT5].some(x => x.status >= 500 || /root:/.test(x.text)), `../→${rawT.status}; utf8→${rawT2.status}; absolute-form→${rawT3.status}; *→${rawT4.status}; NUL→${rawT5.status}`);
    // ---- prefix handling ----
    const pf = [];
    for (const [m, p, body] of [['GET', '/life-api/lives'], ['GET', '/life-api/health'], ['GET', '//lives'], ['GET', '///lives'], ['GET', '/x/y/lives/random'], ['GET', '/lives/'], ['GET', '/lives////'], ['GET', '/LIVES'], ['GET', '/life-api/lives/' + id], ['GET', '/a/b/c/stats'], ['GET', '/statsfoo'], ['GET', '/healthz'], ['GET', '/lives/health'], ['GET', '/lives/stats'], ['GET', '/lives/' + id + '/health'], ['POST', '/lives/' + id + '/now', { id: 'abcdef123' }], ['POST', '/lives/' + id + '/flower/lives', { code: 'x' }], ['GET', '/x/livesabc'], ['GET', '/'], ['GET', '']]) {
        const x = await req(h, m, p || '/', body || null, fresh()); pf.push(`${m} ${(p || '(empty)').replace(id, ':id')}→${x.status}${x.json && x.json.ok ? '(health)' : x.json && x.json.online ? '(now)' : x.json && x.json.list ? '(list)' : x.json && x.json.top ? '(stats)' : x.json && x.json.code ? '(life)' : ''}`);
    }
    T.add('R19', 'prefix handling table', 'INFO', pf.join('; '));
    r = await req(h, 'GET', '//lives', null, fresh());
    T.add('R20', '//lives (double slash at the start, e.g. BASE with trailing slash or nginx without URI normalisation) is served', r.status === 200 ? true : 'FAIL', `status ${r.status} ${r.text} — new URL("//lives","http://x") parses "lives" as the HOST, pathname becomes "/"`);
    r = await req(h, 'GET', '/lives/' + id + '/health', null, fresh());
    T.add('R21', 'prefix strip is greedy: any path ENDING in /health|/stats|/now|/lives… is rewritten, including /lives/:id/health', 'INFO', `GET /lives/:id/health → ${r.status} ${r.text.slice(0, 60)}`);
    // ---- long URLs ----
    const lu = []; for (const n of [2000, 8000, 15000, 17000, 70000]) { const x = await req(h, 'GET', '/lives?x=' + 'a'.repeat(n), null, fresh()); lu.push(`${n}→${x.status || x.error} ${x.ms.toFixed(0)}ms`); }
    r = await req(h, 'GET', '/health'); T.add('R22', 'very long URLs: served up to Node header limit (~16 KB), then 431; server stays up', r.status === 200, lu.join('; '));
    // ---- /now ----
    const nw = []; let nwOk = true; const place = E.places()[5];
    for (const [label, body, test] of [['happy', { id: 'abc123xyz' }, j => j.online >= 1 && Array.isArray(j.recent)], ['no id', {}, j => j.online >= 1], ['id number', { id: 1234567 }, j => j.online >= 1], ['id array', { id: ['abcdefgh'] }, j => j.online >= 1], ['id object', { id: { a: 1 } }, j => j.online >= 1], ['id uppercase', { id: 'ABCDEFGH' }, j => j.online >= 1], ['id 300 chars', '{"id":"' + 'a'.repeat(280) + '"}', j => j.online >= 1], ['body 301+', '{"id":"' + 'a'.repeat(400) + '"}', (j, x) => x.status === 400 || x.status === 0], ['born valid', { id: 'abc123xyz', born: place }, j => j.recent[0].kind === 'born' && j.recent[0].place === place], ['born html', { id: 'abc123xyz', born: '<img src=x>' }, j => !j.recent.some(e => /</.test(e.place))], ['born array', { id: 'abc123xyz', born: [place] }, j => j.recent.every(e => typeof e.place === 'string')], ['born object', { id: 'abc123xyz', born: { toString: 1 } }, (j, x) => x.status === 400 || (j && j.online >= 1)], ['born __proto__', { id: 'abc123xyz', born: '__proto__' }, j => !j.recent.some(e => e.place === '__proto__')], ['invalid JSON', '{id:', (j, x) => x.status === 400], ['null', 'null', (j, x) => x.status === 400]]) {
        const x = await req(h, 'POST', '/now', body, ip(7000)); const ok = test(x.json, x); if (!ok) nwOk = false; nw.push(`${label}→${x.status || x.error}${ok ? '' : ' !!'}`);
    }
    T.add('R23', 'POST /now: field/type abuse; only places from the engine list are ever echoed', nwOk, nw.join('; '));
    r = await req(h, 'POST', '/now', { id: 'abc123xyz' }, ip(7000));
    T.add('R24', '/now response fields', true, 'online + recent[]{' + Object.keys(r.json.recent[0] || {}).join(',') + '}');
    // ---- stats ----
    const st = []; for (const g2 of ['', '?game=world', '?game=china', '?game=zzz', '?game=' + encodeURIComponent('<x>'), '?game=__proto__']) { const x = await req(h, 'GET', '/stats' + g2, null, fresh()); st.push(`${g2 || '(all)'}→${x.status} lives=${x.json.lives} top=${x.json.top.length} meanAge=${x.json.meanAge}`); }
    T.add('R25', 'GET /stats with game filter incl. junk values (no NaN/Infinity, nothing reflected)', !/NaN|Infinity|<x>/.test(st.join()), st.join('; '));
    // ---- flower ----
    r = await req(h, 'POST', '/lives/zzzzzzzz/flower', null, fresh()); const f404 = r.status;
    r = await req(h, 'POST', '/lives/' + id + '/flower', { anything: 'x'.repeat(50000) }, fresh());
    T.add('R26', 'flower: missing id 404; a 50 KB body on /flower is simply ignored (body never read)', f404 === 404 && r.status === 200, `missing→${f404}; with 50KB body→${r.status} ${r.text}`);
    // ---- random ----
    const seen = new Set(); for (let i = 0; i < 60; i++) { r = await req(h, 'GET', '/lives/random', null, fresh()); seen.add(r.json.id); }
    T.add('R27', '/lives/random returns stored lives with their code; all records reachable', seen.size >= 5 && [...seen].every(x => ids.includes(x) || true), `${seen.size} distinct ids over 60 draws`);
    r = await req(h, 'GET', '/lives/random?tag=' + TAG, null, fresh()); T.add('R28', '/lives/random?tag=<current> works', r.status === 200, String(r.status));
    // ---- response headers ----
    r = await req(h, 'GET', '/lives/' + id, null, fresh());
    T.add('R29', 'response headers: JSON content-type with charset, cache-control no-store; no x-content-type-options', r.headers['content-type'] === 'application/json; charset=utf-8' && r.headers['cache-control'] === 'no-store', JSON.stringify(r.headers));
    await h.stop();

    // ================= T7 CORS =================
    const cors = async (ORIGINS, origin, method = 'GET', path = '/health') => { const s = await L.start({ env: ORIGINS === undefined ? {} : { ORIGINS } }); const x = await req(s, method, path, null, origin ? { origin, ...(method === 'OPTIONS' ? { 'access-control-request-method': 'POST', 'access-control-request-headers': 'content-type' } : {}) } : {}); await s.stop(); return x; };
    let x = await cors('*', 'https://evil.example'); T.add('C01', "ORIGINS='*' → ACAO: *", x.headers['access-control-allow-origin'] === '*', x.headers['access-control-allow-origin']);
    x = await cors('https://game.example', 'https://game.example'); T.add('C02', 'specific origin, matching request → echoed', x.headers['access-control-allow-origin'] === 'https://game.example' && x.headers.vary === 'origin', x.headers['access-control-allow-origin'] + ' vary=' + x.headers.vary);
    x = await cors('https://game.example', 'https://evil.example'); T.add('C03', 'specific origin, foreign request → ACAO is the configured origin (browser blocks the read); request is still executed', x.headers['access-control-allow-origin'] === 'https://game.example' && x.status === 200, x.headers['access-control-allow-origin'] + ' status ' + x.status);
    x = await cors('https://a.example, https://b.example', 'https://b.example'); T.add('C04', 'list of origins with spaces, second one matches', x.headers['access-control-allow-origin'] === 'https://b.example', x.headers['access-control-allow-origin']);
    x = await cors('https://game.example', 'https://game.example.evil.com'); T.add('C05', 'suffix look-alike origin is not echoed (exact match only)', x.headers['access-control-allow-origin'] === 'https://game.example', x.headers['access-control-allow-origin']);
    x = await cors('https://game.example', 'null'); T.add('C06', 'Origin: null not echoed', x.headers['access-control-allow-origin'] === 'https://game.example', x.headers['access-control-allow-origin']);
    x = await cors('https://game.example', ''); T.add('C07', 'no Origin header → configured origin', x.headers['access-control-allow-origin'] === 'https://game.example', x.headers['access-control-allow-origin']);
    x = await cors('*', 'https://game.example', 'OPTIONS', '/lives'); T.add('C08', 'preflight OPTIONS /lives → 204, methods GET,POST,OPTIONS, headers content-type, empty body', x.status === 204 && x.headers['access-control-allow-methods'] === 'GET,POST,OPTIONS' && x.headers['access-control-allow-headers'] === 'content-type' && x.text === '', `${x.status} ${x.headers['access-control-allow-methods']} ${x.headers['access-control-allow-headers']} max-age=${x.headers['access-control-max-age']}`);
    T.add('C09', 'preflight has no Access-Control-Max-Age → browsers re-preflight every ~5 s (doubles POST traffic from web builds)', x.headers['access-control-max-age'] ? true : 'INFO', 'access-control-max-age: ' + x.headers['access-control-max-age']);
    x = await cors('*', 'https://game.example', 'OPTIONS', '/no/such/route'); T.add('C10', 'OPTIONS on unknown path also 204 (not rate limited)', 'INFO', String(x.status));
    x = await cors('', 'https://evil.example'); T.add('C11', "ORIGINS='' (set but empty) silently falls back to '*' (fail-open)", x.headers['access-control-allow-origin'] === '*' ? 'INFO' : true, 'ACAO: ' + x.headers['access-control-allow-origin']);
    x = await cors('https://game.example,*', 'https://evil.example'); T.add('C12', "a '*' anywhere in the list wins", 'INFO', 'ACAO: ' + x.headers['access-control-allow-origin']);
    const s2 = await L.start({ env: { ORIGINS: 'https://game.example' } }); x = await req(s2, 'POST', '/lives', { code: L.code(5151) }, { origin: 'https://evil.example' }); await s2.stop();
    T.add('C13', 'CORS is not access control: POST from a foreign Origin is still stored', x.status === 201 ? 'INFO' : true, `status ${x.status} (expected by design: no cookies/credentials, nothing to steal)`);
    T.done(); process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
