'use strict';
// 用假的 cc 跑真的 LifeApp，把每个画面画成 PNG。用法：node tools/ui-preview/render.cjs [输出目录]
// 需要 tsc 和 rsvg-convert。看的是版面、文字溢出和配色；字体与引擎里不完全一样。
const fs = require('fs'), os = require('os'), path = require('path'), cp = require('child_process'), Module = require('module');
const root = path.resolve(__dirname, '..', '..'), work = fs.mkdtempSync(path.join(os.tmpdir(), 'ui-')), outDir = path.resolve(process.argv[2] || path.join(root, 'qa', 'evidence', 'ui'));
fs.mkdirSync(outDir, { recursive: true });
for (const f of fs.readdirSync(path.join(root, 'assets/scripts'))) if (f.endsWith('.js')) fs.copyFileSync(path.join(root, 'assets/scripts', f), path.join(work, f));
fs.writeFileSync(path.join(work, 'shim.d.ts'), "declare module 'cc';declare module 'cc/env';declare module '*.js';declare const wx:any;declare const tap:any;");
try { cp.execFileSync('tsc', ['--ignoreConfig', '--target', 'es2020', '--module', 'commonjs', '--experimentalDecorators', '--skipLibCheck', '--noCheck', '--esModuleInterop', '--outDir', work, path.join(work, 'shim.d.ts'), path.join(root, 'assets/scripts/LifeApp.ts')], { stdio: 'pipe' }); } catch (e) { if (!fs.existsSync(path.join(work, 'LifeApp.js'))) { console.error(String(e.stdout)); process.exit(1); } }
const cc = require('./cc-stub.cjs'); cc.__assets = path.join(root, 'assets/resources');
const load = Module._load; Module._load = function (req, ...r) { if (req === 'cc') return cc; if (req === 'cc/env') return { DEBUG: false }; return load.call(this, req, ...r); };
const Net = require(path.join(work, 'Net.js')), E = require(path.join(work, 'Engine.js'));
const Ads = require(path.join(work, 'Ads.js')); Ads.setTest(true);   // 预览里当作广告位已开通，才能看到带 ▶ 的按钮
const { OneLifeApp } = require(path.join(work, 'LifeApp.js'));
const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const rgba = c => `rgb(${c.r},${c.g},${c.b})` + (c.a < 255 ? `" fill-opacity="${(c.a / 255).toFixed(2)}` : '');
const cw = ch => (ch.charCodeAt(0) > 0x2E7F ? 1 : /[A-Z0-9—%]/.test(ch) ? .62 : ch === ' ' ? .3 : .52);
function wrap(str, size, w) { const lines = []; for (const para of str.split('\n')) { let line = '', used = 0; for (const ch of para) { const d = cw(ch) * size; if (used + d > w + .5 && line) { lines.push(line); line = ''; used = 0; } line += ch; used += d; } lines.push(line); } return lines; }
const widthOf = (s, size) => [...s].reduce((n, ch) => n + cw(ch) * size, 0);
function draw(app, file, fullPage = true) {
    const W = app.width, VH = app.height; let H = VH, svg = '', warn = [];
    const walk = (n, ax, ay, sc = 1) => {
        ax += n.x * sc; ay += n.y * sc; sc *= n.sx || 1; const X = v => ax + v * sc + W / 2, Y = v => VH / 2 - (ay + v * sc);
        const t = n.getComponent(cc.UITransform), g = n.getComponent(cc.Graphics), l = n.getComponent(cc.Label);
        if (n.name === 'Page' && t) H = fullPage ? Math.max(H, t.height) : VH;
        if (g) for (const o of g.out) { const paint = o.fill ? `fill="${rgba(o.fill)}"` : `fill="none" stroke="${rgba(o.stroke).replace('fill-opacity', 'stroke-opacity')}" stroke-width="${o.lw * sc}"`;
            for (const s of o.shapes) { if (s.t === 'r') svg += `<rect x="${X(s.x)}" y="${Y(s.y + s.h)}" width="${s.w * sc}" height="${s.h * sc}" rx="${(s.r || 0) * sc}" ${paint}/>`; else if (s.t === 'c') svg += `<circle cx="${X(s.x)}" cy="${Y(s.y)}" r="${s.r * sc}" ${paint}/>`; else if (s.t === 'e') svg += `<ellipse cx="${X(s.x)}" cy="${Y(s.y)}" rx="${s.rx * sc}" ry="${s.ry * sc}" ${paint}/>`; else { const p = []; for (let i = 0; i < s.pts.length; i += 2) p.push(X(s.pts[i]) + ',' + Y(s.pts[i + 1])); svg += `<polygon points="${p.join(' ')}" ${paint}/>`; } } }
        if (l && t && l.string) { let size = l.fontSize * sc, lh = l.lineHeight * sc, lines = wrap(String(l.string), size, t.width * sc);
            for (let i = 0; i < 40 && lines.length * lh > t.height + 1 && size > 6; i++) { size *= .94; lh *= .94; lines = wrap(String(l.string), size, t.width * sc); }
            if (size < l.fontSize * sc * .72) warn.push(`文字被压到 ${Math.round(size)}px（原 ${l.fontSize}）：${String(l.string).slice(0, 16)}`);
            const x0 = X(-t.ax * t.width), y0 = Y((1 - t.ay) * t.height), block = lines.length * lh, top = y0 + (l.verticalAlign === 1 ? (t.height * sc - block) / 2 : l.verticalAlign === 2 ? t.height * sc - block : 0);
            lines.forEach((ln, i) => { const tx = l.horizontalAlign === 1 ? x0 + t.width * sc / 2 : l.horizontalAlign === 2 ? x0 + t.width * sc : x0, anchor = ['start', 'middle', 'end'][l.horizontalAlign || 0];
                svg += `<text x="${tx}" y="${top + i * lh + lh / 2 + size * .36}" font-size="${size.toFixed(1)}" text-anchor="${anchor}" font-family="${/Songti/.test(l.fontFamily || '') ? 'Noto Serif CJK SC, serif' : 'Noto Sans CJK SC, sans-serif'}"${l.isBold ? ' font-weight="700"' : ''} fill="${rgba(l.color)}">${esc(ln)}</text>`; }); }
        for (const c of n.children) walk(c, ax, ay, sc);
    };
    walk(app.root, 0, 0);
    const out = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><rect width="100%" height="100%" fill="#888"/>${svg}</svg>`;
    fs.writeFileSync(path.join(work, 'p.svg'), out); cp.execFileSync('rsvg-convert', ['-w', String(Math.round(W / 2)), path.join(work, 'p.svg'), '-o', path.join(outDir, file + '.png')]);
    return warn;
}
const report = {}, shot = (app, name, full) => { report[name] = draw(app, name, full); };
function boot(w, h, first = false) { cc.__frame.width = w; cc.__frame.height = h; cc.__store.clear(); cc.__store.set('one-life.lang','zh-Hans'); if (!first) cc.__store.set('one-life.privacy', 'yes'); const a = new OneLifeApp(); a.start(); return a; }
const tap = (app, label) => { const hit = []; const walk = n => { const l = n.getComponent(cc.Label); if (l && String(l.string).includes(label) && n.parent && n.parent.handlers['touch-end']) hit.push(n.parent); n.children.forEach(walk); }; walk(app.root); if (!hit.length) throw new Error('没有这个按钮：' + label); hit[hit.length - 1].handlers['touch-end'].forEach(f => f()); };
(async () => {
    // 假服务器：让联网画面有内容可看
    const sample = []; for (let i = 0; i < 6; i++) { const s = E.newPerson({ auto: true, seed: 400 + i * 17, mode: i % 2 ? 'china' : 'world' }); s.mode = 'life'; for (let k = 0; k < 400 && s.mode === 'life'; k++) { E.nextDecision(s); if (s.pending) E.choose(s, 0); } const m = E.summary(s); sample.push({ id: 'id' + i, t: 1000 + i * 37, name: m.name, age: m.age, year: m.year, bornName: m.bornName, headline: m.headline, card: m.card, flowers: i * 3, code: E.lifeCode(s) }); }
    Net.list = async () => ({ list: sample.map(({ code, ...r }) => r), next: 1 }); Net.get = async id => sample.find(x => x.id === id); Net.submit = async () => ({ id: 'mine' }); Net.flower = async () => ({ flowers: 9 }); Net.stats = async () => ({ lives: 1284, meanAge: 68.4, top: [['印度',17.9,17.5,71.2,72.0],['中国',7.4,7.1,79.9,78.0],['尼日利亚',5.6,5.8,56.1,54.5],['巴基斯坦',5.0,5.2,68.3,67.6],['刚果（金）',3.4,3.5,62.0,61.9],['印度尼西亚',3.3,3.4,72.4,71.1]].map(r => ({ name: r[0], n: 10, share: r[1], realShare: r[2], meanAge: r[3], realLe: r[4] })) }); Net.random = async () => sample[2]; Net.now = async () => ({ online: 37, recent: [{ t: Date.now() - 120000, kind: 'born', place: '河南' }] }); if (Net.default) Object.assign(Net.default, Net);
    const wait = () => new Promise(r => setTimeout(r, 20));
    shot(boot(390, 844, true), 'm-0-first-run', false);
    for (const [tag, w, h] of [['m', 390, 844], ['d', 1440, 900]]) {
        if (tag === 'd') { const wide = boot(1366, 650); wide.countryList(); shot(wide, 'x-short-window-dialog', false); const mm = boot(390, 844); mm.s = E.newPerson({ seed: 77, auto: true }); mm.s.mode = 'life'; mm.lifeMenu(); shot(mm, 'm-4-menu', false); mm.countryList(3); shot(mm, 'm-4-countries', false); }
        let app = boot(w, h); await wait(); await wait(); shot(app, tag + '-1-home', true); shot(app, tag + '-1-home-fold', false);
        tap(app, '别人的 ›'); await wait(); shot(app, tag + '-6-others', false);
        tap(app, sample[1].name); await wait(); await wait(); shot(app, tag + '-7-guest', true);
        app = boot(w, h); app.beginBirth(); shot(app, tag + '-2-where', false); tap(app, '中国 · 14亿人之一'); tap(app, '跳过'); shot(app, tag + '-2-birth', true);
        const s = app.s; if (s) { s.mode = 'life'; for (let k = 0; k < 30 && s.mode === 'life' && s.age < 24; k++) { E.nextDecision(s); if (s.pending && s.age < 24) E.choose(s, 0); } app.show('life'); if (s.pending) { tap(app, s.pending.choices[0].label); for (let k = 0; k < 30 && s === app.s && s.mode === 'life' && !s.pending; k++) E.nextDecision(s); app.show('life'); } shot(app, tag + '-3-life', true); shot(app, tag + '-3-life-fold', false);
            for (let k = 0; k < 400 && s.mode === 'life'; k++) { E.nextDecision(s); if (s.pending) E.choose(s, 0); } app.show('result'); shot(app, tag + '-5-result', true); app.film(app.s, 3, false); shot(app, tag + '-8-film', false); app.overlay.destroy(); app.overlay = null; app.pickOrigin(0, () => {}); shot(app, tag + '-9-origin', false); }
    }
    console.log(JSON.stringify(report, null, 1)); fs.rmSync(work, { recursive: true, force: true });
})().catch(e => { console.error(e); process.exit(1); });
