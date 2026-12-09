'use strict';
// T1 crawler. usage: node crawl.cjs <m|d> <world|china> <ads:on|off> <net:online|offline>
// Breadth-first over screen states. Every reachable button of every state is tapped once, each time after rebuilding
// the state from scratch (restore storage snapshot, boot, replay the tap path with a fixed random seed).
const L = require('./lib.cjs'), fs = require('fs'), path = require('path');
const [size = 'm', mode = 'world', ads = 'on', net = 'online'] = process.argv.slice(2), tag = [size, mode, 'ads-' + ads, net].join('_');
const [FW, FH] = L.SIZES[size]; L.Ads.setTest(ads === 'on');
const INFO = ['同一秒里的十段人生', '音乐', '画面与语言', '这是怎么运作的？', '如果你正难受', '意见反馈', '更新说明', '家人与生活', '身份记录', '关于「80亿分之一」', '没有看完', '没能打开', '已经献过了', '没有送到'];
const asyncErrors = []; process.on('unhandledRejection', e => asyncErrors.push(e)); process.on('uncaughtException', e => asyncErrors.push(e));

function kind(app, col) {
    const t = L.modalTitle(app, col); if (t == null) return '';
    const lab = L.tappables(app, col).map(i => i.text), txt = L.labels(app, col);
    if (t === '这一生') return 'menu'; if (t === '这一次，出生在哪里？') return 'chooser';
    if (t === '你实际出生在哪里？') { const pg = txt.find(s => /^\d+ \/ \d+$/.test(s)) || ''; const [a, b] = pg.split(' / ').map(Number); return 'origin:' + (a === 1 ? 'first' : a === b ? 'last' : 'mid'); }
    const pgOf = () => { const pg = (txt.find(s => /^\d+ \/ \d+/.test(s)) || '1 / 1').match(/^(\d+) \/ (\d+)/), a = +pg[1], b = +pg[2]; return b === 1 ? 'only' : a === 1 ? 'first' : a === b ? 'last' : 'mid'; };
    if (t === '开始之前' || t === '隐私政策') return 'privacy:' + t; if (t === '我走过的人生') return 'archive:' + (lab.length > 1 ? pgOf() : 'empty');
    if (t === '别人的人生') return 'others:' + (lab.some(s => s.includes('随机遇见')) ? (lab.length > 2 ? 'first' : 'none') : lab.some(s => s.includes('更早的')) ? 'older-more' : lab.length > 1 ? 'older' : 'older-empty');
    if (/个国家与地区$/.test(t)) return 'countries:' + pgOf(); if (INFO.includes(t)) return 'info:' + t;
    if (lab.includes('关闭')) return 'film:' + (!lab.some(s => s.includes('上一幕')) ? 'first' : !lab.some(s => s.includes('下一幕')) ? 'last' : 'mid');
    return 'decision';
}
function sig(app, col) {
    const k = kind(app, col), s = app.s, f = [app.screen];
    if (app.screen === 'home') f.push(s && s.mode === 'life' ? 'living' : 'idle');
    else if (app.screen === 'birth') f.push(s.opt && s.opt.mode);
    else if (app.screen === 'life') f.push(s.opt && s.opt.mode, s.age < 6 ? 'baby' : 'grown', s.paused ? 'paused' : 'run', s.auto ? 'auto' : 'manual', L.has(app, '回到上一个抉择') ? 'undo' : '');
    else f.push(app.guest ? 'guest' : 'own', L.tappables(app, col).some(i => i.layer !== 'modal' && /从最后一个抉择重新走/.test(i.text)) || (app.undo ? 'u' : '') ? 'undo' : '');
    return f.join('/') + (k ? ' + ' + k : '');
}
// ---------- prepared storage snapshots, made through the UI ----------
async function driveLife(app, untilAge, rand) {
    for (let i = 0; i < 3000 && app.screen === 'life'; i++) { await L.settle(1);
        if (app.s.pending) { const c = L.tappables(app).filter(t => !/看一段视频/.test(t.text)); L.tapItem(c[Math.floor(rand() * c.length)]); }
        else { if (untilAge != null && app.s.age >= untilAge) return; L.next(app); } }
}
async function birth(app) { L.tap(app, L.has(app, '再出生一次') ? '再出生一次' : '出生', true); L.tap(app, mode === 'china' ? '中国 · 14亿人之一' : '世界 · 80亿人之一'); await L.settle(1); L.tap(app, '开始这一生'); }
const snaps = {};
async function prepare() {
    L.fakeNet(net); L.setSeed(7); const rand = L.rng(99); let app = L.boot(FW, FH); await L.settle();
    for (let i = 0; i < 6; i++) { await birth(app); await driveLife(app, null, rand); await L.settle(); }
    snaps.done = L.snapshot();
    await birth(app); await driveLife(app, 22, rand); if (app.screen !== 'life') throw new Error('prepare: life ended early');
    if (size === 'm') { L.tap(app, '⋯'); L.tap(app, '保存并离开'); } else L.tap(app, '保存并离开');
    snaps.life = L.snapshot();
}
const STARTS = {
    fresh: async () => { L.restore(new Map()); const a = L.boot(FW, FH, true); await L.settle(); return a; },
    livingHome: async () => { L.restore(snaps.life); const a = L.boot(FW, FH, true); await L.settle(); return a; },
    lifeUndo: async () => { L.restore(snaps.life); const a = L.boot(FW, FH, true); await L.settle(); L.tap(a, '继续'); const r = L.rng(5); for (let i = 0; i < 60 && a.screen === 'life' && !a.s.pending; i++) L.next(a); if (a.s.pending) { L.tapItem(L.tappables(a)[0]); } await driveLifeToPending(a); return a; },
    ownResult: async () => { L.restore(snaps.life); const a = L.boot(FW, FH, true); await L.settle(); L.tap(a, '继续'); await driveLife(a, null, L.rng(11)); await L.settle(); return a; },
    idleHome: async () => { L.restore(snaps.done); const a = L.boot(FW, FH, true); await L.settle(); return a; },
};
async function driveLifeToPending(a) { for (let i = 0; i < 60 && a.screen === 'life' && !a.s.pending; i++) L.next(a); await L.settle(1); }
async function build(start, steps) {
    L.fakeNet(net); L.setSeed(1234); const app = await STARTS[start]();
    for (const st of steps) { const t = L.tappables(app)[st.i]; if (!t || t.text !== st.text) return { app, drift: `expected "${st.text}" at #${st.i}, found "${t && t.text}"` }; L.tapItem(t); await L.settle(); }
    return { app };
}
(async () => {
    const t0 = L.realNow(); await prepare();
    const seen = new Map(), queue = [], out = { tag, states: [], exceptions: [], stuck: [], drift: [], unclosable: [], layout: {}, badText: {}, labelsBySig: {}, noEffect: [], taps: 0 }, edges = new Map();
    const MAXD = 9, MAXS = 400; let shotN = 0;
    const visit = (app, start, steps) => { const col = L.collect(app), sg = sig(app, col); if (seen.has(sg)) return sg; seen.set(sg, { start, steps }); if (steps.length < MAXD && seen.size <= MAXS) queue.push({ start, steps, sg });
        out.states.push({ sig: sg, start, path: steps.map(s => s.text), buttons: L.tappables(app, col).length });
        const c = L.checks(app, col); if (c.length) out.layout[sg] = c; const b = L.badText(app, col); if (b.length) out.badText[sg] = [...new Set(b)].slice(0, 20); const lt = L.latinText(app, col); if (lt.length) out.latin = [...new Set([...(out.latin || []), ...lt])].slice(0, 60); out.maxTail = Math.max(out.maxTail || 0, app.screen === 'result' ? Math.round(L.tail(col)) : 0);
        out.labelsBySig[sg] = [...new Set(L.tappables(app, col).map(i => i.text))];
        if (!L.tappables(app, col).length) out.stuck.push({ sig: sg, start, path: steps.map(s => s.text), note: 'state has zero reachable buttons' });
        return sg; };
    for (const start of Object.keys(STARTS)) { const { app } = await build(start, []); visit(app, start, []); }
    while (queue.length) {
        const { start, steps, sg } = queue.shift(); const base = await build(start, steps); if (base.drift) { out.drift.push({ sig: sg, drift: base.drift }); continue; }
        const list = L.tappables(base.app).map((t, i) => ({ i, text: t.text })); edges.set(sg, edges.get(sg) || new Set());
        for (const st of list) {
            const b = await build(start, steps); if (b.drift) { out.drift.push({ sig: sg, drift: b.drift }); continue; } const app = b.app, t = L.tappables(app)[st.i]; if (!t || t.text !== st.text) { out.drift.push({ sig: sg, drift: 'list changed: ' + st.text }); continue; }
            const before = L.digest(app), netBefore = L.calls.length;
            asyncErrors.length = 0; out.taps++; const trail = [start + ':', ...steps.map(s => s.text), '→', st.text].join(' ');
            try { L.tapItem(t); await L.settle(); } catch (e) { out.exceptions.push({ sig: sg, path: trail, error: String(e && e.stack || e).split('\n').slice(0, 4).join(' | ') }); continue; }
            for (const e of asyncErrors) out.exceptions.push({ sig: sg, path: trail, error: 'async: ' + String(e && e.stack || e).split('\n').slice(0, 4).join(' | ') });
            let col; try { col = L.collect(app); } catch (e) { out.exceptions.push({ sig: sg, path: trail, error: 'collect: ' + e }); continue; }
            if (!L.tappables(app, col).length) out.stuck.push({ sig: sg, path: trail, note: 'zero reachable buttons after tap' });
            if (L.digest(app) === before) out.noEffect.push({ sig: sg, button: st.text, path: trail, net: L.calls.slice(netBefore).map(c => c[0]).join(',') });
            const next = visit(app, start, [...steps, st]); edges.get(sg).add(next);
        }
    }
    // a dialog must lead, within 4 taps, to a state without a dialog
    const open = s => s.includes(' + ');
    for (const s of seen.keys()) if (open(s) && edges.has(s)) { let front = new Set([s]), ok = false; for (let d = 0; d < 4 && !ok; d++) { const nx = new Set(); for (const f of front) for (const e of (edges.get(f) || [])) { if (!open(e)) ok = true; nx.add(e); } front = nx; } if (!ok) out.unclosable.push(s); }
    out.unexpanded = [...seen.keys()].filter(s => !edges.has(s)); out.ms = L.realNow() - t0;
    fs.mkdirSync(path.join(__dirname, 'out'), { recursive: true }); fs.writeFileSync(path.join(__dirname, 'out', 'crawl_' + tag + '.json'), JSON.stringify(out, null, 1));
    console.log(tag, `states=${out.states.length} taps=${out.taps} exceptions=${out.exceptions.length} stuck=${out.stuck.length} unclosable=${out.unclosable.length} drift=${out.drift.length} noEffect=${out.noEffect.length} unexpanded=${out.unexpanded.length} layoutStates=${Object.keys(out.layout).length} badText=${Object.keys(out.badText).length} ${out.ms}ms`);
    process.exit(0);
})().catch(e => { console.error('CRAWL FAILED', e); process.exit(1); });
