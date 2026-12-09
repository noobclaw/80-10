'use strict';
// T3 layout checks on a fixed list of screens, both sizes, computed from the stub tree. usage: node layout.cjs [shots]
// Also re-checks every dialog on a few other window sizes (dialogs have fixed heights).
const L = require('./lib.cjs'), fs = require('fs'), path = require('path'), SHOTS = process.argv[2] === 'shots';
L.Ads.setTest(true); L.fakeNet('online');
const res = { screens: {}, extra: [] };
const record = (size, name, app, shot) => { const col = L.collect(app), c = L.checks(app, col); res.screens[size + ' ' + name] = c; if (SHOTS && shot) { const marks = []; L.draw(app, size + '-' + shot, shot.includes('full'), marks); } return c; };
async function drive(app, untilAge, rand, stopAtPending) { for (let i = 0; i < 3000 && app.screen === 'life'; i++) { await L.settle(1); if (app.s.pending) { if (stopAtPending && app.s.age >= untilAge) return; const c = L.tappables(app).filter(t => !/看一段视频/.test(t.text)); L.tapItem(c[Math.floor(rand() * c.length)]); } else { if (!stopAtPending && untilAge != null && app.s.age >= untilAge) return; L.next(app); } } }
async function run(size, FW, FH, shots) {
    const rec = (name, app, shot) => record(size, name, app, shots ? shot : null);
    L.setSeed(21); const rand = L.rng(4); let app = L.boot(FW, FH); await L.settle();
    rec('home', app, 'home-full');
    for (const [b, n] of [['我走过的 ›', 'home + archive(empty)'], ['别人的 ›', 'home + others'], ['查看全部177', 'home + countries'], ['拿来对比的出生地', 'home + origin'], ['这是怎么运作的', 'home + info(how)'], ['如果你正难受', 'home + info(help)'], ['意见反馈', 'home + info(feedback)'], ['更新说明', 'home + info(notes)'], ['关于 ›', 'home + info(about)'], ['隐私政策', 'home + privacy']]) { L.tap(app, b); await L.settle(); rec(n, app, n === 'home + others' ? 'others' : null); const close = L.tappables(app).find(t => ['返回', '知道了', '同意联网'].includes(t.text)); L.tapItem(close); await L.settle(); }
    L.tap(app, '拿来对比的出生地'); for (let i = 0; i < 40 && L.has(app, '下一页'); i++) L.tap(app, '下一页'); rec('home + origin(last page)', app, 'origin-last'); L.tap(app, '返回', true);
    L.tap(app, '出生', true); rec('home + chooser', app, 'chooser'); L.tap(app, '中国 · 14亿人之一', true); await L.settle(); rec('birth', app, 'birth-full');
    L.tap(app, '开始这一生', true); rec('life/baby', app, null);
    await drive(app, 30, rand, false); rec('life/grown', app, 'life-full');
    if (size === 'm') { L.tap(app, '⋯', true); rec('life + menu', app, null); L.tap(app, '身份记录'); rec('life + info(identity)', app, null); L.tap(app, '知道了', true); L.tap(app, '母亲（'); rec('life + info(family)', app, null); L.tap(app, '知道了', true); }
    await drive(app, 31, rand, true); if (app.s.pending) rec('life + decision', app, 'decision');
    await drive(app, null, rand, false); await L.settle(); rec('result/own', app, 'result-full');
    L.tap(app, '回放这一生'); rec('result + film(first)', app, null); for (let i = 0; i < 60 && L.has(app, '下一幕'); i++) L.tap(app, '下一幕'); rec('result + film(last)', app, 'film-last'); L.tap(app, '关闭', true);
    L.tap(app, '我走过的人生', true); rec('result + archive', app, null); L.tap(app, '返回', true);
    L.tap(app, '看看别人的人生', true); await L.settle(); L.tap(app, '更早的'); await L.settle(); rec('others(older)', app, null); L.tap(app, '更早的'); await L.settle(); rec('others(oldest, empty)', app, null); L.tap(app, '返回', true);
    L.tap(app, '看看别人的人生', true); await L.settle(); L.tapItem(L.tappables(app)[2]); await L.settle(); if (!app.guest) throw new Error('guest page did not open'); rec('result/guest', app, 'guest-full');
    // several more lives, to catch long names / long texts
    for (let k = 0; k < 6; k++) { L.tap(app, '回到首页', true); await L.settle(); if (k === 0) rec('home (after a life)', app, null); L.tap(app, '出生', true); L.tap(app, k % 2 ? '中国 · 14亿人之一' : '世界 · 80亿人之一', true); await L.settle(); rec('birth #' + k, app, null); L.tap(app, '开始这一生', true); for (const a of [8, 20, 45, 70]) { await drive(app, a, rand, false); if (app.screen === 'life') rec('life #' + k + ' age' + a, app, null); await drive(app, a, rand, true); if (app.screen === 'life' && app.s.pending) rec('decision #' + k + ' age' + a, app, null); } await drive(app, null, rand, false); await L.settle(); rec('result #' + k, app, null); }
}
async function extra() {
    // dialogs on other window sizes: dialogs have fixed heights (600-880 design px) and are centred, so on a short window
    // the top and bottom fall outside the screen. For every dialog: the box range, and how much of each button is still on screen.
    for (const [FW, FH, why] of [[1440, 900, '16:10, the size asked for'], [1920, 1080, '16:9 full screen'], [1366, 768, '16:9 laptop full screen'], [1366, 650, 'laptop browser window'], [1536, 730, 'laptop browser window, 125% scaling'], [2560, 1080, '21:9'], [844, 390, 'phone held sideways'], [1024, 768, 'tablet landscape'], [768, 1024, 'tablet portrait'], [800, 800, 'square window'], [390, 844, 'phone'], [360, 640, 'small phone'], [320, 568, 'smallest phone']]) {
        L.setSeed(3); const app = L.boot(FW, FH); await L.settle(); const sizeName = FW + 'x' + FH + ' ' + why + ' → ' + (app.mobile ? 'mobile' : 'desktop') + ' layout ' + app.width + 'x' + app.height;
        const probe = name => { const col = L.collect(app), box = col.items.find(i => i.layer === 'modal' && i.kind === 'panel' && !i.swallow && !i.parent); if (!box) return; const cut = Math.max(0, -box.y) + Math.max(0, box.y + box.h - app.height);
            const btn = L.tappables(app, col).map(b => ({ text: b.text, visible: Math.max(0, Math.min(app.height, b.y + b.h) - Math.max(0, b.y)) / b.h })); const worst = btn.slice().sort((a, b) => a.visible - b.visible)[0];
            const closers = btn.filter(b => /^(返回|知道了|关闭|再想想|返回这一生)$/.test(b.text)), closeVis = closers.length ? Math.max(...closers.map(b => b.visible)) : null;
            res.extra.push({ size: sizeName, dialog: name, boxHeight: box.h, screen: app.height, cutPx: Math.round(cut), titleVisible: box.y + 22 >= 0, closeButtonVisible: closeVis == null ? null : Math.round(closeVis * 100), worstButton: worst ? worst.text + ' ' + Math.round(worst.visible * 100) + '%' : '' }); };
        for (const [b, n] of [['我走过的 ›', 'archive'], ['别人的 ›', 'others'], ['查看全部177', 'countries'], ['拿来对比的出生地', 'origin picker'], ['这是怎么运作的', 'how it works'], ['如果你正难受', 'help']]) { L.tap(app, b); await L.settle(); probe(n); L.tapItem(L.tappables(app).find(t => ['返回', '知道了'].includes(t.text))); }
        L.tap(app, '出生', true); probe('birth chooser'); L.tap(app, '世界 · 80亿人之一', true); L.tap(app, '开始这一生', true); const seen = new Set();
        for (let i = 0; i < 400 && app.screen === 'life'; i++) { if (app.s.pending) { const k = 'decision, ' + app.s.pending.choices.length + ' choices' + (L.has(app, '回到上一个抉择') ? ' + take-back' : ''); if (!seen.has(k)) { seen.add(k); probe(k); } L.tapItem(L.tappables(app).filter(t => !/看一段视频/.test(t.text))[0]); } else L.next(app); }
        await L.settle(); if (L.has(app, '回放这一生')) { L.tap(app, '回放这一生'); probe('film'); }
    }
}
(async () => {
    for (const k of ['m', 'd']) await run(k, ...L.SIZES[k], SHOTS); await extra();
    fs.mkdirSync(path.join(__dirname, 'out'), { recursive: true }); fs.writeFileSync(path.join(__dirname, 'out', 'layout.json'), JSON.stringify(res, null, 1));
    const HARD = ['shrunk', 'beyond-width', 'overlap', 'below-page', 'off-screen', 'under-toolbar', 'under-dock', 'small-touch', 'text-leaves-card'];
    for (const [name, list] of Object.entries(res.screens)) { const n = {}; for (const c of list) n[c.check] = (n[c.check] || 0) + 1; console.log(name.padEnd(34), list.some(c => HARD.includes(c.check)) ? 'FAIL' : 'ok  ', JSON.stringify(n)); }
    console.log('\nother window sizes — dialogs that do not fit (cut px = dialog height outside the screen; close % = visible part of the closing button):');
    for (const e of res.extra) if (e.cutPx > 0) console.log(' ', e.size.padEnd(74), '|', e.dialog.padEnd(32), `| box ${e.boxHeight} on ${e.screen} | cut ${e.cutPx} | title ${e.titleVisible ? 'visible' : 'CUT'} | close ${e.closeButtonVisible == null ? 'n/a' : e.closeButtonVisible + '%'} | worst: ${e.worstButton}`);
    const okSizes = [...new Set(res.extra.map(e => e.size))].filter(sz => !res.extra.some(e => e.size === sz && e.cutPx > 0)); console.log('  sizes where every dialog fits:', okSizes.join(' ; '));
    process.exit(0);
})().catch(e => { console.error('LAYOUT FAILED', e); process.exit(1); });
