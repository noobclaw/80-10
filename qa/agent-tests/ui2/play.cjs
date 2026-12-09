'use strict';
// T2 playthroughs through buttons only. usage: node play.cjs <m|d> <world|china> <ads:on|off> <net:online|offline> [lives=30] [seed=1]
// Each life: 出生 / 再出生一次 → mode button → 开始这一生 → every decision answered with a dialog button → result page.
// Time is moved either with the 下一个 button or by calling update(0.25) the way the engine's frame loop would (style rotates per life).
const L = require('./lib.cjs'), fs = require('fs'), path = require('path');
const [size = 'm', mode = 'world', ads = 'on', net = 'online', livesArg = '30', seedArg = '1'] = process.argv.slice(2), tag = [size, mode, 'ads-' + ads, net, 's' + seedArg].join('_');
const [FW, FH] = L.SIZES[size], LIVES = +livesArg, SEED = +seedArg; L.Ads.setTest(ads === 'on'); L.fakeNet(net);
const asyncErrors = []; process.on('unhandledRejection', e => asyncErrors.push(e)); process.on('uncaughtException', e => asyncErrors.push(e));
const out = { tag, lives: 0, completed: 0, exceptions: [], failures: [], layout: {}, badText: {}, stats: { decisions: 0, takeBacks: 0, rerolls: 0, films: 0, filmFrames: 0, updateTicks: 0, nextTaps: 0, focusTaps: 0, pauseTaps: 0, autoLives: 0, maxChoices: 0, young: 0, adResultChecked: 0, maxTail: 0, sens: 0, sensIds: {}, backOffered: 0, latin: [], badNames: [], reflectSeen: {}, reflectMissed: [], autoModalWhileAuto: 0, ages: [] } };
const seenLayout = new Map();
function audit(app, where) {
    const col = L.collect(app); for (const c of L.checks(app, col)) { const key = where + '|' + c.check + '|' + c.text.replace(/\d+/g, '#') + '|' + c.where.replace(/\d+/g, m => String(Math.round(m / 20) * 20)); const e = seenLayout.get(key); if (!e) { seenLayout.set(key, c); (out.layout[where] = out.layout[where] || []).push(c); } else if (c.score > e.score) Object.assign(e, c); }
    const b = L.badText(app, col); if (b.length) { const set = out.badText[where] = out.badText[where] || []; for (const t of b) if (set.length < 60 && !set.includes(t)) set.push(t); }
    if (app.s) for (const nm of [app.s.name, ...(app.s.peers || []).map(p => p.name)]) if (/[A-Za-z\uAC00-\uD7AF\u3040-\u30FF]/.test(String(nm)) && out.stats.badNames.length < 30 && !out.stats.badNames.includes(nm)) out.stats.badNames.push(nm);
    for (const t of L.latinText(app, col)) if (out.stats.latin.length < 30 && !out.stats.latin.includes(t)) out.stats.latin.push(t);
    return col;
}
const fail = (life, msg, trail) => out.failures.push({ life, msg, trail: trail.slice(-8) });
(async () => {
    const t0 = L.realNow(), rand = L.rng(SEED * 7919); L.setSeed(SEED); let app = L.boot(FW, FH); await L.settle();
    for (let life = 0; life < LIVES; life++) {
        const trail = [], style = life % 3, act = (label, exact) => { trail.push(label); L.tap(app, label, exact); }; out.lives++;
        try {
            asyncErrors.length = 0;
            if (app.screen === 'result') act('再出生一次', true); else { if (app.screen !== 'home') throw new Error('not on home or result, screen=' + app.screen); if (life % 4 === 1) { act(['约30分钟', '约90分钟', '约1小时'][life % 3], true); } if (life % 5 === 2) act('这一生不出现战乱'); act('出生', true); }
            if (L.modalTitle(app) !== '这一次，出生在哪里？') throw new Error('birth chooser did not open: ' + L.modalTitle(app));
            audit(app, 'home + chooser'); act(mode === 'china' ? '中国 · 14亿人之一' : '世界 · 80亿人之一', true); await L.settle(1);
            if (app.screen !== 'birth' || !app.s || (app.s.opt && app.s.opt.mode) !== mode) throw new Error('birth page not shown for mode ' + mode);
            audit(app, 'birth');
            if (ads === 'on' && life % 5 === 0) { const before = app.s.id; act('另一种出生'); await L.settle(); if (app.s.id === before || app.screen !== 'birth') throw new Error('reroll did not give a new birth'); out.stats.rerolls++; audit(app, 'birth'); }
            else if (ads === 'off' && L.has(app, '另一种出生')) fail(life, 'reroll button visible with ads off', trail);
            act('开始这一生', true); if (app.screen !== 'life') throw new Error('life page not shown');
            let autoOn = false, usedAuto = false, shown = [], steps = 0, lastAudit = -99, undone = 0;
            if (style === 1) act('16×', true);
            if (style === 2 && life % 2 === 0) { if (size === 'm') act('⋯', true); act('自动抉择：关'); autoOn = usedAuto = true; out.stats.autoLives++; if (!app.s.auto) throw new Error('auto toggle did not switch on'); }
            for (; steps < 6000 && app.screen === 'life'; steps++) {
                const s = app.s;
                if (app.overlay && app.overlay.isValid !== false && s.pending) {
                    if (autoOn) out.stats.autoModalWhileAuto++;
                    const col = audit(app, 'life + decision'), title = L.modalTitle(app, col), opts = L.tappables(app, col), choices = opts.filter(t => !/看一段视频/.test(t.text)), back = opts.find(t => /回到上一个抉择/.test(t.text));
                    { const sm = /^(care|flee|ill-|resettle|reflect)/.exec(String(s.pending.id)); if (sm) { out.stats.sens++; out.stats.sensIds[sm[1]] = (out.stats.sensIds[sm[1]] || 0) + 1; if (back) fail(life, 'take-back ad button inside decision ' + s.pending.id, trail); } if (back) out.stats.backOffered++; }
                    if (title !== s.pending.title) throw new Error(`dialog title "${title}" is not the pending decision "${s.pending.title}"`);
                    if (choices.length !== s.pending.choices.length) throw new Error('choice buttons ' + choices.length + ' != ' + s.pending.choices.length);
                    out.stats.maxChoices = Math.max(out.stats.maxChoices, choices.length);
                    const m = /^reflect(\d+)$/.exec(s.pending.id); if (m) { shown.push(+m[1]); if (s.age !== +m[1]) fail(life, `reflect ${m[1]} shown at age ${s.age}`, trail); }
                    if (back && ads !== 'on') fail(life, 'take-back button visible with ads off', trail);
                    if (back && undone < 2 && rand() < .06) { trail.push('take-back'); L.tapItem(back); await L.settle(); undone++; out.stats.takeBacks++; continue; }
                    const pick = choices[Math.floor(rand() * choices.length)]; trail.push('choose:' + pick.text); L.tapItem(pick); out.stats.decisions++; continue;
                }
                if (app.overlay && app.overlay.isValid !== false) throw new Error('unexpected dialog on the life page: ' + L.modalTitle(app));
                if (steps - lastAudit > 25) { audit(app, s.age < 6 ? 'life/baby' : 'life/grown'); lastAudit = steps; }
                const r = rand();
                if (r < .04) { const f = L.tappables(app).filter(t => Object.values(L.E.focusLabels).includes(t.text)); if (f.length) { const p = f[Math.floor(rand() * f.length)]; trail.push('focus:' + p.text); L.tapItem(p); out.stats.focusTaps++; continue; } }
                if (r < .07) { const p = L.tappables(app).find(t => /❚❚/.test(t.text)); if (p) { trail.push('pause'); L.tapItem(p); if (!app.s.paused) throw new Error('pause did not pause'); const before = app.s.age + app.s.part; for (let k = 0; k < 40; k++) app.update(.25); if (app.s.age + app.s.part !== before) throw new Error('time moved while paused'); const q = L.tappables(app).find(t => /^▶/.test(t.text)); trail.push('resume'); L.tapItem(q); if (app.s.paused) throw new Error('resume did not resume'); out.stats.pauseTaps++; continue; } }
                if (r < .09 && size === 'm') { act('⋯', true); audit(app, 'life + menu'); act(rand() < .5 ? '返回这一生' : '身份记录'); if (app.overlay) { audit(app, 'life + info'); act('知道了', true); } continue; }
                if (r < .10 && size === 'm') { act('母亲（'); audit(app, 'life + info'); act('知道了', true); continue; }
                if (r < .105 && style !== 1) { trail.push('save-and-leave'); if (size === 'm') { act('⋯', true); act('保存并离开', true); } else act('保存并离开', true); if (app.screen !== 'home') throw new Error('save and leave did not go home'); const id = app.s.id; app = L.boot(FW, FH, true); await L.settle(); if (!app.s || app.s.id !== id || app.s.mode !== 'life') throw new Error('life not restored after restart'); act(size === 'm' ? '继续' : '继续这一生', true); if (app.screen !== 'life') throw new Error('continue did not open life'); if (style === 1) act('16×', true); continue; }
                if (style === 1 || (style === 2 && r < .5)) { if (s.paused) { const q = L.tappables(app).find(t => /^▶/.test(t.text)); L.tapItem(q); } for (let k = 0; k < 8 && app.screen === 'life' && !app.overlay; k++) { app.update(.25); out.stats.updateTicks++; } trail.push('update×8@' + app.s.age); }
                else { trail.push('next'); L.next(app); out.stats.nextTaps++; }
            }
            await L.settle();
            if (app.screen !== 'result') throw new Error('life did not reach the result page in 6000 steps (age ' + app.s.age + ')');
            // ----- result page must be complete -----
            const s = app.s, col = audit(app, 'result/own'), txt = L.labels(app, col), need = [s.name, '每一年的幸福', '留下的东西', '最后的时刻', '80亿分之一'];
            for (const n of need) if (!txt.some(t => t.includes(n))) fail(life, 'result page lacks "' + n + '"', trail);
            for (const b of ['再出生一次', '看看别人的人生', '我走过的人生', '回到首页']) if (!L.has(app, b)) fail(life, 'result page lacks button ' + b, trail);
            if (s.mode !== 'result' || !s.cause) fail(life, 'state is not a finished life', trail);
            if (!L.E.loadArchive().some(a => a.id === s.id)) fail(life, 'finished life is not in the archive', trail);
            if (!usedAuto) for (const a of [5, 15, 30, 50, 70]) { if (s.age > a && !shown.includes(a)) out.stats.reflectMissed.push({ life, age: a, died: s.age }); }
            for (const a of shown) out.stats.reflectSeen[a] = (out.stats.reflectSeen[a] || 0) + 1;
            const adBtn = L.tappables(app, col).filter(t => /看一段视频/.test(t.text)).map(t => t.text); if (ads !== 'on' && adBtn.length) fail(life, 'ad buttons with ads off: ' + adBtn.join(','), trail);
            { const adIt = L.tappables(app, col).filter(t => /看一段视频/.test(t.text)), memBottom = Math.max(...col.items.filter(i => i.layer === 'page' && i.kind === 'label' && !i.parent).map(i => i.y));
              if (s.age < 6) { out.stats.young++; if (adIt.length) fail(life, 'ad buttons on the result page of a life that ended at age ' + s.age + ': ' + adBtn.join(','), trail); }
              else if (ads === 'on') { if (!adBtn.some(t => /同样的出生再活一次/.test(t))) fail(life, 'relive button missing with ads on', trail); for (const b of adIt) if (b.y < memBottom) fail(life, 'ad button above memorial content: ' + b.text + ' y=' + Math.round(b.y) + ' memorial text down to ' + Math.round(memBottom), trail); out.stats.adResultChecked++; }
              out.stats.maxTail = Math.max(out.stats.maxTail, Math.round(L.tail(col))); }
            out.stats.ages.push(s.age);
            if (life % 4 === 0 && L.has(app, '回放这一生')) { act('回放这一生'); out.stats.films++; for (let k = 0; k < 40; k++) { audit(app, 'result/own + film'); out.stats.filmFrames++; if (!L.has(app, '下一幕')) break; act('下一幕'); } if (!L.labels(app).some(t => t.includes('这一生走到了这里'))) fail(life, 'film did not reach its last frame', trail); act('关闭', true); if (app.overlay) fail(life, 'film did not close', trail); }
            for (const e of asyncErrors) out.exceptions.push({ life, error: 'async: ' + String(e && e.stack || e).split('\n').slice(0, 4).join(' | '), trail: trail.slice(-8) });
            out.completed++;
        } catch (e) { out.exceptions.push({ life, error: String(e && e.stack || e).split('\n').slice(0, 4).join(' | '), trail: trail.slice(-10) }); L.setSeed(SEED + 1000 + life); app = L.boot(FW, FH); await L.settle(); }
        if (L.realNow() - t0 > 80000) { out.stoppedEarly = true; break; }
    }
    out.ms = L.realNow() - t0; const a = out.stats.ages; out.stats.ageSummary = a.length ? { min: Math.min(...a), max: Math.max(...a), mean: +(a.reduce((x, y) => x + y, 0) / a.length).toFixed(1) } : null; delete out.stats.ages;
    fs.mkdirSync(path.join(__dirname, 'out'), { recursive: true }); fs.writeFileSync(path.join(__dirname, 'out', 'play_' + tag + '.json'), JSON.stringify(out, null, 1));
    console.log(tag, `lives=${out.lives} completed=${out.completed} exceptions=${out.exceptions.length} failures=${out.failures.length} badText=${Object.values(out.badText).reduce((n, l) => n + l.length, 0)}`, JSON.stringify(out.stats), out.ms + 'ms', out.stoppedEarly ? 'STOPPED EARLY' : '');
    process.exit(0);
})().catch(e => { console.error('PLAY FAILED', e); process.exit(1); });
