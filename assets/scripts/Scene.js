'use strict';
// 场景画法：把 Engine.sceneModel(s) 变成一串基本图形（矩形、圆、椭圆、多边形）。
// 不用任何图片。这里不依赖引擎：游戏里由 LifeApp 用 Graphics 画，tools/scene-preview.cjs 把同一串图形转成 SVG 供检查。
// 画布逻辑宽 360，高度由调用方给；y 向下。人物是剪影加一件有颜色的衣服，不画五官和肤色。
Object.defineProperty(exports, '__esModule', { value: true });
const W = 360;
const INK = '#27304A';
const CLOTH = { me: '#E0663A', mother: '#3F7CAC', father: '#4F7A5B', grandparent: '#8A6FA8', partner: '#D9A441', child: '#5FB0A8' };
const SKY = {
    day: ['#8CC3E6', '#B3D9EF', '#DCEEF6'], grey: ['#9CB4C6', '#BCCFDB', '#E0E8EB'], dawn: ['#F3BFA0', '#F9DCC0', '#FDF0DE'],
    dusk: ['#EE9E68', '#F6C28C', '#FBE3BB'], war: ['#84878F', '#A5A7AB', '#C8C6C2'], night: ['#2C3762', '#55598A', '#B98279']
};
const LAND_KIND = {
    'north-city': 'city', 'south-city': 'city', 'river-city': 'rivercity', 'mountain-city': 'hillcity', 'north-plain': 'plain', northeast: 'plain', basin: 'plain',
    loess: 'loess', grassland: 'grass', 'water-town': 'water', coast: 'coast', tropical: 'tropical', hills: 'hills', karst: 'karst', highland: 'mount', plateau: 'mount', desert: 'desert'
};
function rng(seed) { let a = (seed >>> 0) || 1; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

function paint(m, H, seed) {
    H = Math.max(60, H || 115);
    const ops = [], rnd = rng(seed || 7);
    const R = (x, y, w, h, fill, r = 0, a = 1) => ops.push({ t: 'r', x, y, w, h, r, fill, a });
    const C = (x, y, r, fill, a = 1) => ops.push({ t: 'c', x, y, r, fill, a });
    const E = (x, y, rx, ry, fill, a = 1) => ops.push({ t: 'e', x, y, rx, ry, fill, a });
    const P = (pts, fill, a = 1) => ops.push({ t: 'p', pts, fill, a });
    const G = H - Math.max(16, H * .2);          // 地面线
    const hz = G - Math.min(34, H * .3);         // 远景底边
    const memorial = m.place === 'memorial', war = m.place === 'war';
    const kind = m.abroad || !m.land ? (m.urban ? 'city' : 'hills') : LAND_KIND[m.land] || 'hills';
    const sky = SKY[memorial ? 'night' : war ? 'war' : m.stage === 'baby' ? 'dawn' : m.stage === 'elder' ? 'dusk' : m.mood === 'low' ? 'grey' : 'day'];

    // ----- 天空 -----
    R(0, 0, W, G * .45, sky[0]); R(0, G * .45, W, G * .3, sky[1]); R(0, G * .75, W, G * .25 + 1, sky[2]);
    if (memorial) { for (let i = 0; i < 26; i++) C(rnd() * W, rnd() * G * .6, rnd() < .2 ? 1.1 : .6, '#FFFFFF', .8); C(292, G * .26, 9, '#FBF3D6'); C(296, G * .24, 8, sky[0]); }
    else if (!war) { const sx = m.stage === 'baby' ? 62 : m.stage === 'elder' ? 300 : 286, sy = m.stage === 'baby' || m.stage === 'elder' ? G * .62 : G * .24; C(sx, sy, 15, '#FFFFFF', .28); C(sx, sy, 10, m.stage === 'elder' ? '#FFE0A8' : '#FFF4C7'); }
    if (!memorial) for (let i = 0; i < 3; i++) { const x = 30 + i * 118 + rnd() * 50, y = G * (.14 + rnd() * .22), k = .8 + rnd() * .5, col = war ? '#6F7279' : '#FFFFFF', a = war ? .55 : .82; E(x, y, 15 * k, 4.2 * k, col, a); E(x - 7 * k, y - 3 * k, 8 * k, 4 * k, col, a); E(x + 5 * k, y - 4.2 * k, 9 * k, 5 * k, col, a); }

    // ----- 远景 -----
    const ridge = (base, amp, n, fill, a = 1, sharp = false) => { const pts = [0, G]; for (let i = 0; i <= n; i++) { const x = i * W / n, up = (i % 2 ? 1 : .35) * amp * (.6 + rnd() * .6); pts.push(x, base - up); if (!sharp && i < n) pts.push(x + W / n / 2, base - up * .55 - amp * .2 * rnd()); } pts.push(W, G); P(pts, fill, a); };
    const skyline = (base, fill, lit, minH, maxH, a = 1) => { for (let x = -6; x < W;) { const w = 14 + rnd() * 16, h = minH + rnd() * (maxH - minH); R(x, base - h, w, h + (G - base), fill, 0, a); if (lit) for (let yy = base - h + 4; yy < base - 4; yy += 6) for (let xx = x + 3; xx < x + w - 3; xx += 5) if (rnd() < .55) R(xx, yy, 2, 2.6, lit, 0, .9); x += w + 1 + rnd() * 3; } };
    const tree = (x, y, k = 1, c1 = '#4E8B5E', c2 = '#6BA773') => { R(x - .9 * k, y - 9 * k, 1.8 * k, 9 * k, '#6B5442'); C(x, y - 12 * k, 6.5 * k, c1); C(x - 3 * k, y - 9.5 * k, 4.2 * k, c1); C(x + 2.6 * k, y - 14 * k, 4 * k, c2); };
    const pine = (x, y, k = 1) => { R(x - .8 * k, y - 4 * k, 1.6 * k, 4 * k, '#5C4A3A'); P([x - 5 * k, y - 3 * k, x, y - 13 * k, x + 5 * k, y - 3 * k], '#3E7458'); P([x - 4 * k, y - 8 * k, x, y - 17 * k, x + 4 * k, y - 8 * k], '#4B8766'); };
    const palm = (x, y, k = 1) => { P([x - 1 * k, y, x + 1 * k, y, x + 3 * k, y - 16 * k, x + 1.6 * k, y - 16 * k], '#7A6248'); for (const [dx, dy] of [[-8, -1], [8, -2], [-6, -6], [7, -6], [0, -8]]) E(x + 2.3 * k + dx * k * .55, y - 16 * k + dy * k * .5, 5.2 * k, 1.9 * k, '#3F8F6A'); };
    let ground = '#9CC084', ground2 = '#8AB274', water = null;
    if (war) { skyline(hz + 8, '#74777E', null, 10, 34); ground = '#9A958C'; ground2 = '#8A857C'; }
    else if (kind === 'city') { skyline(hz + 4, '#A9C3D6', null, 16, 44, .8); skyline(hz + 10, '#7F9FB8', '#FFF1B8', 12, 34); ground = '#C9CDD2'; ground2 = '#B4B9BF'; }
    else if (kind === 'rivercity') { skyline(hz + 2, '#A9C3D6', null, 16, 40, .8); skyline(hz + 6, '#7F9FB8', '#FFF1B8', 10, 28); water = [hz + 6, 9, '#7FB6D4']; ground = '#C9CDD2'; ground2 = '#B4B9BF'; }
    else if (kind === 'hillcity') { ridge(hz + 4, 34, 5, '#9DB8A8', .9); skyline(hz + 8, '#8AA3B5', '#FFF1B8', 12, 32); ridge(hz + 14, 10, 6, '#7FA38C'); ground = '#C4C9C6'; ground2 = '#AEB5B1'; }
    else if (kind === 'plain') { ridge(hz + 6, 7, 5, '#B7D3A6', .9); for (let i = 0; i < 6; i++) R(0, hz + 8 + i * 2.6, W, 1.3, i % 2 ? '#D9C676' : '#A6C77E'); if (m.land === 'northeast') for (let i = 0; i < 6; i++) pine(18 + i * 62 + rnd() * 20, hz + 9, .8); ground = '#B9CF7F'; ground2 = '#A3BD6B'; }
    else if (kind === 'loess') { ridge(hz + 2, 30, 4, '#E0C08C', .95); ridge(hz + 10, 18, 5, '#D2AC74'); for (let i = 0; i < 4; i++) R(0, hz + 12 + i * 3, W, .9, '#B98F5A', 0, .5); ground = '#D9B981'; ground2 = '#C6A46B'; }
    else if (kind === 'grass') { ridge(hz, 16, 3, '#A9D08E', .95); ridge(hz + 10, 9, 4, '#8FC077'); for (let i = 0; i < 9; i++) { const x = 20 + rnd() * 320, y = hz + 6 + rnd() * 8; E(x, y, 2.3, 1.5, '#FFFFFF'); C(x + 2, y - .4, .9, '#4A4A4A'); } ground = '#94C67B'; ground2 = '#7FB568'; }
    else if (kind === 'water') { ridge(hz + 2, 8, 5, '#A9CDB0', .8); water = [hz + 4, 12, '#86BCCB']; for (let i = 0; i < 5; i++) { const x = 14 + i * 74 + rnd() * 16; R(x, hz - 7, 22, 11, '#F4F1EA'); P([x - 2, hz - 7, x + 11, hz - 13, x + 24, hz - 7], '#4A5568'); R(x + 4, hz - 3, 3, 4, '#6B7A8C'); R(x + 13, hz - 3, 3, 4, '#6B7A8C'); } ground = '#C9CFC4'; ground2 = '#B3BAAE'; }
    else if (kind === 'coast') { R(0, hz - 6, W, G - hz + 6, '#5FA9CC'); R(0, hz - 6, W, 1.2, '#FFFFFF', 0, .5); for (let i = 0; i < 3; i++) { const x = 60 + i * 110 + rnd() * 30, y = hz + rnd() * 6; P([x - 7, y, x + 7, y, x + 5, y + 2.4, x - 5, y + 2.4], '#FFFFFF'); P([x, y - 9, x, y - .5, x + 6, y - .5], '#F3E6C8'); } ground = '#EAD9A8'; ground2 = '#DBC68E'; }
    else if (kind === 'tropical') { R(0, hz - 2, W, G - hz + 2, '#62B7C9'); ridge(hz + 6, 14, 4, '#63A97A', .95); for (let i = 0; i < 5; i++) palm(20 + i * 78 + rnd() * 24, hz + 12, .9); ground = '#E6D7A0'; ground2 = '#D5C386'; }
    else if (kind === 'hills') { ridge(hz, 26, 4, '#A8CDB2', .85); ridge(hz + 9, 16, 5, '#86B792'); for (let i = 0; i < 7; i++) R(0, hz + 11 + i * 2, W, .8, '#6FA27C', 0, .45); ground = '#9CC084'; ground2 = '#88B070'; }
    else if (kind === 'karst') { for (let i = 0; i < 7; i++) { const x = 10 + i * 52 + rnd() * 20, w = 9 + rnd() * 6, h = 24 + rnd() * 26, c = i % 2 ? '#8FBBA0' : '#A9CDB5'; R(x - w, hz + 10 - h, w * 2, h, c); E(x, hz + 10 - h, w, w * 1.25, c); } water = [hz + 8, 6, '#8CC4C0']; ground = '#9CC084'; ground2 = '#88B070'; }
    else if (kind === 'mount') { for (const [x, h, w] of [[50, 40, 70], [150, 54, 84], [262, 44, 78], [336, 34, 60]]) { const y = hz + 10; P([x - w, y, x, y - h, x + w, y], '#B4C0D8'); const s = .26; P([x - w * s, y - h * (1 - s), x, y - h, x + w * s, y - h * (1 - s), x + w * s * .45, y - h * (1 - s) - 2.5, x, y - h * (1 - s) + 1.5, x - w * s * .5, y - h * (1 - s) - 2], '#FFFFFF', .95); } ridge(hz + 8, 20, 4, '#93A9B8', 1, true); ground = m.land === 'plateau' ? '#C8C58F' : '#A9C48B'; ground2 = m.land === 'plateau' ? '#B5B27A' : '#94B276'; }
    else if (kind === 'desert') { ridge(hz, 18, 3, '#EBCB93', .95); ridge(hz + 9, 11, 4, '#DDB877'); ground = '#E3C287'; ground2 = '#D1AD6E'; }
    if (water) { R(0, water[0], W, water[1], water[2]); for (let i = 0; i < 6; i++) R(rnd() * W, water[0] + 2 + rnd() * (water[1] - 4), 10 + rnd() * 14, .8, '#FFFFFF', 0, .45); }

    // ----- 地面 -----
    R(0, G, W, H - G, ground); R(0, G, W, 1.4, ground2);
    for (let i = 0; i < 14; i++) R(rnd() * W, G + 3 + rnd() * (H - G - 4), 5 + rnd() * 9, .9, ground2, 0, .7);

    // ----- 房屋与场所 -----
    const lit = m.stage === 'elder' || m.stage === 'baby' || memorial ? '#FFE08A' : '#CFE4F0';
    const win = (x, y, w = 5, h = 6, c = lit) => { R(x, y, w, h, '#FFFFFF'); R(x + .7, y + .7, w - 1.4, h - 1.4, c); };
    const door = (x, y, w = 6, h = 10, c = '#7A5A44') => { R(x, y - h, w, h, c, 1); C(x + w - 1.4, y - h / 2, .5, '#F1D08A'); };
    const gable = (x, w, h, roofH, wall, roof) => { R(x, G - h, w, h, wall); P([x - 3, G - h, x + w / 2, G - h - roofH, x + w + 3, G - h], roof); };
    const block = (x, w, h, wall, trim, cols, rows) => { R(x, G - h, w, h, wall, 1.5); R(x, G - h, w, 2.4, trim); const cw = (w - 6) / cols, rh = (h - 12) / rows; for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) win(x + 3 + c * cw + (cw - 4.4) / 2, G - h + 5 + r * rh, 4.4, Math.min(6, rh - 2.5), rnd() < .5 ? lit : '#CFE4F0'); };
    const bx = 196;                                   // 建筑放在画面右侧，人在左前
    const home = () => {
        const h = m.home;
        if (h === 'camp') { for (const [x, k] of [[206, 1], [252, 1.25], [304, .9]]) { P([x - 15 * k, G, x, G - 17 * k, x + 15 * k, G], '#E9E4D6'); P([x - 3.4 * k, G, x, G - 9 * k, x + 3.4 * k, G], '#6F7480'); R(x - .4, G - 20 * k, .8, 4 * k, '#6F7480'); } R(232, G - 3, 8, 3, '#8A8F99'); }
        else if (h === 'hut') { gable(bx + 30, 62, 20, 13, '#D8B98C', '#A98253'); door(bx + 56, G, 7, 12); win(bx + 38, G - 14); R(bx + 100, G - 9, 1.2, 9, '#8A6A4A'); R(bx + 110, G - 9, 1.2, 9, '#8A6A4A'); R(bx + 98, G - 7, 16, .9, '#8A6A4A'); E(bx + 124, G - 2, 6, 3, '#C9A55F'); }
        else if (h === 'cottage') { gable(bx + 20, 78, 24, 14, '#F2EBDD', '#B5553F'); door(bx + 54, G, 8, 13); win(bx + 30, G - 17, 7, 7); win(bx + 78, G - 17, 7, 7); R(bx + 82, G - 43, 5, 9, '#B5553F'); for (let i = 0; i < 6; i++) R(bx + 104 + i * 5, G - 8, 1.3, 8, '#FFFFFF'); R(bx + 103, G - 6, 30, 1, '#FFFFFF'); }
        else if (h === 'house') { R(bx + 22, G - 42, 76, 42, '#F6F1E6'); P([bx + 17, G - 42, bx + 60, G - 58, bx + 103, G - 42], '#4F6E86'); R(bx + 22, G - 22, 76, 1.2, '#D9D2C3'); door(bx + 54, G, 9, 14, '#5C7389'); for (const x of [30, 44, 72, 86]) win(bx + x, G - 37, 6, 7); win(bx + 30, G - 16, 7, 8); win(bx + 80, G - 16, 7, 8); R(bx + 106, G - 10, 26, 10, '#E3DCCD'); R(bx + 106, G - 12, 26, 2, '#4F6E86'); }
        else if (h === 'dorm') { block(bx + 4, 132, 40, '#DCE1E6', '#8794A3', 9, 4); R(bx + 4, G - 5, 132, 5, '#B8C0CA'); for (let i = 0; i < 4; i++) { R(bx + 16 + i * 30, G - 49, 18, .8, '#6F7480'); R(bx + 19 + i * 30, G - 48, 4, 5, i % 2 ? '#E0663A' : '#5FB0A8'); R(bx + 26 + i * 30, G - 48, 5, 6, '#F4F1EA'); } }
        else { const rich = h === 'flat' || h === 'flat-own', own = h === 'flat-own', crowded = h === 'crowded'; if (crowded) { block(bx + 6, 46, 50, '#D6C9B8', '#9B8468', 4, 6); block(bx + 54, 44, 62, '#CFC3B2', '#9B8468', 4, 8); block(bx + 100, 40, 46, '#DCCFBE', '#9B8468', 4, 6); for (let i = 0; i < 5; i++) R(bx + 12 + i * 26, G - 30 - (i % 3) * 9, 9, 1, '#E0663A', 0, .8); } else { block(bx + 14, 54, rich ? 66 : 54, rich ? '#EEF2F5' : '#E4DED3', rich ? '#5C7389' : '#A8998A', rich ? 5 : 4, rich ? 8 : 6); block(bx + 76, 58, rich ? 56 : 46, rich ? '#E3EAF0' : '#DAD3C7', rich ? '#5C7389' : '#A8998A', rich ? 5 : 4, rich ? 7 : 5); if (own) { tree(bx + 70, G, .8); R(bx + 6, G - 4, 140, 1.2, '#FFFFFF'); } } }
    };
    const place = () => {
        const p = m.place;
        if (p === 'home') return home();
        if (p === 'classroom') { R(bx + 12, G - 40, 112, 40, '#F5EDE0'); R(bx + 12, G - 44, 112, 5, '#C0553F'); R(bx + 58, G - 52, 20, 9, '#C0553F'); C(bx + 68, G - 47.5, 2.6, '#FFFFFF'); for (let r = 0; r < 2; r++) for (let c = 0; c < 6; c++) if (!(r === 1 && (c === 2 || c === 3))) win(bx + 18 + c * 18, G - 36 + r * 16, 8, 8); door(bx + 61, G, 14, 15, '#8C6A52'); R(bx + 140, G - 46, 1, 46, '#8A8F99'); P([bx + 141, G - 46, bx + 153, G - 43, bx + 141, G - 40], '#E0663A'); }
        else if (p === 'campus') { R(bx + 28, G - 52, 92, 52, '#EDE6DA'); R(bx + 60, G - 64, 28, 12, '#EDE6DA'); P([bx + 56, G - 64, bx + 74, G - 74, bx + 92, G - 64], '#55708A'); C(bx + 74, G - 58, 3.4, '#FFFFFF'); for (let i = 0; i < 6; i++) R(bx + 34 + i * 15, G - 44, 5, 34, '#CFE4F0'); R(bx + 24, G - 10, 100, 3, '#D8D0C2'); door(bx + 68, G, 12, 9, '#55708A'); tree(bx + 8, G, 1.1); tree(bx + 138, G, 1); }
        else if (p === 'street') { const cols = ['#E88F6A', '#6FA8C9', '#E6C36A', '#7DB89A']; for (let i = 0; i < 4; i++) { const x = bx + 4 + i * 36, h = 30 + (i % 2) * 10; R(x, G - h, 34, h, i % 2 ? '#F3ECE0' : '#E9E1D3'); for (let k = 0; k < 2; k++) win(x + 6 + k * 14, G - h + 5, 7, 7); P([x - 1, G - 15, x + 35, G - 15, x + 33, G - 10, x + 1, G - 10], cols[i]); R(x + 4, G - 9, 12, 9, '#CFE4F0'); door(x + 21, G, 8, 9); } R(bx - 16, G - 26, 1.2, 26, '#6F7480'); C(bx - 15.4, G - 27, 2.2, '#FFE08A'); }
        else if (p === 'field') { for (let i = 0; i < 8; i++) { P([bx - 30 + i * 26, G + 1.5, bx - 20 + i * 26, G + 1.5, bx - 60 + i * 44, H, bx - 78 + i * 44, H], i % 2 ? '#7FAE5A' : '#D9C36A', .9); } gable(bx + 92, 30, 13, 9, '#D8B98C', '#A98253'); door(bx + 104, G, 5, 8); R(bx + 40, G - 16, 1.2, 16, '#8A6A4A'); R(bx + 33, G - 12, 15, 1.2, '#8A6A4A'); C(bx + 40.6, G - 18, 2.6, '#E6C36A'); P([bx + 36, G - 21, bx + 40.6, G - 24, bx + 45, G - 21], '#B98F5A'); tree(bx + 136, G, 1); }
        else if (p === 'site') { R(bx + 30, G - 46, 60, 46, '#C9CED5'); for (let r = 0; r < 5; r++) { R(bx + 26, G - 46 + r * 9.4, 68, 1, '#8A8F99'); } for (let c = 0; c < 6; c++) R(bx + 26 + c * 13.4, G - 46, 1, 46, '#8A8F99'); R(bx + 108, G - 70, 2.4, 70, '#E6A93A'); R(bx + 78, G - 70, 62, 2.2, '#E6A93A'); P([bx + 109, G - 78, bx + 140, G - 69, bx + 109, G - 69], '#E6A93A', .6); R(bx + 86, G - 68, .6, 16, '#6F7480'); R(bx + 83, G - 53, 7, 5, '#8A8F99'); E(bx + 6, G - 2, 12, 4, '#C9A55F'); R(bx + 126, G - 9, 16, 9, '#E0663A', 1); }
        else if (p === 'factory') { R(bx + 6, G - 30, 108, 30, '#D5DAE0'); for (let i = 0; i < 4; i++) P([bx + 6 + i * 27, G - 30, bx + 6 + i * 27, G - 43, bx + 33 + i * 27, G - 30], '#8D9AA8'); for (let i = 0; i < 5; i++) win(bx + 13 + i * 20, G - 22, 10, 7); door(bx + 50, G, 20, 11, '#6F7C8A'); R(bx + 120, G - 62, 9, 62, '#B9A79A'); R(bx + 119, G - 64, 11, 3, '#C0553F'); C(bx + 127, G - 70, 5, '#FFFFFF', .7); C(bx + 134, G - 78, 6.5, '#FFFFFF', .55); C(bx + 144, G - 86, 8, '#FFFFFF', .4); }
        else if (p === 'shop') { R(bx + 26, G - 38, 96, 38, '#F4EDE1'); R(bx + 26, G - 42, 96, 5, '#55708A'); for (let i = 0; i < 6; i++) P([bx + 24 + i * 16.7, G - 26, bx + 40.7 + i * 16.7, G - 26, bx + 39 + i * 16.7, G - 19, bx + 25.7 + i * 16.7, G - 19], i % 2 ? '#FFFFFF' : '#E0663A'); R(bx + 32, G - 17, 44, 13, '#CFE4F0'); for (let i = 0; i < 5; i++) C(bx + 38 + i * 8, G - 8, 2.4, ['#E6C36A', '#E0663A', '#7DB89A', '#E88F6A', '#6FA8C9'][i]); door(bx + 88, G, 14, 17, '#8C6A52'); R(bx + 6, G - 8, 14, 8, '#C9A55F', 1); C(bx + 10, G - 10, 2.4, '#E0663A'); C(bx + 15, G - 10, 2.4, '#7DB89A'); }
        else if (p === 'workshop') { gable(bx + 18, 92, 28, 12, '#E2D5C2', '#7A6A5C'); R(bx + 30, G - 22, 36, 22, '#5F5A55'); R(bx + 34, G - 9, 28, 1.6, '#C9A55F'); R(bx + 38, G - 15, 3, 6, '#E0663A'); R(bx + 48, G - 13, 8, 4, '#8D9AA8'); win(bx + 80, G - 19, 9, 8); R(bx + 122, G - 12, 3, 12, '#B98F5A'); R(bx + 128, G - 16, 3, 16, '#B98F5A'); R(bx + 134, G - 9, 3, 9, '#B98F5A'); }
        else if (p === 'office') { R(bx + 20, G - 78, 46, 78, '#7FA3C0', 2); for (let r = 0; r < 12; r++) for (let c = 0; c < 5; c++) R(bx + 24 + c * 8.2, G - 74 + r * 6, 5.6, 3.6, rnd() < .3 ? '#FFF1B8' : '#D7E8F3'); R(bx + 72, G - 54, 58, 54, '#9DB8CC', 2); for (let r = 0; r < 8; r++) for (let c = 0; c < 6; c++) R(bx + 76 + c * 8.7, G - 50 + r * 6, 6, 3.6, rnd() < .3 ? '#FFF1B8' : '#E3F0F7'); R(bx + 36, G - 9, 14, 9, '#55708A'); tree(bx + 142, G, .9); }
        else if (p === 'park') { tree(bx + 12, G, 1.5); tree(bx + 118, G, 1.8, '#5E9A68', '#7DB487'); tree(bx + 146, G, 1.1); R(bx + 46, G - 8, 34, 1.8, '#8C6A52'); R(bx + 46, G - 13, 34, 1.4, '#8C6A52'); R(bx + 49, G - 8, 1.6, 8, '#6F7480'); R(bx + 76, G - 8, 1.6, 8, '#6F7480'); E(bx + 80, G + (H - G) * .5, 60, (H - G) * .22, '#E9E3D3', .8); for (let i = 0; i < 6; i++) C(bx + 20 + i * 22 + rnd() * 6, G + 4 + rnd() * 4, 1.1, ['#E0663A', '#FFFFFF', '#E6C36A'][i % 3]); }
        else if (p === 'yard') { gable(bx + 46, 78, 24, 13, '#F2EBDD', '#6F7C8A'); door(bx + 80, G, 8, 13); win(bx + 56, G - 17, 7, 7); win(bx + 104, G - 17, 7, 7); tree(bx + 18, G, 1.5); R(bx + 4, G - 5, 9, 1.6, '#8C6A52'); R(bx + 5, G - 4, 1.2, 4, '#8C6A52'); R(bx + 11, G - 4, 1.2, 4, '#8C6A52'); for (let i = 0; i < 3; i++) { const x = bx + 132 + i * 7; R(x, G - 5, 5, 5, '#B5553F', 1); C(x + 2.5, G - 7, 2.6, '#5E9A68'); } }
        else if (p === 'war') { P([bx + 20, G, bx + 20, G - 30, bx + 34, G - 36, bx + 40, G - 22, bx + 56, G - 26, bx + 60, G], '#8C8A86'); P([bx + 84, G, bx + 84, G - 44, bx + 100, G - 40, bx + 104, G - 18, bx + 120, G - 22, bx + 122, G], '#7C7A77'); R(bx + 27, G - 22, 5, 6, '#55585E'); R(bx + 90, G - 34, 5, 6, '#55585E'); R(bx + 90, G - 22, 5, 6, '#55585E'); for (const [x, y, r] of [[60, 48, 9], [68, 60, 11], [80, 74, 14], [128, 40, 7], [134, 50, 9]]) C(bx + x, G - y, r, '#5E6067', .45); E(bx + 68, G - 1, 16, 3, '#6E6B66'); E(bx + 140, G - 1, 10, 2.4, '#6E6B66'); }
        else if (p === 'memorial') { E(bx + 70, G + 3, 78, 9, '#5E8F76'); R(bx + 68, G - 40, 3.4, 30, '#3A2F2A'); C(bx + 70, G - 48, 17, '#2F4A4A'); C(bx + 56, G - 40, 11, '#2F4A4A'); C(bx + 84, G - 42, 12, '#375654'); R(bx + 100, G - 20, 10, 12, '#C9CDD6', 3); R(bx + 97, G - 9, 16, 2.4, '#AEB3BE'); C(bx + 94, G - 9, 1.4, '#FFFFFF'); C(bx + 116, G - 9.4, 1.4, '#FFE08A'); C(bx + 91, G - 8.4, 1.2, '#FFE08A'); for (let i = 0; i < 4; i++) C(bx + 30 + rnd() * 90, G - 60 - rnd() * 24, 1.3, '#FFE08A', .85); }
        else home();
    };
    place();
    if (!memorial && !war && kind !== 'city' && kind !== 'rivercity' && kind !== 'desert' && kind !== 'coast') { m.land === 'northeast' || kind === 'mount' ? pine(22, G, 1.5) : kind === 'tropical' ? palm(20, G, 1.4) : tree(22, G, 1.5); }
    if (!memorial && !war && (kind === 'city' || kind === 'rivercity')) { R(20, G - 28, 1.2, 28, '#6F7480'); R(20, G - 28, 7, 1.2, '#6F7480'); C(27, G - 26.4, 1.8, '#FFE08A'); }

    // ----- 人物 -----
    const person = (x, p, front) => {
        const a = p.age, girl = p.sex === '女', cloth = CLOTH[p.role] || CLOTH.child, old = a >= 62, base = G + (front ? (H - G) * .42 : (H - G) * .2);
        const K = 1.5, h = K * (a < 2 ? 8 : a < 13 ? 9 + (a - 2) * .75 : a < 18 ? 17.5 + (a - 13) * .9 : old ? 20.5 - Math.min(2.5, (a - 62) * .08) : girl ? 21.5 : 23);
        const hr = K * (a < 6 ? 3 : a < 13 ? 3.2 : 3.4), lean = old && a >= 72 ? 2.2 : 0, bw = K * (a < 13 ? 5.4 : girl ? 6.4 : 7.2) * (a < 6 ? .9 : 1), top = base - h, neck = top + hr * 2 - .4, leg = Math.max(2.5, h * .3), hem = base - leg;
        E(x, base + .6, bw * .9, 1.3, '#000000', .16);
        R(x - bw * .3, hem - .5, 2.6, leg + .5, INK); R(x + bw * .3 - 2.6, hem - .5, 2.6, leg + .5, INK);
        if (girl && a >= 6) P([x - bw * .42 + lean, neck, x + bw * .42 + lean, neck, x + bw * .62, hem, x - bw * .62, hem], cloth);
        else P([x - bw * .5 + lean, neck, x + bw * .5 + lean, neck, x + bw * .46, hem, x - bw * .46, hem], cloth);
        if (p.role === 'me') R(x - bw * .5 + lean, neck + (hem - neck) * .55, bw, 1.5, '#FFFFFF', 0, .55);
        const hx = x + lean * 1.3, hy = top + hr;
        if (girl && a >= 6 && !old) { a < 18 ? (C(hx - hr * .95, hy + hr * .5, hr * .5, INK), C(hx + hr * .95, hy + hr * .5, hr * .5, INK)) : R(hx - hr, hy - .5, hr * 2, hr * 1.9, INK, hr * .6); }
        if (old) { C(hx, hy - .5, hr + .5, '#D5D8DE'); if (girl) C(hx - hr * .2, hy - hr - .6, hr * .5, '#D5D8DE'); }
        C(hx, hy, hr, INK);
        if (old && a >= 70) { R(x + bw * .5 + 2, base - h * .52, 1.1, h * .52, '#6B5442'); R(x + bw * .5 + .2, base - h * .52, 3.6, 1.2, '#6B5442'); }
        return { x, top, neck, hem, bw, lean };
    };
    if (!memorial) {
        const ppl = m.people || [], me = ppl.find(p => p.role === 'me') || { role: 'me', age: 20, sex: '男' };
        const elders = ppl.filter(p => p.role === 'mother' || p.role === 'father' || p.role === 'grandparent'), mate = ppl.find(p => p.role === 'partner'), kids = ppl.filter(p => p.role === 'child').slice(0, 4);
        let x = 132 - (elders.length ? 0 : 22) + (kids.length > 2 ? -14 : 0) + (mate ? -8 : 0);
        const baby = me.age < 2, holder = baby ? elders[0] : null;
        let ex = x - 22;
        for (const e of elders) { const f = person(ex, e, false); if (e === holder) { E(f.x + f.bw * .25, f.neck + 6, 5.2, 3.3, CLOTH.me); C(f.x + f.bw * .25 + 4.6, f.neck + 3.8, 2.6, INK); } ex -= 20; }
        if (baby && !holder) { R(x - 8, G + (H - G) * .42 - 6, 16, 5, '#C9A55F', 2); E(x - 1, G + (H - G) * .42 - 7, 5.5, 2.4, CLOTH.me); C(x + 5, G + (H - G) * .42 - 8, 2, INK); }
        else if (!baby) person(x, me, true);
        let kx = x + 20;
        if (mate) { person(kx, mate, true); kx += 19; }
        for (const k of kids) { person(kx, k, true); kx += k.age < 10 ? 14 : 17; }
        for (let i = 0; i < Math.min(3, m.grandchildren || 0); i++) { person(kx, { role: 'child', age: 3 + i * 2, sex: i % 2 ? '女' : '男' }, false); kx += 12; }
        if (m.ill || m.frail) { const bx2 = x - 4, by = G + (H - G) * .42 - (me.age < 13 ? 30 : 44); if (!baby) { C(bx2 + 9, by, 3.4, '#FFFFFF', .92); R(bx2 + 8.4, by - 2, 1.2, 4, '#D9534F'); R(bx2 + 7, by - .6, 4, 1.2, '#D9534F'); } }
    }
    return { w: W, h: H, ops };
}
exports.paint = paint;
exports.WIDTH = W;
exports.default = { paint, WIDTH: W };
