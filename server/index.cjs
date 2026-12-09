'use strict';
// 「别人的人生」服务。零依赖，Node 18 以上直接跑：
//   PORT=8787 DATA_DIR=/var/lib/life ENGINE=/path/to/assets/scripts/Engine.js node server/index.cjs
// 只存人生码和几项由规则算出来的字段，不存任何玩家输入的文字。
// 每个提交的码都在服务器上用同一份规则和数据重演一遍：重演不出来的（改过的、别的版本的）直接拒收。
const http = require('http'), fs = require('fs'), path = require('path'), crypto = require('crypto'), net = require('net');
const PORT = +process.env.PORT || 8787, HOST = process.env.HOST || '127.0.0.1';
const DIR = process.env.DATA_DIR || path.join(__dirname, 'data');
const ORIGINS = (process.env.ORIGINS || '*').split(',').map(s => s.trim());
const E = require(process.env.ENGINE || path.join(__dirname, '..', 'assets', 'scripts', 'Engine.js'));
const TAG = E.dataTag();
fs.mkdirSync(DIR, { recursive: true });
const FILE = path.join(DIR, `lives-${TAG}.jsonl`);      // 规则或数据一换就是新文件，旧码不会混进来
const lives = [], byId = new Map(), flowers = new Map();
// 开机读档：一块一块读、一行一行解析（文件再大也不会撑爆字符串上限），每条都检查形状，坏行跳过。
const okRecord = r => r && typeof r.id === 'string' && /^[a-z0-9]{6,20}$/.test(r.id) && Number.isFinite(r.t) && typeof r.code === 'string' && r.sum && typeof r.sum === 'object' && typeof r.sum.name === 'string' && Number.isInteger(r.sum.age) && Number.isInteger(r.sum.year) && typeof r.sum.bornName === 'string' && typeof r.sum.born === 'string';
function takeLine(line) { if (!line) return; try { const r = JSON.parse(line); if (r && typeof r.f === 'string') flowers.set(r.f, (flowers.get(r.f) || 0) + 1); else if (okRecord(r) && !byId.has(r.id)) { lives.push(r); byId.set(r.id, r); } } catch { /* 写到一半的行跳过 */ } }
if (fs.existsSync(FILE)) {
    const fd = fs.openSync(FILE, 'r'), buf = Buffer.alloc(1 << 20); let rest = Buffer.alloc(0), n, first = true, lastByte = 10;
    while ((n = fs.readSync(fd, buf, 0, buf.length, null)) > 0) {
        let chunk = Buffer.concat([rest, buf.subarray(0, n)]); lastByte = buf[n - 1];
        if (first) { first = false; if (chunk[0] === 0xEF && chunk[1] === 0xBB && chunk[2] === 0xBF) chunk = chunk.subarray(3); }
        let start = 0, at;
        while ((at = chunk.indexOf(10, start)) >= 0) { takeLine(chunk.toString('utf8', start, at).replace(/\r$/, '')); start = at + 1; }
        rest = Buffer.from(chunk.subarray(start));
    }
    fs.closeSync(fd);
    if (rest.length) takeLine(rest.toString('utf8'));
    if (lastByte !== 10) fs.appendFileSync(FILE, '\n');      // 上次写到一半就断了：先补一个换行，下一条才不会接在坏行后面丢掉
}
const out = fs.createWriteStream(FILE, { flags: 'a' });
// 写盘出错（磁盘满等）：不让进程倒下，之后的提交一律回 503，读取照常。
let broken = false;
out.on('error', e => { broken = true; console.error('data file write failed:', e && e.code); });
function shutdown() { server.close(); out.end(() => process.exit(0)); setTimeout(() => process.exit(0), 3000).unref(); }
process.on('SIGTERM', shutdown); process.on('SIGINT', shutdown);
const pub = r => ({ id: r.id, t: r.t, flowers: flowers.get(r.id) || 0, ...r.sum });
function summarize(s) {
    const m = E.summary(s), b = E.biography(s);
    return { game: m.game, name: m.name, sex: m.sex, born: m.born, bornName: m.bornName, year: m.year, age: m.age, cause: m.cause, quintile: m.quintile, edu: m.edu, job: m.lastJob, kids: m.kids, moved: m.moved, line: b.compare, headline: m.headline, card: m.card };
}
// 限流：每个地址每小时提交 40 次、献花 120 次，每分钟读取 240 次。
const hits = new Map();
function limited(ip, kind, max, windowMs) { if (hits.size > 300000) hits.clear(); const k = kind + ip, now = Date.now(), h = hits.get(k); if (!h || now - h.t > windowMs) { hits.set(k, { t: now, n: 1 }); return false; } return ++h.n > max; }
setInterval(() => { const now = Date.now(); for (const [k, h] of hits) if (now - h.t > 3600e3) hits.delete(k); }, 600e3).unref();
const flowered = new Set();
// 整台服务器每秒最多重演这么多段人生：同一台机器上还有别的服务，不能让这里把处理器占满。
const REPLAYS_PER_SEC = +process.env.REPLAYS_PER_SEC || 40; let budget = { t: 0, n: 0 };
function overBudget() { const sec = Math.floor(Date.now() / 1000); if (budget.t !== sec) budget = { t: sec, n: 0 }; return ++budget.n > REPLAYS_PER_SEC; }
// 访客地址：只有请求来自本机的反向代理时才看 X-Real-IP，而且它必须真的是一个 IP；别的情况一律用连接本身的地址。
function addressOf(req) { const peer = String(req.socket.remoteAddress || ''), local = peer === '127.0.0.1' || peer === '::1' || peer === '::ffff:127.0.0.1', h = req.headers['x-real-ip']; return local && typeof h === 'string' && h.length < 46 && net.isIP(h) ? h : peer; }
// 在线：五分钟内报过到的会话数。动态：最近的出生和走完，只留地名，不留任何标识。
const seen = new Map(), recent = [], PLACES = new Set(E.places ? E.places() : []);
function online() { const cut = Date.now() - 300e3; for (const [k, t] of seen) if (t < cut) seen.delete(k); return seen.size; }
function note(kind, place) { recent.unshift({ t: Date.now(), kind, place }); if (recent.length > 20) recent.length = 20; }
function send(res, code, body, origin) {
    const o = ORIGINS.includes('*') ? '*' : ORIGINS.includes(origin) ? origin : ORIGINS[0];
    res.writeHead(code, { 'content-type': 'application/json; charset=utf-8', 'access-control-allow-origin': o, 'access-control-allow-methods': 'GET,POST,OPTIONS', 'access-control-allow-headers': 'content-type', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', 'access-control-max-age': '600', vary: 'origin' });
    res.end(body == null ? '' : JSON.stringify(body));
}
function readBody(req, max = 6000) { return new Promise((ok, no) => { let n = 0; const parts = []; req.on('data', c => { n += c.length; if (n > max) { no(new Error('too big')); req.destroy(); } else parts.push(c); }); req.on('end', () => { try { ok(JSON.parse(Buffer.concat(parts).toString('utf8') || '{}')); } catch (e) { no(e); } }); req.on('error', no); }); }
const server = http.createServer(async (req, res) => {
    const origin = req.headers.origin || '', ip = addressOf(req);
    try {
        if (req.url.length > 400) return send(res, 414, { error: 'too long' }, origin);
        // 路径：去掉查询串，把连续的斜杠并成一个，只认结尾这几种形状（前面可以有 /life-api 之类的前缀）。
        const q = req.url.indexOf('?'), raw = (q < 0 ? req.url : req.url.slice(0, q)).split('/').filter(Boolean), u = new URL('http://x/' + (q < 0 ? '' : req.url.slice(q)));
        const tail = raw.slice(-3).join('/'), m0 = /(?:^|\/)(lives\/[a-z0-9]{6,20}\/flower|lives\/random|lives\/[a-z0-9]{6,20}|lives|stats|health|now)$/.exec(tail), p = m0 ? '/' + m0[1] : '/-';
        if (req.method === 'OPTIONS') return send(res, 204, null, origin);
        if (req.method === 'GET' && p === '/health') return send(res, 200, { ok: true, tag: TAG, lives: lives.length }, origin);
        if (req.method === 'GET' && limited(ip, 'r', 240, 60e3)) return send(res, 429, { error: 'slow down' }, origin);
        if (req.method === 'GET' && p === '/stats') {
            // 「这个模拟里的人们」：各出生地的人数、占比和平均寿命，旁边放真实的出生占比和预期寿命。
            const day = Date.now() - 864e5, born = new Map(), game = u.searchParams.get('game'); let today = 0, years = 0, n = 0;
            for (const r of lives) { if (game && r.sum.game !== game) continue; n++; if (r.t > day) today++; years += r.sum.age; const b = born.get(r.sum.born) || { id: r.sum.born, name: r.sum.bornName, n: 0, years: 0 }; b.n++; b.years += r.sum.age; born.set(r.sum.born, b); }
            const top = [...born.values()].sort((a, b) => b.n - a.n).slice(0, 8).map(b => { const f = E.facts(b.id) || {}; return { name: b.name, n: b.n, share: +(b.n / n * 100).toFixed(1), meanAge: +(b.years / b.n).toFixed(1), realShare: f.share == null ? null : f.share, realLe: f.le == null ? null : f.le }; });
            return send(res, 200, { tag: TAG, lives: n, today, meanAge: n ? +(years / n).toFixed(1) : null, top }, origin);
        }
        if (req.method === 'GET' && p === '/lives') {
            if (u.searchParams.get('tag') && u.searchParams.get('tag') !== TAG) return send(res, 409, { error: 'version', tag: TAG }, origin);
            const game = u.searchParams.get('game'), born = u.searchParams.get('born'), before = +u.searchParams.get('before') || Infinity, limit = Math.min(30, Math.max(1, Math.floor(+u.searchParams.get('limit')) || 12)), list = [];
            for (let i = lives.length - 1; i >= 0 && list.length < limit; i--) { const r = lives[i]; if (r.t < before && (!game || r.sum.game === game) && (!born || r.sum.born === born)) list.push(pub(r)); }
            return send(res, 200, { tag: TAG, list, next: list.length === limit ? list[list.length - 1].t : null }, origin);
        }
        if (req.method === 'GET' && p === '/lives/random') { if (u.searchParams.get('tag') && u.searchParams.get('tag') !== TAG) return send(res, 409, { error: 'version', tag: TAG }, origin); if (!lives.length) return send(res, 404, { error: 'empty' }, origin); const r = lives[Math.floor(Math.random() * lives.length)]; return send(res, 200, { ...pub(r), code: r.code }, origin); }
        let m = /^\/lives\/([a-z0-9]{6,20})$/.exec(p);
        if (req.method === 'GET' && m) { const r = byId.get(m[1]); return r ? send(res, 200, { ...pub(r), code: r.code }, origin) : send(res, 404, { error: 'not found' }, origin); }
        m = /^\/lives\/([a-z0-9]{6,20})\/flower$/.exec(p);
        if (req.method === 'POST' && m) {
            const r = byId.get(m[1]); if (!r) return send(res, 404, { error: 'not found' }, origin);
            if (limited(ip, 'f', 120, 3600e3)) return send(res, 429, { error: 'slow down' }, origin);
            const key = ip + '|' + r.id; if (!flowered.has(key)) { flowered.add(key); if (flowered.size > 200000) flowered.clear(); flowers.set(r.id, (flowers.get(r.id) || 0) + 1); out.write(JSON.stringify({ f: r.id }) + '\n'); }
            return send(res, 200, { flowers: flowers.get(r.id) || 0 }, origin);
        }
        if (req.method === 'POST' && p === '/now') {
            if (limited(ip, 'n', 120, 60e3)) return send(res, 429, { error: 'slow down' }, origin);
            const body = await readBody(req, 300), id = String(body.id || '').slice(0, 16);
            if (/^[a-z0-9]{6,16}$/.test(id)) { if (seen.size < 200000) seen.set(ip, Date.now()); }   // 一个地址算一个人，免得一台机器刷出很多在线
            if (body.born && PLACES.has(String(body.born)) && !limited(ip, 'b', 6, 3600e3)) note('born', String(body.born));
            return send(res, 200, { online: Math.max(1, online()), recent: recent.slice(0, 5) }, origin);
        }
        if (req.method === 'POST' && p === '/lives') {
            if (limited(ip, 'w', 40, 3600e3)) return send(res, 429, { error: 'slow down' }, origin);
            const body = await readBody(req), code = String(body.code || '');
            if (!/^[A-Za-z0-9_-]{20,4000}$/.test(code)) return send(res, 400, { error: 'bad code' }, origin);
            if (broken) return send(res, 503, { error: 'storage' }, origin);
            if (overBudget()) return send(res, 503, { error: 'busy' }, origin);
            const s = E.replay(code);
            if (!s) return send(res, 422, { error: 'cannot replay', tag: TAG }, origin);
            if (s.mode !== 'result') return send(res, 422, { error: 'life not finished' }, origin);
            // 用重演后重新生成的码来存和算编号：同一段人生不管提交时怎么写，都只有一条。
            const canon = E.lifeCode(s), id = 'l' + BigInt('0x' + crypto.createHash('sha256').update(canon).digest('hex').slice(0, 16)).toString(36);
            if (byId.has(id)) return send(res, 200, { id, known: true }, origin);
            const r = { id, t: Date.now(), code: canon, sum: summarize(s) };
            lives.push(r); byId.set(id, r); out.write(JSON.stringify(r) + '\n'); note('ended', r.sum.bornName);
            return send(res, 201, { id }, origin);
        }
        send(res, 404, { error: 'not found' }, origin);
    } catch (e) { send(res, 400, { error: 'bad request' }, origin); }
});
server.listen(PORT, HOST, () => console.log(`life server on ${HOST}:${PORT}, tag ${TAG}, ${lives.length} lives`));
module.exports = server;
