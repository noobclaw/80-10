'use strict';
// Shared helpers for the headless UI tests. Adapted from tools/ui-preview/render.cjs.
// Compiles assets/scripts/LifeApp.ts with tsc into a temp folder, runs it against the fake 'cc' in ./cc-stub.cjs.
// Nothing under assets/, server/ or tools/ is modified.
const fs = require('fs'), os = require('os'), path = require('path'), cp = require('child_process'), Module = require('module'), crypto = require('crypto');
const root = path.resolve(__dirname, '..', '..', '..'), src = path.join(root, 'assets/scripts');
const stamp = crypto.createHash('md5').update(fs.readdirSync(src).map(f => f + fs.statSync(path.join(src, f)).mtimeMs).join('|')).digest('hex').slice(0, 10);
const work = path.join(os.tmpdir(), 'ui-qa-build-' + stamp);
if (!fs.existsSync(path.join(work, 'LifeApp.js'))) {
    fs.mkdirSync(work, { recursive: true });
    for (const f of fs.readdirSync(src)) if (f.endsWith('.js')) fs.copyFileSync(path.join(src, f), path.join(work, f));
    fs.writeFileSync(path.join(work, 'shim.d.ts'), "declare module 'cc';declare module 'cc/env';declare module '*.js';declare const wx:any;declare const tap:any;");
    try { cp.execFileSync('tsc', ['--ignoreConfig', '--target', 'es2020', '--module', 'commonjs', '--experimentalDecorators', '--skipLibCheck', '--noCheck', '--esModuleInterop', '--outDir', work, path.join(work, 'shim.d.ts'), path.join(src, 'LifeApp.ts')], { stdio: 'pipe' }); }
    catch (e) { if (!fs.existsSync(path.join(work, 'LifeApp.js'))) { console.error(String(e.stdout)); process.exit(1); } }
}
const cc = require('./cc-stub.cjs'); cc.__assets = path.join(root, 'assets/resources');
const load = Module._load; Module._load = function (req, ...r) { if (req === 'cc') return cc; if (req === 'cc/env') return { DEBUG: false }; return load.call(this, req, ...r); };
const Net = require(path.join(work, 'Net.js')), E = require(path.join(work, 'Engine.js')), Ads = require(path.join(work, 'Ads.js')), Hant = require(path.join(work, 'Hant.js')), Platform = require(path.join(work, 'Platform.js')), Data = require(path.join(work, 'Data.js'));
const { OneLifeApp } = require(path.join(work, 'LifeApp.js'));

// ---------- deterministic randomness ----------
const realRandom = Math.random;
function setSeed(n) { let a = n >>> 0; Math.random = () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function rng(n) { let a = n >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// ---------- app ----------
function boot(w, h, keepStore = false) { cc.__frame.width = w; cc.__frame.height = h; if (!keepStore) { cc.__store.clear(); cc.__store.set('one-life.privacy', 'yes'); } const a = new OneLifeApp(); a.start(); return a; }
const settle = async (n = 3) => { for (let i = 0; i < n; i++) await new Promise(r => setImmediate(r)); };
const snapshot = () => new Map(cc.__store), restore = m => { cc.__store.clear(); for (const [k, v] of m) cc.__store.set(k, v); };

// ---------- fake network ----------
let sample = null;
function buildSample() {
    if (sample) return sample; const keep = snapshot(); boot(390, 844); sample = [];
    for (let i = 0; i < 8; i++) { const s = E.newPerson({ auto: true, seed: 400 + i * 17, mode: i % 2 ? 'china' : 'world' }); s.mode = 'life'; for (let k = 0; k < 400 && s.mode === 'life'; k++) { E.nextDecision(s); if (s.pending) E.choose(s, 0); } const m = E.summary(s); sample.push({ id: 'id' + i, t: 1000 + i * 37, name: m.name, age: m.age, year: m.year, bornName: m.bornName, headline: m.headline, card: m.card, flowers: i * 3, code: E.lifeCode(s) }); }
    restore(keep); return sample;
}
const calls = [];
function fakeNet(mode) {
    const S = buildSample(), strip = ({ code, ...r }) => r, set = o => { Object.assign(Net, o); if (Net.default) Object.assign(Net.default, o); };
    calls.length = 0;
    const log = (name, fn) => async (...a) => { calls.push([name, ...a]); return fn(...a); };
    if (mode === 'offline') { const n = async () => null; set({ list: log('list', n), get: log('get', n), submit: log('submit', n), flower: log('flower', n), stats: log('stats', n), random: log('random', n), now: log('now', n) }); return; }
    set({
        list: log('list', async (o = {}) => { const lim = o.limit || 6; if (!o.before) return { list: S.slice(0, 6).map(strip).slice(0, Math.max(lim, 1)), next: 2 }; if (o.before === 2) return { list: S.slice(6).map(strip), next: 3 }; return { list: [], next: null }; }),
        get: log('get', async id => S.find(x => x.id === id) || null), submit: log('submit', async () => ({ id: 'mine' + calls.length })), flower: log('flower', async () => ({ flowers: 9 })),
        stats: log('stats', async () => ({ lives: 1284, meanAge: 68.4, top: [['印度', 17.9, 17.5, 71.2, 72.0], ['中国', 7.4, 7.1, 79.9, 78.0], ['尼日利亚', 5.6, 5.8, 56.1, 54.5], ['巴基斯坦', 5.0, 5.2, 68.3, 67.6], ['刚果（金）', 3.4, 3.5, 62.0, 61.9], ['印度尼西亚', 3.3, 3.4, 72.4, 71.1]].map(r => ({ name: r[0], n: 10, share: r[1], realShare: r[2], meanAge: r[3], realLe: r[4] })) })),
        random: log('random', async () => S[2]), now: log('now', async () => ({ online: 37, recent: [{ t: Date.now() - 120000, kind: 'born', place: '河南' }] })),
    });
}

// ---------- text measuring (same estimate as render.cjs) ----------
const cw = ch => (ch.charCodeAt(0) > 0x2E7F ? 1 : /[A-Z0-9—%]/.test(ch) ? .62 : ch === ' ' ? .3 : .52);
function wrap(str, size, w) { const lines = []; for (const para of str.split('\n')) { let line = '', used = 0; for (const ch of para) { const d = cw(ch) * size; if (used + d > w + .5 && line) { lines.push(line); line = ''; used = 0; } line += ch; used += d; } lines.push(line); } return lines; }
const widthOf = (s, size) => [...s].reduce((n, ch) => n + cw(ch) * size, 0);
function fit(l, t) { let size = l.fontSize, lh = l.lineHeight, lines = wrap(String(l.string), size, t.width); for (let i = 0; i < 40 && lines.length * lh > t.height + 1 && size > 6; i++) { size *= .94; lh *= .94; lines = wrap(String(l.string), size, t.width); } return { size, lh, lines }; }

// ---------- flatten the node tree into rectangles ----------
// Coordinates: x from the left edge, y downwards. Layer 'page' = scrolling content (y is content y, scroll offset 0);
// 'fixed' = dock / toolbar pinned to the screen; 'modal' = the open dialog (screen coordinates).
function collect(app) {
    const W = app.width, VH = app.height, items = []; let pageH = VH;
    const walk = (n, ax, ay, layer, parentItem, sc = 1) => {
        ax += n.x * sc; ay += n.y * sc; sc *= (n.sx || 1);
        if (n.name === 'Page') layer = 'page'; else if (n.name === 'HomeDock' || n.name === 'LifeToolbar') layer = 'fixed'; else if (n.name === 'ModalMask') layer = 'modal';
        const t = n.getComponent(cc.UITransform), g = n.getComponent(cc.Graphics), l = n.getComponent(cc.Label); let me = parentItem;
        if (n.name === 'Page' && t) pageH = t.height;
        if (t && layer && n.name !== 'Page' && n.name !== 'Viewport') {
            const x = ax + W / 2 - t.ax * t.width * sc, y = VH / 2 - ay - (1 - t.ay) * t.height * sc, it = { node: n, layer, x, y, w: t.width * sc, h: t.height * sc, sc, parent: parentItem, tap: !!n.handlers['touch-end'] };
            if (l) { if (!String(l.string)) { for (const c of n.children) walk(c, ax, ay, layer, parentItem, sc); return; } const f = fit(l, t), tw = Math.max(...f.lines.map(s => widthOf(s, f.size))), th = f.lines.length * f.lh;
                it.kind = 'label'; it.text = String(l.string); it.req = l.fontSize; it.size = f.size; it.lines = f.lines.length;
                it.tx = x + sc * (l.horizontalAlign === 1 ? (t.width - tw) / 2 : l.horizontalAlign === 2 ? t.width - tw : 0); it.ty = y + sc * (l.verticalAlign === 1 ? (t.height - th) / 2 : l.verticalAlign === 2 ? t.height - th : 0); it.tw = tw * sc; it.th = th * sc; }
            else if (n.name === 'Scene') it.kind = 'scene';
            else if (g) { it.kind = it.tap ? 'button' : 'panel'; it.swallow = layer === 'modal' && it.w >= W && it.h >= VH; }
            else it.kind = 'other';
            items.push(it); me = it;
        }
        for (const c of n.children) walk(c, ax, ay, layer, me, sc);
    };
    walk(app.root, 0, 0, null, null);
    for (const it of items) if (it.kind === 'button') { const kid = items.find(k => k.kind === 'label' && k.parent === it); if (kid) it.text = kid.text; else { const inside = items.find(k => k.kind === 'label' && k.layer === it.layer && !k.parent && k.x >= it.x && k.x + k.w <= it.x + it.w + 1 && k.y >= it.y && k.y <= it.y + it.h); it.text = '[card] ' + (inside ? inside.text : ''); it.card = true; } }
    return { items, W, VH, pageH };
}
// Buttons the player can actually reach: with a dialog open, only the ones inside it.
function tappables(app, col = collect(app)) { const modal = app.overlay && app.overlay.isValid !== false; return col.items.filter(i => i.kind === 'button' && !i.swallow && (modal ? i.layer === 'modal' : i.layer !== 'modal')); }
const realNow = Date.now.bind(Date); let skew = 0; Date.now = () => realNow() + skew;
function tapItem(it, quick = false) { if (!quick) skew += 1000; it.node.handlers['touch-end'].forEach(f => f()); }
function find(app, label, exact = false) { const hit = tappables(app).filter(i => (exact ? i.text === label : (i.text || '').includes(label))); return hit; }
function tap(app, label, exact = false) { const hit = find(app, label, exact); if (!hit.length) throw new Error('no reachable button: ' + label); tapItem(hit[hit.length - 1]); }
const has = (app, label) => find(app, label).length > 0;
const labels = (app, col = collect(app)) => col.items.filter(i => i.kind === 'label').map(i => i.text);
function modalTitle(app, col = collect(app)) { if (!app.overlay || app.overlay.isValid === false) return null; const box = col.items.filter(i => i.layer === 'modal' && i.kind === 'panel' && !i.swallow && !i.parent)[0]; const t = box && col.items.find(i => i.kind === 'label' && i.parent === box); return t ? t.text : ''; }

// everything a player could see change: texts, boxes, button colours, the open dialog, plus what is in storage
function digest(app) { const col = collect(app); return JSON.stringify([app.screen, !!app.overlay, [...cc.__store.entries()].filter(([k]) => k !== 'one-life.session'), col.items.map(i => { const g = i.node.getComponent(cc.Graphics), f = g && g.out[0] && g.out[0].fill; return [i.kind, i.text || '', Math.round(i.x), Math.round(i.y), Math.round(i.w), Math.round(i.h), f ? f.r + ',' + f.g + ',' + f.b : '']; })]); }
// ---------- layout checks ----------
const area = r => Math.max(0, r.w) * Math.max(0, r.h);
const inter = (a, b) => { const w = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x), h = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y); return w > 0 && h > 0 ? w * h : 0; };
const contains = (a, b, e = 2) => b.x >= a.x - e && b.y >= a.y - e && b.x + b.w <= a.x + a.w + e && b.y + b.h <= a.y + a.h + e;
const R = it => `${it.layer}@(${Math.round(it.x)},${Math.round(it.y)} ${Math.round(it.w)}x${Math.round(it.h)})`;
const short = s => String(s || '').replace(/\n/g, '⏎').slice(0, 28);
function checks(app, col = collect(app)) {
    const { items, W, VH, pageH } = col, out = [], add = (check, it, detail, score = 0) => out.push({ check, text: short(it.text), where: R(it), detail, score });
    const modal = app.overlay && app.overlay.isValid !== false, mobile = app.mobile;
    const fixed = items.filter(i => i.layer === 'fixed' && i.kind === 'panel' && !i.parent), topBar = Math.max(0, ...fixed.filter(f => f.y <= 1).map(f => f.y + f.h)), bottomBar = Math.max(0, ...fixed.filter(f => f.y + f.h >= VH - 1).map(f => VH - f.y));
    for (const it of items) {
        if (it.swallow || it.kind === 'other') continue;
        const pageBg = it.layer === 'page' && it.kind === 'panel' && it.w >= W && it.h >= pageH; if (pageBg) continue;
        if (it.kind === 'label' && it.size < it.req * .72) add('shrunk', it, `requested ${it.req}px, fits at ~${it.size.toFixed(1)}px (${Math.round(it.size / it.req * 100)}%) in ${Math.round(it.w)}x${Math.round(it.h)}`, 1 - it.size / it.req);
        else if (it.kind === 'label' && it.size < it.req * .9) add('shrunk-mild', it, `requested ${it.req}px, fits at ~${it.size.toFixed(1)}px (${Math.round(it.size / it.req * 100)}%) in ${Math.round(it.w)}x${Math.round(it.h)} — above the 72% line, listed for information`, 1 - it.size / it.req);
        if (it.x < -.5 || it.x + it.w > W + .5) add('beyond-width', it, `x range ${Math.round(it.x)}..${Math.round(it.x + it.w)} vs page 0..${W}`, Math.max(-it.x, it.x + it.w - W));
        if (it.layer === 'page' && it.y + it.h > pageH + .5) add('below-page', it, `bottom ${Math.round(it.y + it.h)} > page height ${pageH}`, it.y + it.h - pageH);
        if (it.layer !== 'page' && (it.y < -.5 || it.y + it.h > VH + .5)) add('off-screen', it, `y range ${Math.round(it.y)}..${Math.round(it.y + it.h)} vs screen 0..${VH}`, Math.max(-it.y, it.y + it.h - VH));
        if (it.layer === 'page' && (it.kind === 'button' || it.kind === 'label')) {
            if (topBar && it.y < topBar - .5) add('under-toolbar', it, `top ${Math.round(it.y)} is under the fixed toolbar (0..${topBar}) and the page cannot scroll further up`, topBar - it.y);
            if (bottomBar && it.y + it.h > pageH - bottomBar + .5) add('under-dock', it, `bottom ${Math.round(it.y + it.h)} stays under the fixed dock at maximum scroll (page ${pageH}, dock ${bottomBar})`, it.y + it.h - (pageH - bottomBar));
        }
        if (mobile && it.kind === 'button' && Math.min(it.w, it.h) < 60 && (modal ? it.layer === 'modal' : it.layer !== 'modal')) add('small-touch', it, `${Math.round(it.w)}x${Math.round(it.h)} design px = ${Math.round(it.w * cc.__frame.width / W)}x${Math.round(it.h * cc.__frame.width / W)} screen px`, 60 - Math.min(it.w, it.h));
    }
    // overlaps: rendered text against rendered text, buttons against buttons, loose text against buttons, cards half over cards
    const tr = it => (it.kind === 'label' ? { x: it.tx, y: it.ty, w: it.tw, h: it.th } : it), live = items.filter(i => !i.swallow && i.kind !== 'other' && i.kind !== 'scene');
    const pool = live.filter(i => i.kind === 'label' || i.kind === 'button');
    for (let a = 0; a < pool.length; a++) for (let b = a + 1; b < pool.length; b++) {
        const p = pool[a], q = pool[b]; if (p.layer !== q.layer || p.parent === q || q.parent === p) continue;
        if (p.kind === 'label' && q.kind === 'label' && p.parent !== q.parent) continue;
        if ((p.kind === 'label' && p.parent && p.parent.kind === 'button' && q.kind === 'button') || (q.kind === 'label' && q.parent && q.parent.kind === 'button' && p.kind === 'button')) continue;   // caught as button/button
        if ((p.kind === 'button' && p.card && q.kind === 'label') || (q.kind === 'button' && q.card && p.kind === 'label')) continue;   // text printed on a tappable card
        const A = tr(p), B = tr(q), o = inter(A, B), small = Math.min(area(A), area(B)); if (small > 0 && o / small > .3) out.push({ check: 'overlap', text: short(p.text) + '  ×  ' + short(q.text), where: R(p) + ' × ' + R(q), detail: `${p.kind}/${q.kind} share ${Math.round(o / small * 100)}% of the smaller one`, score: o / small });
    }
    const panels = live.filter(i => i.kind === 'panel' && !i.parent && i.w >= 8 && i.h >= 8 && !(i.w >= W && i.h >= VH));
    for (let a = 0; a < panels.length; a++) for (let b = a + 1; b < panels.length; b++) { const p = panels[a], q = panels[b]; if (p.layer !== q.layer || contains(p, q) || contains(q, p)) continue; const o = inter(p, q), small = Math.min(area(p), area(q)); if (small > 0 && o / small > .3) out.push({ check: 'overlap', text: 'panel × panel', where: R(p) + ' × ' + R(q), detail: `panels share ${Math.round(o / small * 100)}% of the smaller one`, score: o / small }); }
    // rendered text that starts inside a card but runs out of it
    const cards = live.filter(i => (i.kind === 'panel' || i.kind === 'button') && !i.parent && i.w >= 60 && i.h >= 40 && !(i.w >= W && i.h >= Math.min(VH, pageH)));
    for (const l of live.filter(i => i.kind === 'label' && !i.parent)) { const T = tr(l); const host = cards.filter(c => c.layer === l.layer && T.x >= c.x - 1 && T.y >= c.y - 1 && T.x < c.x + c.w && T.y < c.y + c.h).sort((a, b) => area(a) - area(b))[0]; if (host && !contains(host, T, 3)) add('text-leaves-card', l, `text ${Math.round(T.x)},${Math.round(T.y)} ${Math.round(T.w)}x${Math.round(T.h)} runs out of its card ${R(host)}`, Math.max(T.x + T.w - host.x - host.w, T.y + T.h - host.y - host.h)); }
    // unused tail of the page
    const bottom = Math.max(0, ...live.filter(i => i.layer === 'page' && !(i.kind === 'panel' && i.w >= W && i.h >= pageH)).map(i => i.y + i.h));
    if (pageH > VH && pageH - bottomBar - bottom > 300) out.push({ check: 'blank-tail', text: '', where: `page ${pageH}`, detail: `content ends at ${Math.round(bottom)}, page is ${pageH} tall: ${Math.round(pageH - bottom)} px of empty scroll`, score: pageH - bottom });
    return out;
}
// ---------- text checks ----------
const BAD = /undefined|NaN|null|\[object|原站|原作|1in8b|纪录|相簿|机率|快转|珍藏|追思馆|众生|[\uAC00-\uD7AF\u1100-\u11FF\u3130-\u318F\u3040-\u30FF]/i;
const LATIN_OK = /US\$|GDP|PPP|TapTap|V\d|AI|World Bank|WDI/g;
function latinText(app, col = collect(app)) { return col.items.filter(i => i.kind === 'label' && /[A-Za-z]/.test(i.text.replace(LATIN_OK, ''))).map(i => i.text.slice(0, 70)); }
function next(app) { const b = tappables(app).find(i => /^下(一)?个抉择/.test(i.text || '')); if (!b) throw new Error('no reachable button: next decision'); tapItem(b); }
function tail(col) { return col.pageH - Math.max(0, ...col.items.filter(i => i.layer === 'page' && !i.swallow && i.kind !== 'other' && !(i.kind === 'panel' && i.w >= col.W && i.h >= col.pageH)).map(i => i.y + i.h)); }
function badText(app, col = collect(app)) { return col.items.filter(i => i.kind === 'label' && BAD.test(i.text)).map(i => i.text); }

// ---------- drawing (PNG through rsvg-convert) ----------
const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const rgba = c => `rgb(${c.r},${c.g},${c.b})` + (c.a < 255 ? `" fill-opacity="${(c.a / 255).toFixed(2)}` : '');
function draw(app, file, fullPage = true, marks = []) {
    const W = app.width, VH = app.height; let H = VH, svg = '';
    const walk = (n, ax, ay) => {
        ax += n.x; ay += n.y; const X = v => ax + v + W / 2, Y = v => VH / 2 - (ay + v);
        const t = n.getComponent(cc.UITransform), g = n.getComponent(cc.Graphics), l = n.getComponent(cc.Label);
        if (n.name === 'Page' && t) H = fullPage ? Math.max(H, t.height) : VH;
        if (g) for (const o of g.out) { const paint = o.fill ? `fill="${rgba(o.fill)}"` : `fill="none" stroke="${rgba(o.stroke).replace('fill-opacity', 'stroke-opacity')}" stroke-width="${o.lw}"`;
            for (const s of o.shapes) { if (s.t === 'r') svg += `<rect x="${X(s.x)}" y="${Y(s.y + s.h)}" width="${s.w}" height="${s.h}" rx="${s.r || 0}" ${paint}/>`; else if (s.t === 'c') svg += `<circle cx="${X(s.x)}" cy="${Y(s.y)}" r="${s.r}" ${paint}/>`; else if (s.t === 'e') svg += `<ellipse cx="${X(s.x)}" cy="${Y(s.y)}" rx="${s.rx}" ry="${s.ry}" ${paint}/>`; else { const p = []; for (let i = 0; i < s.pts.length; i += 2) p.push(X(s.pts[i]) + ',' + Y(s.pts[i + 1])); svg += `<polygon points="${p.join(' ')}" ${paint}/>`; } } }
        if (l && t && l.string) { const f = fit(l, t), size = f.size, lh = f.lh, lines = f.lines;
            const x0 = X(-t.ax * t.width), y0 = Y((1 - t.ay) * t.height), block = lines.length * lh, top = y0 + (l.verticalAlign === 1 ? (t.height - block) / 2 : l.verticalAlign === 2 ? t.height - block : 0);
            lines.forEach((ln, i) => { const tx = l.horizontalAlign === 1 ? x0 + t.width / 2 : l.horizontalAlign === 2 ? x0 + t.width : x0, anchor = ['start', 'middle', 'end'][l.horizontalAlign || 0];
                svg += `<text x="${tx}" y="${top + i * lh + lh / 2 + size * .36}" font-size="${size.toFixed(1)}" text-anchor="${anchor}" font-family="${/Songti/.test(l.fontFamily || '') ? 'Noto Serif CJK SC, serif' : 'Noto Sans CJK SC, sans-serif'}"${l.isBold ? ' font-weight="700"' : ''} fill="${rgba(l.color)}">${esc(ln)}</text>`; }); }
        for (const c of n.children) walk(c, ax, ay);
    };
    walk(app.root, 0, 0);
    for (const m of marks) svg += `<rect x="${m.x}" y="${m.y}" width="${m.w}" height="${m.h}" fill="none" stroke="#ff00c8" stroke-width="4"/>`;
    const out = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><rect width="100%" height="100%" fill="#888"/>${svg}</svg>`;
    const dir = path.join(__dirname, 'shots'); fs.mkdirSync(dir, { recursive: true }); const tmp = path.join(os.tmpdir(), 'ui-qa-' + process.pid + '.svg'); fs.writeFileSync(tmp, out);
    cp.execFileSync('rsvg-convert', ['-w', String(Math.round(W / 2)), tmp, '-o', path.join(dir, file + '.png')]); fs.rmSync(tmp, { force: true });
}
const SIZES = { m: [390, 844], d: [1440, 900] };
module.exports = { cc, Net, E, Ads, Hant, Platform, Data, OneLifeApp, root, setSeed, rng, realRandom, boot, settle, snapshot, restore, fakeNet, buildSample, calls, collect, digest, tappables, tapItem, tap, find, has, labels, modalTitle, checks, badText, BAD, realNow, latinText, next, tail, inter, draw, SIZES, short, R };
