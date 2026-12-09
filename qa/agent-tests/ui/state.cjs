'use strict';
// T4/T5 state-handling cases. usage: node state.cjs <m|d> [shots]
// Every case starts from a fresh boot and only uses buttons, except where a line says "direct call" (things a button cannot do:
// app backgrounding = app.hide(), timers = firing the recorded scheduleOnce callbacks, restart = boot() on the same storage).
const L = require('./lib.cjs'), fs = require('fs'), path = require('path');
const size = process.argv[2] || 'm', SHOTS = process.argv[3] === 'shots', [FW, FH] = L.SIZES[size], M = size === 'm';
const results = [], asyncErrors = []; process.on('unhandledRejection', e => asyncErrors.push(e));
const CONT = M ? '继续' : '继续这一生';
let rand = L.rng(1);
async function fresh(ads = true, net = 'online', seed = 5) { L.Ads.setTest(ads); L.fakeNet(net); L.setSeed(seed); rand = L.rng(seed); delete global.wx; delete global.tap; const a = L.boot(FW, FH); await L.settle(); return a; }
async function restart() { const a = L.boot(FW, FH, true); await L.settle(); return a; }
async function born(app, mode = 'world') { L.tap(app, L.has(app, '再出生一次') ? '再出生一次' : '出生', true); L.tap(app, mode === 'china' ? '中国 · 14亿人之一' : '世界 · 80亿人之一', true); await L.settle(); }
async function start(app, mode) { await born(app, mode); L.tap(app, '开始这一生', true); }
const choices = app => L.tappables(app).filter(t => !/看一段视频/.test(t.text));
// move on with buttons; stop when a decision is open and age >= minAge (pending=true) or when age >= minAge with nothing open
async function go(app, minAge, pending) { for (let i = 0; i < 4000 && app.screen === 'life'; i++) { if (app.s.pending) { if (pending && app.s.age >= minAge) return true; const c = choices(app); L.tapItem(c[Math.floor(rand() * c.length)]); } else { if (!pending && app.s.age >= minAge) return true; L.tap(app, '下一个'); } } await L.settle(); return false; }
async function finish(app) { await go(app, 999, false); await L.settle(); if (app.screen !== 'result') throw new Error('life did not finish'); }
function leave(app) { if (M) { L.tap(app, '⋯', true); L.tap(app, '保存并离开', true); } else L.tap(app, '保存并离开', true); }
const entries = app => L.tappables(app).filter(i => !/^(返回|随机遇见一段|更早的 ›)$/.test(i.text));
const COUNTRIES = (L.Data.default || L.Data).countries;
const live = () => L.E.load(), views = () => JSON.parse(L.cc.__store.get('one-life.views') || '{}');
async function test(id, what, fn) { asyncErrors.length = 0; const notes = []; let verdict = 'PASS'; const ctx = { note: s => notes.push(s), fail: s => { verdict = 'FAIL'; notes.push('FAIL: ' + s); }, expect: (c, s) => { if (!c) { verdict = 'FAIL'; notes.push('FAIL: ' + s); } return c; } };
    try { await fn(ctx); await L.settle(); } catch (e) { verdict = 'ERROR'; notes.push('exception: ' + String(e && e.stack || e).split('\n').slice(0, 3).join(' | ')); }
    for (const e of asyncErrors) { verdict = 'ERROR'; notes.push('async exception: ' + String(e && e.stack || e).split('\n')[0]); }
    results.push({ id, size, what, verdict, notes }); console.log(`${verdict.padEnd(5)} ${id} [${size}] ${what}` + notes.map(n => '\n        - ' + n).join('')); }
const shot = (app, name, full) => { if (SHOTS) L.draw(app, size + '-' + name, full); };
const adCounter = () => { const real = L.Ads.default.show; let n = 0; L.Ads.default.show = (...a) => { n++; return real(...a); }; return { get n() { return n; }, restore: () => { L.Ads.default.show = real; } }; };

(async () => {
    // ---------------- guest life, then home ----------------
    await test('S1a', 'own life in progress → open a memorial card (guest) → home → continue', async t => {
        const app = await fresh(); await start(app); await go(app, 20, false); leave(app); await L.settle(); const before = JSON.stringify(live()), id = app.s.id, age = app.s.age;
        L.tapItem(L.tappables(app).find(i => i.card)); await L.settle(); t.expect(app.screen === 'result' && !!app.guest, 'guest result page did not open');
        for (let i = 0; i < 200; i++) app.update(.25);   // direct call: frames passing while the guest page is open
        t.expect(app.s.id === id && app.s.age === age, 'own life changed while viewing a guest'); t.expect(JSON.stringify(live()) === before, 'stored life changed while viewing a guest');
        t.expect(!L.tappables(app).some(i => /再出生一次|回到最后一个抉择|同样的出生/.test(i.text)), 'guest page shows own-life buttons');
        L.tap(app, '回到首页', true); await L.settle(); t.expect(L.has(app, CONT), 'home does not offer to continue'); L.tap(app, CONT, true); t.expect(app.screen === 'life' && app.s.id === id && app.s.age === age, 'life not resumed at the same age');
    });
    await test('S1b', 'guest via 众生 list and via 随机遇见一段, from a finished own life', async t => {
        const app = await fresh(); await start(app); await finish(app); const id = app.s.id, snap = JSON.stringify(live());
        L.tap(app, '看看别人的人生', true); await L.settle(); L.tapItem(L.tappables(app)[2]); await L.settle(); t.expect(!!app.guest, 'list entry did not open a guest');
        L.tap(app, '再看一段', true); await L.settle(); L.tap(app, '随机遇见一段', true); await L.settle(); t.expect(!!app.guest && app.guest.sharedId === 'id2', 'random did not open the guest life');
        L.tap(app, '回到首页', true); await L.settle(); t.expect(app.s.id === id && JSON.stringify(live()) === snap, 'own finished life changed'); t.expect(L.E.loadArchive().length === 1, 'archive changed: ' + L.E.loadArchive().length);
    });
    // ---------------- archive while a life is in progress ----------------
    await test('S2a', 'life in progress → home → 珍藏 → open an old life → 回到首页: can the running life still be continued?', async t => {
        const app = await fresh(); await start(app); await finish(app); await start(app); await go(app, 20, false); const id = app.s.id, age = app.s.age; leave(app); await L.settle();
        t.expect(L.has(app, CONT), 'precondition: home offers to continue'); shot(app, 'P0-1-home-before', false);
        L.tap(app, '珍藏'); L.tapItem(L.tappables(app)[0]); await L.settle(); t.expect(app.screen === 'result', 'old life did not open'); L.tap(app, '回到首页', true); await L.settle(); shot(app, 'P0-2-home-after-archive', false);
        const cont = L.has(app, CONT); t.expect(cont, `home no longer offers "${CONT}" — the main button reads "${(L.tappables(app).find(i => ['出生', '继续', '继续这一生'].includes(i.text)) || {}).text}"; app.s is now the archived life (${app.s.name}, mode ${app.s.mode})`);
        const stored = live(); t.note(`storage still holds the running life at this moment: ${stored && stored.id === id && stored.mode === 'life'}`);
        if (!cont) { L.tap(app, '出生', true); L.tap(app, '世界 · 80亿人之一', true); await L.settle(); const now = live(); t.expect(now && now.id === id, `after pressing 出生 and choosing a mode the stored life is a new birth (${now && now.name}); the running life (age ${age}) is gone from storage and is not in the archive (${L.E.loadArchive().some(a => a.id === id)})`); }
    });
    await test('S2b', 'same as S2a, then the app goes to the background (direct call app.hide()) instead of pressing 出生', async t => {
        const app = await fresh(); await start(app); await finish(app); await start(app); await go(app, 20, false); const id = app.s.id; leave(app); await L.settle();
        L.tap(app, '珍藏'); L.tapItem(L.tappables(app)[0]); await L.settle(); app.hide(); const stored = live();
        t.expect(stored && stored.id === id, `after hide() the stored "current life" is ${stored && stored.name} (mode ${stored && stored.mode}) — the running life was overwritten by the archived one`);
        const again = await restart(); t.expect(L.has(again, CONT), 'after a restart the home page does not offer to continue');
    });
    await test('S2c', 'archive holds more than 4 lives: are all of them reachable?', async t => {
        const app = await fresh(); for (let i = 0; i < 6; i++) { await start(app); await finish(app); } L.tap(app, '追思馆', true); const n = L.tappables(app).length - 1;
        t.expect(n === L.E.loadArchive().length, `archive stores ${L.E.loadArchive().length} lives, the dialog lists ${n} and has no paging button`); shot(app, 'archive-6-lives', false);
    });
    // ---------------- take-back ----------------
    await test('S3a', 'take-back (悔一步) three times, then a fourth', async t => {
        const app = await fresh(true); await start(app); await go(app, 0, true); t.expect(!L.has(app, '回到上一个抉择'), 'take-back offered on the first decision of a life');
        let used = 0, fourth = false;
        for (let round = 0; round < 12 && app.screen === 'life'; round++) {
            const prev = { id: app.s.pending.id, age: app.s.age }; L.tapItem(choices(app)[0]); if (!(await go(app, 0, true))) break;
            const back = L.find(app, '回到上一个抉择')[0];
            if (used < 3) { if (!t.expect(!!back, 'take-back missing although only ' + used + ' used')) break; L.tapItem(back); await L.settle(); used++;
                t.expect(app.s.pending && app.s.pending.id === prev.id && app.s.age === prev.age, `take-back #${used} did not return to decision ${prev.id}@${prev.age} (now ${app.s.pending && app.s.pending.id}@${app.s.age})`); t.expect(app.undo.used === used, 'used counter = ' + app.undo.used);
                t.expect(JSON.stringify(live().pending) === JSON.stringify(app.s.pending), 'stored life not rolled back'); }
            else { fourth = true; t.expect(!back, 'a fourth take-back is offered'); break; }
        }
        t.expect(used === 3 && fourth, `used ${used}, reached fourth check ${fourth}`);
    });
    await test('S3b', 'take-back button right after a take-back (same decision again)', async t => {
        const app = await fresh(true); await start(app); await go(app, 0, true); L.tapItem(choices(app)[0]); await go(app, 0, true); L.tap(app, '回到上一个抉择'); await L.settle();
        const again = L.find(app, '回到上一个抉择')[0], before = JSON.stringify(app.s); if (!again) { t.note('button not shown on the restored decision'); return; }
        L.tapItem(again); await L.settle(); t.expect(!(JSON.stringify(app.s) === before && app.undo.used === 2), 'the restored decision still shows the take-back button; pressing it plays an ad, burns a second use (used=' + app.undo.used + ' of 3) and changes nothing');
    });
    await test('S3c', 'take-back from the result page (回到最后一个抉择)', async t => {
        const app = await fresh(true); await start(app); await finish(app); const id = app.s.id, endAge = app.s.age, submits = () => L.calls.filter(c => c[0] === 'submit').length, s0 = submits();
        if (!L.has(app, '回到最后一个抉择')) { t.note('life ended without any decision; nothing to take back'); return; }
        L.tap(app, '回到最后一个抉择'); await L.settle(); t.expect(app.screen === 'life' && app.s.id === id && !!app.s.pending, 'did not return into the life at a decision');
        const arch = L.E.loadArchive().find(a => a.id === id); t.note(`while the life is running again the archive still lists it as finished at ${arch && arch.age} (珍藏 shows it as over)`);
        await finish(app); await L.settle(); t.expect(L.E.loadArchive().filter(a => a.id === id).length === 1, 'archive has duplicates of the life'); t.note(`ended at ${endAge} first, ${app.s.age} second; Net.submit called ${submits() - s0 + 1} times for the one life (server gets both endings)`);
    });
    await test('S3d', 'take-back when the ad is refused / closed early', async t => {
        const app = await fresh(true); await start(app); await go(app, 0, true); L.tapItem(choices(app)[0]); await go(app, 0, true); const real = L.Ads.default.show; L.Ads.default.show = async () => false;
        const before = JSON.stringify(app.s); L.tap(app, '回到上一个抉择'); await L.settle(); L.Ads.default.show = real; t.expect(JSON.stringify(app.s) === before && app.undo.used === 0, 'state changed without a finished ad'); t.note('no message is shown when the ad does not finish; the dialog just stays');
    });
    // ---------------- birth: reroll / relive ----------------
    await test('S4', 'reroll birth with an ad; and without one', async t => {
        const app = await fresh(true); await born(app); const a = app.s.id, ads = adCounter(); L.tap(app, '换一次出生'); await L.settle(); t.expect(app.s.id !== a && app.screen === 'birth' && live().id === app.s.id && ads.n === 1, 'reroll did not create and store a new birth after one ad');
        const b = app.s.id; L.tap(app, '返回', true); await L.settle(); L.tap(app, '出生', true); L.tap(app, '世界 · 80亿人之一', true); await L.settle(); ads.restore();
        t.note(`返回 → 出生 → mode gives another new birth (${app.s.id !== b}) with ${ads.n - 1} extra ads: the paid reroll can be had for free in three taps`);
        const off = await fresh(false); await born(off); t.expect(!L.has(off, '换一次出生'), 'reroll button visible with ads off');
    });
    await test('S5', 'relive the same birth (同样的出生再活一次), world and China', async t => {
        for (const mode of ['world', 'china']) { const app = await fresh(true, 'online', mode === 'world' ? 5 : 9); L.tap(app, '约30分钟', true); L.tap(app, '这一生不出现战乱'); await born(app, mode); const first = L.labels(app), d0 = app.s.duration, y0 = app.s.yearSec; L.tap(app, '开始这一生', true); await finish(app); const o = app.s;
            L.tap(app, '同样的出生再活一次'); await L.settle(); t.expect(app.screen === 'birth' && app.s.id !== o.id, mode + ': not on a new birth page'); const second = L.labels(app), diff = first.filter(x => !second.includes(x)).concat(second.filter(x => !first.includes(x)));
            t.expect(diff.length === 0 && app.s.seed0 === o.seed0 && app.s.opt.mode === mode && app.s.opt.gentle === true, mode + ': birth page differs: ' + diff.slice(0, 6).join(' / '));
            t.expect(app.s.duration === d0, `${mode}: the first life was set to ${d0} minutes (1 year ≈ ${Math.round(y0)} s); the relived one runs at ${app.s.duration} minutes (1 year ≈ ${Math.round(app.s.yearSec)} s) — the chosen length is not carried over`);
            t.expect(app.undo === null, mode + ': undo of the previous life survives'); L.tap(app, '开始这一生', true); await finish(app); t.expect(app.s.name === o.name, mode + ': second run broken'); t.note(`${mode}: ${o.name} lived to ${o.age}, relived to ${app.s.age}`); }
    });
    // ---------------- daily views ----------------
    await test('S6a', 'viewPass: 3 free per day, 4th asks for an ad and grants 5, ads on', async t => {
        const app = await fresh(true), ads = adCounter(), seq = []; for (let i = 0; i < 10; i++) { L.tap(app, '众生'); await L.settle(); L.tapItem(entries(app)[i % 6]); await L.settle(); seq.push(ads.n + ':' + views().left + (app.guest ? '' : '!')); L.tap(app, '回到首页', true); await L.settle(); }
        ads.restore(); t.expect(seq.join(' ') === '0:2 0:1 0:0 1:4 1:3 1:2 1:1 1:0 2:4 2:3', 'ads:left after each view = ' + seq.join(' '));
        L.cc.__store.set('one-life.views', JSON.stringify({ day: '2000-01-01', left: 0 })); L.tap(app, '众生'); await L.settle(); L.tapItem(entries(app)[0]); await L.settle(); t.expect(views().left === 2, 'a new day did not reset to 3'); t.note('the day is taken from new Date().toISOString(), i.e. UTC: for a player in China the three free views come back at 08:00, not at midnight (read from code, not run)');
    });
    await test('S6b', 'viewPass with ads off: unlimited', async t => { const app = await fresh(false), ads = adCounter(); let ok = 0; for (let i = 0; i < 12; i++) { L.tap(app, '众生'); await L.settle(); L.tapItem(entries(app)[i % 6]); await L.settle(); if (app.guest) ok++; L.tap(app, '回到首页', true); await L.settle(); } ads.restore(); t.expect(ok === 12 && ads.n === 0, `opened ${ok}/12, ads ${ads.n}`); t.note('stored counter runs negative: left=' + views().left); });
    await test('S6c', 'viewPass when the life cannot be fetched, and when the ad is refused', async t => {
        const app = await fresh(true); L.Net.default.get = async () => null; for (let i = 0; i < 3; i++) { L.tap(app, '众生'); await L.settle(); L.tapItem(entries(app)[0]); await L.settle(); t.expect(!app.guest && L.modalTitle(app) === '别人的人生', 'unexpected navigation'); L.tap(app, '返回', true); }
        t.expect(views().left === 3, `three failed fetches used up the three free views (left=${views().left}) and showed no message`);
        L.fakeNet('online'); const real = L.Ads.default.show; L.Ads.default.show = async () => false; L.tap(app, '众生'); await L.settle(); L.tapItem(entries(app)[0]); await L.settle(); L.Ads.default.show = real; t.expect(!app.guest, 'guest opened without a finished ad'); t.note('refused ad: the tap does nothing and says nothing');
    });
    // ---------------- language ----------------
    await test('S7a', 'language button while the Traditional table is incomplete (as shipped)', async t => {
        const app = await fresh(); t.expect(L.Hant.ready() === false, 'table unexpectedly complete'); L.tap(app, '简体中文'); t.expect(L.modalTitle(app) === '画面与语言' && L.labels(app).some(s => s.includes('目前只有简体中文')), 'no explanation dialog'); if (M) shot(app, 'language-not-ready', false);
        L.tap(app, '知道了', true); t.expect(app.lang === 'hans' && !L.cc.__store.has('one-life.lang') && app.screen === 'home' && !app.overlay, 'language state changed'); t.note('the button is always drawn (mobile 290x86 at the very top) although the source comment says the switch should not appear before the table is ready');
        L.cc.__store.set('one-life.lang', 'hant'); const b = await restart(); t.expect(!L.labels(b).some(s => /undefined/.test(s)) && L.has(b, '繁體中文'), 'stored hant + incomplete table breaks the home page'); t.note('with one-life.lang=hant stored and an incomplete table the button reads 繁體中文 while all text stays Simplified; pressing it only shows the "not ready" dialog, so the label can never be switched back');
    });
    await test('S7b', 'language toggle with a table forced complete (harness-only change to the compiled copy)', async t => {
        const app = await fresh(); const T = L.Hant.table, keep = { ...T }; T.complete = true; T.chars = '国國这這亿億么麼'; T.phrases = { '出生': '出世' };
        try { L.tap(app, '简体中文'); await L.settle(); const txt = L.labels(app); t.expect(app.lang === 'hant' && L.cc.__store.get('one-life.lang') === 'hant', 'lang not stored'); t.expect(txt.includes('出世') && txt.some(s => s.includes('80億')) && !txt.some(s => /[国这亿么]/.test(s)), 'labels not converted: ' + txt.filter(s => /[国这亿么]/.test(s)).slice(0, 4).join(' / '));
            const b = await restart(); t.expect(b.lang === 'hant' && L.has(b, '繁體中文'), 'not kept after restart'); L.tap(b, '出世', true); L.tap(b, '世界 · 80億人之一', true); await L.settle(); L.tap(b, '始這一生'); t.expect(b.screen === 'life', 'could not start a life in Traditional'); L.tap(b, '下一个'); t.expect(!L.labels(b).some(s => /[国这亿么]/.test(s)), 'life page has unconverted text: ' + L.labels(b).filter(s => /[国这亿么]/.test(s)).slice(0, 3).join(' / '));
            const c = await restart(); L.tap(c, '繁體中文'); await L.settle(); const b2 = b; void b2; t.expect(c.lang === 'hans' && L.has(c, '简体中文'), 'did not switch back'); return;
            L.tap(b, '繁體中文'); await L.settle(); t.expect(b.lang === 'hans' && L.has(b, '简体中文'), 'did not switch back'); }
        finally { Object.assign(T, keep); }
    });
    // ---------------- origin picker ----------------
    await test('S8', 'compare-birthplace picker: page to the last page, pick, reopen', async t => {
        const app = await fresh(); L.tap(app, '拿来对比的出生地'); const pages = Math.ceil(COUNTRIES.length / 8); let n = 1; while (L.has(app, '下一页')) { L.tap(app, '下一页'); n++; if (n > 60) break; }
        const txt = L.labels(app); t.expect(n === pages && txt.includes(pages + ' / ' + pages), `reached page ${n}, expected ${pages}`); t.expect(L.has(app, '上一页') && !L.has(app, '下一页'), 'last page buttons wrong');
        const items = L.tappables(app).filter(i => !/上一页|返回/.test(i.text)); t.expect(items.length === (COUNTRIES.length % 8 || 8), 'last page has ' + items.length + ' places');
        const pickName = items[items.length - 1].text; L.tapItem(items[items.length - 1]); await L.settle(); t.expect(!app.overlay && L.has(app, '拿来对比的出生地：' + pickName), 'choice not shown on the home button'); t.expect(L.cc.__store.get('one-life.origin') === app.options.origin, 'choice not stored');
        L.tap(app, '拿来对比的出生地'); t.expect(L.labels(app).includes('1 / ' + pages), 'reopen page'); t.note(`reopening always starts on page 1; the chosen place (${pickName}) is on page ${pages}, ${pages - 1} taps away, and there is no search or jump`);
        L.tap(app, '返回', true); const b = await restart(); t.expect(L.has(b, '拿来对比的出生地：' + pickName), 'choice lost after restart');
        await start(b); await finish(b); t.expect(L.labels(b).some(s => s.startsWith('如果生在' + pickName)), 'result page has no comparison line for ' + pickName);
    });
    // ---------------- film ----------------
    await test('S9', 'replay film: next to the end, past the end, close, stale timers (timers fired by hand)', async t => {
        const app = await fresh(); await start(app); await finish(app); const frames = L.E.memorial(app.s).album.length; if (!frames) { t.note('no album'); return; }
        const fire = () => { const list = app.__timers.splice(0); list.forEach(x => x.fn()); return list.length; }; app.__timers.length = 0;
        L.tap(app, '回放这一生'); t.expect(app.__timers.length === (frames > 1 ? 1 : 0) && app.__timers.every(x => x.t === 3.2), 'auto-advance timer not scheduled once'); t.expect(L.labels(app).includes('1 / ' + frames), 'frame counter');
        let auto = 1; while (fire() && auto < 99) auto++; t.expect(auto === frames && L.labels(app).some(s => s.startsWith(frames + ' / ' + frames + '　·　这一生走到了这里')) && !L.has(app, '下一幕') && app.__timers.length === 0, `auto-advance stopped at ${auto}/${frames}`);
        L.tap(app, '关闭', true); t.expect(!app.overlay, 'not closed');
        L.tap(app, '回放这一生'); const stale = app.__timers.splice(0); L.tap(app, '下一幕'); L.tap(app, '上一幕'); const c1 = L.collect(app).items.length; stale.forEach(x => x.fn()); t.expect(L.labels(app).includes('1 / ' + frames) && L.collect(app).items.length === c1, 'a stale timer moved the film after manual paging'); t.expect(app.__timers.length === 0, 'manual paging scheduled auto-advance');
        L.tap(app, '关闭', true); L.tap(app, '回放这一生'); const pend = app.__timers.splice(0); L.tap(app, '关闭', true); const c2 = L.collect(app).items.length, root = app.root.children.length; pend.forEach(x => x.fn()); t.expect(!app.overlay && L.collect(app).items.length === c2 && app.root.children.length === root && app.__timers.length === 0, 'timer redrew the film after it was closed');
        L.tap(app, '回放这一生'); const p3 = app.__timers.splice(0); L.tap(app, '关闭', true); L.tap(app, '追思馆', true); p3.forEach(x => x.fn()); t.expect(L.modalTitle(app) === '过去的人生', 'stale film timer replaced another dialog'); L.tap(app, '返回', true);
        let msg = 'no exception'; try { app.film(app.s, frames + 3, false); } catch (e) { msg = 'throws ' + String(e).slice(0, 70); } t.note(`direct call film(s, ${frames + 3}) — an index past the end, which no button can produce — ${msg}`);
        app.film(app.s, frames, false); t.note(`direct call film(s, ${frames}) (one past the end) draws the last scene with the counter "${L.labels(app).find(s => / \/ \d+/.test(s))}" and a close button: ${L.has(app, '关闭')}`);
    });
    // ---------------- share button ----------------
    await test('S10', 'share button (发给好友) visibility: platform × network × page', async t => {
        const rows = [];
        for (const plat of ['none', 'wx', 'tap-no-template', 'tap+template']) for (const net of ['online', 'offline']) {
            const app = await fresh(true, net); const sent = []; L.Platform.setTapTemplate(''); L.Platform.default.setTapTemplate && L.Platform.setTapTemplate('');
            if (plat === 'wx') global.wx = { shareAppMessage: o => sent.push(o) }; if (plat.startsWith('tap')) global.tap = { showShareboard: o => sent.push(o) }; if (plat === 'tap+template') L.Platform.setTapTemplate('T1');
            await start(app); await finish(app); await L.settle(); const own = L.has(app, '发给好友'), can = L.Platform.canShare(), expOwn = can && net === 'online';
            t.expect(own === expOwn, `${plat}/${net}/own: button ${own}, expected ${expOwn}`);
            if (own) { L.tap(app, '发给好友'); t.expect(sent.length === 1 && JSON.stringify(sent[0]).includes('life=' + app.s.sharedId), `${plat}: share payload ${JSON.stringify(sent)}`); }
            let guest = null; if (net === 'online') { L.tap(app, '看看别人的人生', true); await L.settle(); L.tapItem(L.tappables(app)[2]); await L.settle(); guest = L.has(app, '发给好友'); t.expect(guest === can, `${plat}/online/guest: button ${guest}, expected ${can}`); }
            rows.push(`${plat}/${net}: own=${own} guest=${guest}`); delete global.wx; delete global.tap; L.Platform.setTapTemplate('');
        }
        t.note(rows.join('; '));
    });
    await test('S10b', 'own result page re-renders when the upload answers late (share platform present) while a dialog is open', async t => {
        const app = await fresh(true); global.wx = { shareAppMessage() { } }; let release; L.Net.default.submit = () => new Promise(r => { release = r; }); await start(app); await finish(app); await L.settle();
        L.tap(app, '回放这一生'); const open = !!app.overlay; release({ id: 'late1' }); await L.settle(); delete global.wx;
        t.expect(!(open && !app.overlay), 'the film dialog the player had open was destroyed by the late re-render of the result page (and the page jumps back to the top)');
    });
    // ---------------- ad buttons ----------------
    await test('S11', 'ad buttons (▶ 看一段视频…) appear only when Ads.ready()', async t => {
        for (const on of [true, false]) { const app = await fresh(on); const seen = new Set(), grab = () => L.tappables(app).filter(i => /看一段视频/.test(i.text)).forEach(i => seen.add(i.text)); await born(app); grab(); L.tap(app, '开始这一生', true);
            for (let i = 0; i < 4000 && app.screen === 'life'; i++) { if (app.s.pending) { grab(); L.tapItem(choices(app)[0]); } else L.tap(app, '下一个'); } await L.settle(); grab();
            const want = on ? ['▶ 看一段视频，换一次出生', '▶ 看一段视频，回到上一个抉择', '▶ 看一段视频，回到最后一个抉择', '▶ 看一段视频，同样的出生再活一次'] : []; t.expect(JSON.stringify([...seen].sort()) === JSON.stringify(want.sort()), `ads ${on}: saw ${JSON.stringify([...seen])}`); }
        // real path: unit id + platform object instead of the test switch
        const app = await fresh(false); let closeCb = null, shown = 0; global.tap = { createRewardedVideoAd: () => ({ onClose: f => { closeCb = f; }, onError() { }, show: () => { shown++; return Promise.resolve(); } }) }; L.Ads.setUnit('unit-1');
        try { t.expect(L.Ads.ready(), 'ready() false with unit + platform'); await born(app); const a = app.s.id; t.expect(L.has(app, '换一次出生'), 'reroll button missing on the real path'); L.tap(app, '换一次出生'); await L.settle(); closeCb({ isEnded: false }); await L.settle(); t.expect(app.s.id === a && shown === 1, 'reward given although the video was closed early');
            L.tap(app, '换一次出生'); await L.settle(); closeCb({ isEnded: true }); await L.settle(); t.expect(app.s.id !== a && shown === 2, 'no reward after a finished video'); }
        finally { L.Ads.setUnit(''); delete global.tap; }
    });
    // ---------------- late network answers ----------------
    await test('S12', 'memorial card tapped, answer arrives after the player has started living', async t => {
        const app = await fresh(); let release; const real = L.Net.default.get; L.Net.default.get = id => new Promise(r => { release = () => real(id).then(r); }); L.tapItem(L.tappables(app).find(i => i.card)); await L.settle();
        await start(app); await go(app, 8, false); const age = app.s.age, id = app.s.id; release(); await L.settle();
        t.expect(app.screen === 'life', `the late answer pulled the player off the life page onto the ${app.guest ? 'guest ' : ''}${app.screen} page`); L.tap(app, '回到首页', true); await L.settle(); L.tap(app, CONT, true); t.expect(app.s.id === id && app.s.age === age, 'own life damaged');
    });
    // ---------------- settings ----------------
    await test('S13', 'settings: length, draw method, no-war, currency — applied to the next life, kept after restart?', async t => {
        const app = await fresh(); L.tap(app, '约90分钟', true); L.tap(app, M ? '现在活着的80亿人' : '现在活着的人', true); L.tap(app, '这一生不出现战乱'); L.tap(app, '金额显示'); await L.settle();
        t.expect(L.has(app, '✓ 这一生不出现战乱') && L.has(app, '金额显示：人民币'), 'toggles not reflected on the buttons'); await start(app); const o = app.s.opt; t.expect(app.s.duration === 90 && o.draw === 'pop' && o.gentle === true, 'options not applied: ' + JSON.stringify(o) + ' duration ' + app.s.duration);
        await go(app, 30, false); if (M) { L.tap(app, '⋯', true); L.tap(app, '身份纪录'); } const money = L.labels(app).filter(s => /净资产|年收入/.test(s)).join(' '); t.expect(/约¥|—/.test(money) && !/US\$/.test(money), 'currency not applied: ' + money); if (M) L.tap(app, '知道了', true);
        leave(app); const b = await restart(); const kept = L.has(b, '✓ 这一生不出现战乱') && L.has(b, '金额显示：人民币'); t.expect(kept, `after a restart the settings are back to defaults (duration ${b.options.duration}, draw ${b.options.draw}, no-war ${b.options.gentle}, currency ${b.options.currency}); only the compare-birthplace, language and music are stored`);
    });
    await test('S14', 'pause, speed, auto-decide, focus, save: state and storage', async t => {
        const app = await fresh(); await start(app); await go(app, 12, false); const P = L.tappables(app).find(i => /❚❚/.test(i.text)); L.tapItem(P); t.expect(app.s.paused && live().paused, 'pause not stored'); const a0 = app.s.age + app.s.part; for (let i = 0; i < 400; i++) app.update(.25); t.expect(app.s.age + app.s.part === a0, 'time runs while paused');
        L.tapItem(L.tappables(app).find(i => /^▶/.test(i.text))); for (const sp of M ? [1, 2, 4, 8, 12, 16] : [1, 2, 4, 8, 16]) { L.tap(app, sp + '×', true); t.expect(app.s.speed === sp && live().speed === sp, 'speed ' + sp); }
        const b0 = app.s.age + app.s.part; app.update(.25); if (!app.s.pending) t.expect(Math.abs(app.s.age + app.s.part - b0 - .25 * 16 / app.s.yearSec) < 1e-6, 'one 0.25 s frame at 16× moved ' + (app.s.age + app.s.part - b0) + ' years');
        const f = L.tappables(app).filter(i => Object.values(L.E.focusLabels).includes(i.text)); t.expect(f.length >= 3, 'focus buttons: ' + f.length); if (app.s.pending) L.tapItem(choices(app)[0]); const pickF = L.tappables(app).filter(i => Object.values(L.E.focusLabels).includes(i.text)).pop(); L.tapItem(pickF); t.expect(L.E.focusLabels[app.s.focus] === pickF.text && live().focus === app.s.focus, 'focus not applied');
        if (M) { L.tap(app, '⋯', true); L.tap(app, '自动抉择：关'); t.expect(app.s.auto === true && !app.overlay, 'auto not on'); let modals = 0; for (let i = 0; i < 3000 && app.screen === 'life'; i++) { app.update(.25); if (app.overlay) modals++; } t.expect(modals === 0 && app.screen === 'result', `with auto on: ${modals} frames showed a dialog, ended on ${app.screen}`); }
        else t.expect(L.has(app, '自动抉择'), 'the desktop life page has no 自动抉择 switch at all (mobile has it in the ⋯ menu)');
    });
    await test('S15', 'pauses at 5 / 15 / 30 / 50 / 70 when time runs by itself (update loop, 16×)', async t => {
        const seen = {}; let lives = 0; for (let k = 0; k < 6; k++) { const app = await fresh(true, 'online', 30 + k); await start(app, k % 2 ? 'china' : 'world'); L.tap(app, '16×', true); const mine = [];
            for (let i = 0; i < 20000 && app.screen === 'life'; i++) { if (app.s.pending) { const m = /^reflect(\d+)$/.exec(app.s.pending.id); if (m) { mine.push(+m[1]); t.expect(app.s.age === +m[1] && L.modalTitle(app) === m[1] + '岁，停一停' && choices(app).length === 3, 'reflect dialog wrong at ' + app.s.age); const before = app.s.age + app.s.part; for (let j = 0; j < 50; j++) app.update(.25); t.expect(app.s.age + app.s.part === before, 'time ran under the dialog'); } L.tapItem(choices(app)[0]); } else app.update(.25); }
            lives++; for (const a of [5, 15, 30, 50, 70]) if (app.s.age > a) { seen[a] = (seen[a] || 0) + 1; t.expect(mine.includes(a), `life ${k} died at ${app.s.age} without the pause at ${a}`); } }
        t.note(`${lives} lives; pauses shown: ${JSON.stringify(seen)}`);
    });
    await test('S16', 'flower on a guest page; offline flower', async t => {
        const app = await fresh(); L.tapItem(L.tappables(app).find(i => i.card)); await L.settle(); for (let i = 0; i < 5; i++) L.tap(app, '献一朵花', true); await L.settle(); t.expect(L.labels(app).includes('已有 9 人献花'), 'count not updated'); t.note(`5 taps sent ${L.calls.filter(c => c[0] === 'flower').length} flower requests — nothing on the client limits repeated flowers for one life`);
        L.fakeNet('offline'); L.tap(app, '献一朵花', true); await L.settle(); t.note('offline: the tap changes nothing and gives no message');
    });
    await test('S17', 'restart with a life in every phase (birth page, mid-life with a decision open, finished)', async t => {
        let app = await fresh(); await born(app); app = await restart(); t.expect(app.screen === 'home' && L.has(app, '出生'), 'birth-phase restart'); t.note('a birth that was shown but not started is dropped on restart (home says 出生 again)');
        await start(app); await go(app, 10, true); const pend = app.s.pending.id, id = app.s.id; app.hide(); app = await restart(); t.expect(app.s && app.s.id === id && app.s.pending && app.s.pending.id === pend, 'decision lost on restart'); L.tap(app, CONT, true); t.expect(L.modalTitle(app) === app.s.pending.title, 'decision dialog not reopened');
        t.expect(!L.has(app, '回到上一个抉择'), 'take-back offered after restart'); t.note('take-back history is memory only: after a restart the previous decision can no longer be taken back, and the three-per-life count starts again at 0');
        await finish(app); app = await restart(); t.expect(app.screen === 'home' && L.has(app, '出生') && L.E.loadArchive().length === 1, 'finished-life restart');
    });
    await test('S18', 'launched from a share link (?life=…) while an own life is in progress', async t => {
        let app = await fresh(); await start(app); await go(app, 15, false); const id = app.s.id, age = app.s.age; leave(app); const S = L.buildSample(), real = L.Net.default.get; L.Net.default.get = async q => (q === 'abc123xyz' ? { ...S[1], id: q } : real(q));
        global.location = { search: '?life=abc123xyz' }; try { app = await restart(); } finally { delete global.location; }
        t.expect(app.screen === 'result' && app.guest && app.guest.sharedId === 'abc123xyz' && L.has(app, '献一朵花'), 'shared life not shown at launch'); t.expect(app.s && app.s.id === id, 'own life not loaded behind it');
        L.tap(app, '回到首页', true); await L.settle(); L.tap(app, CONT, true); t.expect(app.screen === 'life' && app.s.age === age, 'own life not resumable after the shared one');
        global.location = { search: '?life=doesnotexist' }; L.Net.default.get = async () => null; try { app = await restart(); } finally { delete global.location; } t.expect(app.screen === 'home' && !app.guest, 'unknown shared id breaks the launch'); t.note('an unknown or unreachable shared life simply opens the home page, with no message');
    });
    await test('S19', 'home settings tap: is the scroll position kept? (stub only records scrollToOffset calls)', async t => {
        const app = await fresh(); app.scroll.scrollToOffset({ x: 0, y: 3300 }); L.tap(app, '约30分钟', true); t.expect(app.scroll.getScrollOffset().y === 3300, `the page was rebuilt with a new scroll view and no scrollToOffset call (offset now ${app.scroll.getScrollOffset().y}); the life page does restore its offset, the home page does not — on a real device the player is probably thrown back to the top after every settings tap (${M ? 'settings sit at y≈3280–4400 of a 5040 px page' : 'settings sit at y≈1650–2300 of a 2420 px page'}). Needs a check in the engine.`);
    });
    fs.mkdirSync(path.join(__dirname, 'out'), { recursive: true }); fs.writeFileSync(path.join(__dirname, 'out', 'state_' + size + '.json'), JSON.stringify(results, null, 1));
    const c = {}; results.forEach(r => c[r.verdict] = (c[r.verdict] || 0) + 1); console.log('\n' + size, JSON.stringify(c)); process.exit(0);
})().catch(e => { console.error('STATE FAILED', e); process.exit(1); });
