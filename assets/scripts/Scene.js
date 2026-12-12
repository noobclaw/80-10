'use strict';
// 方案 A 暖光微缩故事：保留场所、地貌与人物模型，纯程序化多层实色插画。
// 不用图片，也不依赖引擎：这里只产出一串图形（矩形、圆、折线），LifeApp 用 Graphics 照着画，tools/scene-preview.cjs 转成 SVG 检查。
// 画布逻辑宽 360，高度由调用方给；y 向下。每个图形可以有 fill（填色）和 stroke（描线）。
Object.defineProperty(exports, '__esModule', { value: true });
const W = 360, INK = '#3A312A', PAPER = '#F7EFE1', FAR = '#B5A497', SOFT = '#D5C09D', RED = '#C94A29', BLUE = '#739C9D', GOLD = '#C48A2C';
const LAND_KIND = {
    'north-city': 'city', 'south-city': 'city', 'river-city': 'rivercity', 'mountain-city': 'hillcity', 'north-plain': 'plain', northeast: 'plain', basin: 'plain',
    loess: 'loess', grassland: 'grass', 'water-town': 'water', coast: 'coast', tropical: 'coast', hills: 'hills', karst: 'karst', highland: 'mount', plateau: 'mount', desert: 'desert'
};
function rng(seed) { let a = (seed >>> 0) || 1; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

function paint(m, H, seed, night = false) {
    H = Math.max(60, H || 115);
    const ops = [], rnd = rng(seed || 7), LW = 1.1;
    const R = (x, y, w, h, fill, stroke = null, lw = LW) => ops.push({ t: 'r', x, y, w, h, fill, stroke, lw });
    const C = (x, y, r, fill, stroke = null, lw = LW) => ops.push({ t: 'c', x, y, r, fill, stroke, lw });
    const L = (pts, stroke = INK, lw = LW, fill = null, close = false) => ops.push({ t: 'l', pts, fill, stroke, lw, close });
    const G = H - Math.max(15, H * .19), hz = G - Math.min(30, H * .27);
    const memorial = m.place === 'memorial', war = m.place === 'war';
    const kind = m.abroad || !m.land ? (m.urban ? 'city' : 'hills') : LAND_KIND[m.land] || 'hills';
    const sky = memorial || night ? ['#23344D','#293D58','#2F4563','#344B6B','#53647A'] : war ? ['#C7CDD2','#BEC5CA','#B6BEC4','#AAB2B8','#A2AAAF'] : ['#FCE8C5','#FBE3BA','#F9D8A7','#F5CE99','#F2C28B'];
    sky.forEach((t,i)=>R(0,i*G/5,W,G/5+1,t));
    if (memorial || night && !war) { const stars=memorial?rnd:rng(seed||7); C(292, G*.28, 10, '#FCE09B'); C(296, G*.25, 9, sky[1]); for(let i=0;i<22;i++)C(20+stars()*320,6+stars()*G*.5,.5+stars()*.5,'#FCE8C5'); }
    else if (!war) { const low=m.stage==='baby'||m.stage==='elder',sx=m.stage==='baby'?56:300,sy=low?hz-6:G*.24;C(sx,sy,19,'#FADEAA');C(sx,sy,14,'#F8CD8E');C(sx,sy,low?11:8,'#E99959'); }
    if (!memorial) for (let i = 0; i < 2; i++) { const x = 70 + i * 150 + rnd() * 50, y = G * (.16 + rnd() * .16), k = .8 + rnd() * .5; L([x - 12 * k, y, x + 12 * k, y], war ? INK : FAR, LW); L([x - 5 * k, y - 4, x + 16 * k, y - 4], war ? INK : FAR, LW); }
    if (!memorial && !war) for (let i = 0; i < 2; i++) { const x = 150 + i * 26 + rnd() * 40, y = G * .2 + rnd() * 10; L([x - 3, y - 2, x, y, x + 3, y - 2], INK, .9); }

    // ----- 远景：填色山峦、屋顶、天际线与水面 -----
    const far = pts => L([...pts,W,G,0,G], null, 0, memorial?'#526079':war?'#8E979F':FAR,true);
    const ridge = (base, amp, n, sharp) => { const pts = []; for (let i = 0; i <= n; i++) { const x = i * W / n, up = (i % 2 ? 1 : .3) * amp * (.6 + rnd() * .5); pts.push(x, base - up); if (!sharp && i < n) pts.push(x + W / n / 2, base - up * .6); } far(pts); };
    const skyline = (base, minH, maxH) => { const pts = [0, base]; for (let x = 0; x < W;) { const w = 12 + rnd() * 16, h = minH + rnd() * (maxH - minH); pts.push(x, base - h, x + w, base - h, x + w, base); x += w + rnd() * 4; pts.push(x, base); } far(pts); };
    const waves = (y0, n) => { R(0,y0-2,W,Math.max(2,G-y0),memorial?'#4A6176':'#A6BFBA'); for (let i = 0; i < n; i++) { const y = y0 + i * 3.4, x = 10 + rnd() * 40; for (let k = 0; k < 5; k++) L([x + k * 70 + rnd() * 20, y, x + k * 70 + 24 + rnd() * 14, y], BLUE, .8); } };
    if (war) { skyline(G, 6, 26); for (const [x, r] of [[250, 7], [258, 10], [270, 13]]) C(x, hz - 12 - r, r, null, FAR); }
    else if (kind === 'city') { skyline(G, 14, 44); }
    else if (kind === 'rivercity') { skyline(hz + 6, 12, 36); waves(hz + 10, 3); }
    else if (kind === 'hillcity') { ridge(hz + 4, 34, 4, false); skyline(G, 8, 26); }
    else if (kind === 'plain') { far([0, hz + 8, W, hz + 8]); for (let i = 0; i < 4; i++) L([0, hz + 12 + i * 3, W, hz + 12 + i * 3], SOFT, .8); if (m.land === 'northeast') for (let i = 0; i < 5; i++) { const x = 30 + i * 70 + rnd() * 20; L([x - 4, hz + 8, x, hz - 4, x + 4, hz + 8], FAR, LW); } }
    else if (kind === 'loess') { ridge(hz + 6, 26, 3, false); for (let i = 0; i < 3; i++) L([40 + i * 90, hz + 2 + i * 3, 110 + i * 90, hz + 2 + i * 3], SOFT, .8); }
    else if (kind === 'grass') { ridge(hz + 8, 12, 3, false); for (let i = 0; i < 6; i++) { const x = 30 + rnd() * 300, y = hz + 10 + rnd() * 6; C(x, y, 1.6, PAPER, FAR, .8); } }
    else if (kind === 'water') { for (let i = 0; i < 4; i++) { const x = 30 + i * 84 + rnd() * 14; L([x, hz + 6, x, hz - 4, x + 9, hz - 10, x + 18, hz - 4, x + 18, hz + 6], FAR, LW, FAR, true); } waves(hz + 9, 3); }
    else if (kind === 'coast') { far([0, hz, W, hz]); waves(hz + 4, 4); const x = 210 + rnd() * 60; L([x - 8, hz - 1, x + 8, hz - 1, x + 5, hz + 2, x - 5, hz + 2], INK, .9, PAPER, true); L([x, hz - 1, x, hz - 11, x + 7, hz - 2], INK, .9); }
    else if (kind === 'hills') { ridge(hz + 4, 24, 4, false); ridge(hz + 10, 12, 5, false); }
    else if (kind === 'karst') { for (let i = 0; i < 6; i++) { const x = 20 + i * 60 + rnd() * 18, w = 8 + rnd() * 6, h = 20 + rnd() * 24; L([x - w, hz + 10, x - w, hz + 10 - h + w, x - w * .6, hz + 10 - h, x + w * .6, hz + 10 - h, x + w, hz + 10 - h + w, x + w, hz + 10], FAR, LW, FAR, true); } waves(hz + 12, 2); }
    else if (kind === 'mount') { for (const [x, h, w] of [[60, 38, 60], [160, 52, 76], [270, 42, 70]]) { const y = hz + 10; L([x - w, y, x, y - h, x + w, y], FAR, LW, FAR, true); L([x - w * .22, y - h * .78, x - w * .06, y - h * .7, x + w * .08, y - h * .8, x + w * .2, y - h * .8], FAR, .8); } }
    else if (kind === 'desert') { ridge(hz + 8, 16, 3, false); ridge(hz + 12, 8, 4, false); }

    // ----- 地面 -----
    R(0,G,W,H-G,memorial?'#8C938C':war?'#B8B0A1':'#E6D5B8');
    L([0,H,115,G,215,G,320,H],null,0,memorial?'#A7AB9D':'#F2E3C8',true);
    L([0,G,W,G],SOFT,.8);
    for (let i = 0; i < 9; i++) { const x = rnd() * W, y = G + 4 + rnd() * (H - G - 6); L([x, y, x + 4 + rnd() * 8, y], SOFT, .8); }

    // ----- 建筑：暖墙、瓦顶、木门与亮灯窗；原有全部 place/home 分支保留 -----
    const box = (x, w, h) => {R(x+3,G-h+4,w,h,'#C6B394');R(x,G-h,w,h,war?'#C7BEB0':PAPER,INK);R(x+w-5,G-h+1,4,h-1,'#D9C5A6');R(x+1,G-4,w-2,3,'#B8A38A');};
    const roof = (x, w, h, rh, over = 3) => {L([x - over, G - h, x + w / 2, G - h - rh, x + w + over, G - h], INK, LW, '#59636E', true);for(let row=0;row<3;row++){const t=(row+1)/4,yy=G-h-rh*t;for(let col=0;col<8;col++){const xx=x+w*t/2+col*w*(1-t)/8;R(Math.round(xx),Math.round(yy),Math.max(1,w*(1-t)/10),1,'#8A9091');}}};
    const win = (x, y, w = 5, h = 5) => {R(x,y,w,h,'#FCE09B','#8C6239',.8);L([x+w/2,y,x+w/2,y+h],'#8C6239',.5);R(x+.7,y+.7,Math.max(.5,w/2-1),1,'#FFF3C9');L([x,y+h/2,x+w,y+h/2],'#8C6239',.5);}
    const door = (x, w = 6, h = 10) => {R(x,G-h,w,h,'#8C6239',INK,.8);C(x+w*.75,G-h*.45,.55,'#FCE09B');}
    const grid = (x, w, h, cols, rows) => { const cw = (w - 6) / cols, rh = (h - 10) / rows; for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) win(x + 3 + c * cw + (cw - 3.6) / 2, G - h + 5 + r * rh, 3.6, Math.min(4.6, rh - 2.4)); };
    const shadow = (x,y,w) => L([x-w,y,x-w*.6,y-1.4,x+w*.6,y-1.4,x+w,y,x+w*.6,y+1.4,x-w*.6,y+1.4],null,0,'#BEAE94',true);
    const tree = (x,k=1) => {shadow(x,G+1,11*k);R(x-1.8*k,G-17*k,3.6*k,17*k,'#8C6239');L([x,G-6*k,x-6*k,G-17*k,x,G-12*k,x+6*k,G-20*k],'#8C6239',2*k);C(x-4*k,G-19*k,7*k,'#4E7742');C(x+4*k,G-20*k,8*k,'#6B9657');C(x,G-25*k,7*k,'#83A665');C(x-3*k,G-27*k,3.5*k,'#A1B77C');for(let i=0;i<9;i++)R(Math.round(x-9*k+(i%3)*6*k),Math.round(G-28*k+Math.floor(i/3)*5*k),3*k,2*k,i%2?'#9DB976':'#587E47');};
    const pine = (x,k=1) => {shadow(x,G+1,9*k);R(x-k,G-15*k,2*k,15*k,'#8C6239');for(let i=0;i<3;i++){const y=G-(3+i*4)*k,w=(7-i*1.5)*k;L([x-w,y,x,y-10*k,x+w,y],INK,.6,i%2?'#6B9657':'#4E7742',true);}};
    const bx = 196;
    const home = () => {
        const h = m.home;
        if (h === 'camp') { for (const [x, k] of [[212, 1], [258, 1.25], [308, .9]]) { L([x - 15 * k, G, x, G - 17 * k, x + 15 * k, G], INK, LW, '#D8C29B', true); L([x, G - 17 * k, x, G - 22 * k], INK, .8); L([x - 3 * k, G, x, G - 9 * k, x + 3 * k, G], INK, .8); } }
        else if (h === 'hut') { box(bx + 34, 58, 19); roof(bx + 34, 58, 19, 12, 4); door(bx + 58, 7, 11); win(bx + 42, G - 14); L([bx + 104, G, bx + 104, G - 9, bx + 120, G - 9, bx + 120, G], INK, .8); L([bx + 104, G - 5, bx + 120, G - 5], INK, .8); }
        else if (h === 'cottage') { box(bx + 22, 76, 23); roof(bx + 22, 76, 23, 14); door(bx + 55, 8, 13); win(bx + 32, G - 17, 7, 7); win(bx + 80, G - 17, 7, 7); R(bx + 82, G - 43, 5, 9, PAPER, INK, .8); for (let i = 0; i < 6; i++) L([bx + 106 + i * 5, G, bx + 106 + i * 5, G - 8], INK, .8); L([bx + 104, G - 5, bx + 134, G - 5], INK, .8); }
        else if (h === 'house') { box(bx + 24, 74, 42); roof(bx + 24, 74, 42, 15, 5); L([bx + 24, G - 21, bx + 98, G - 21], INK, .8); door(bx + 56, 9, 14); for (const x of [32, 46, 72, 86]) win(bx + x, G - 37, 6, 7); win(bx + 32, G - 16, 7, 8); win(bx + 82, G - 16, 7, 8); box(bx + 106, 26, 10); }
        else if (h === 'dorm') { box(bx + 6, 130, 40); grid(bx + 6, 130, 40, 9, 4); L([bx + 6, G - 5, bx + 136, G - 5], INK, .8); for (let i = 0; i < 4; i++) { L([bx + 18 + i * 30, G - 49, bx + 36 + i * 30, G - 49], INK, .8); R(bx + 21 + i * 30, G - 48, 4, 5, i === 1 ? RED : null, INK, .8); R(bx + 28 + i * 30, G - 48, 5, 6, null, INK, .8); } }
        else { const rich = h === 'flat' || h === 'flat-own', crowded = h === 'crowded'; if (crowded) { box(bx + 8, 44, 50); grid(bx + 8, 44, 50, 4, 6); box(bx + 54, 44, 62); grid(bx + 54, 44, 62, 4, 8); box(bx + 100, 40, 46); grid(bx + 100, 40, 46, 4, 6); L([bx + 50, G - 30, bx + 58, G - 28], INK, .8); L([bx + 96, G - 38, bx + 104, G - 36], INK, .8); } else { box(bx + 16, 52, rich ? 66 : 54); grid(bx + 16, 52, rich ? 66 : 54, rich ? 5 : 4, rich ? 8 : 6); box(bx + 78, 56, rich ? 56 : 46); grid(bx + 78, 56, rich ? 56 : 46, rich ? 5 : 4, rich ? 7 : 5); if (h === 'flat-own') tree(bx + 146, .9); } }
    };
    const place = () => {
        const p = m.place;
        if (p === 'home') return home();
        if (p === 'classroom') { box(bx + 14, 110, 40); L([bx + 14, G - 44, bx + 124, G - 44], INK, 1.6); for (let r = 0; r < 2; r++) for (let c = 0; c < 6; c++) if (!(r === 1 && (c === 2 || c === 3))) win(bx + 20 + c * 18, G - 36 + r * 16, 8, 8); door(bx + 62, 14, 15); L([bx + 142, G, bx + 142, G - 46], INK, LW); L([bx + 142, G - 46, bx + 154, G - 43, bx + 142, G - 40], INK, LW, RED, true); }
        else if (p === 'campus') { box(bx + 30, 90, 50); R(bx + 60, G - 62, 30, 12, PAPER, INK); L([bx + 56, G - 62, bx + 75, G - 73, bx + 94, G - 62], INK, LW, '#D8C29B', true); C(bx + 75, G - 56, 3, null, INK, .8); for (let i = 0; i < 6; i++) R(bx + 36 + i * 14.4, G - 43, 5, 32, null, INK, .8); L([bx + 24, G - 9, bx + 126, G - 9], INK, .8); tree(bx + 10, 1.1); tree(bx + 140, 1); }
        else if (p === 'street') { for (let i = 0; i < 4; i++) { const x = bx + 6 + i * 35, h = 30 + (i % 2) * 10; box(x, 33, h); for (let k = 0; k < 2; k++) win(x + 6 + k * 14, G - h + 5, 7, 7); L([x - 1, G - 15, x + 34, G - 15, x + 31, G - 10, x + 2, G - 10], INK, .9, i === 1 ? RED : '#C9953B', true); R(x + 4, G - 9, 12, 9, null, INK, .8); door(x + 21, 7, 9); } L([bx - 12, G, bx - 12, G - 26, bx - 5, G - 26], INK, LW); C(bx - 5, G - 24, 1.8, PAPER, INK, .8); }
        else if (p === 'field') { for (let i = 0; i < 8; i++) L([bx - 30 + i * 26, G + 1.5, bx - 74 + i * 44, H], INK, .8); box(bx + 94, 28, 13); roof(bx + 94, 28, 13, 9); door(bx + 105, 5, 8); L([bx + 42, G, bx + 42, G - 16], INK, LW); L([bx + 35, G - 12, bx + 49, G - 12], INK, LW); C(bx + 42, G - 18, 2.4, PAPER, INK); L([bx + 37, G - 20.5, bx + 42, G - 24, bx + 47, G - 20.5], INK, .9); tree(bx + 138, 1); }
        else if (p === 'site') { box(bx + 32, 58, 46); for (let r = 1; r < 5; r++) L([bx + 32, G - 46 + r * 9.2, bx + 90, G - 46 + r * 9.2], INK, .8); for (let c = 1; c < 5; c++) L([bx + 32 + c * 11.6, G, bx + 32 + c * 11.6, G - 46], INK, .8); L([bx + 110, G, bx + 110, G - 70], INK, 1.4); L([bx + 80, G - 70, bx + 142, G - 70], INK, 1.4); L([bx + 110, G - 78, bx + 142, G - 70], INK, .8); L([bx + 110, G - 78, bx + 86, G - 70], INK, .8); L([bx + 88, G - 70, bx + 88, G - 54], INK, .8); R(bx + 85, G - 54, 6, 5, RED, INK, .8); R(bx + 128, G - 9, 16, 9, PAPER, INK); }
        else if (p === 'factory') { const pts = [bx + 8, G, bx + 8, G - 30]; for (let i = 0; i < 4; i++) pts.push(bx + 8 + i * 27, G - 43, bx + 35 + i * 27, G - 30); pts.push(bx + 116, G); L(pts, INK, LW, '#D8C29B', true); for (let i = 0; i < 5; i++) win(bx + 15 + i * 20, G - 22, 10, 7); door(bx + 52, 20, 11); R(bx + 122, G - 62, 9, 62, PAPER, INK); L([bx + 121, G - 58, bx + 132, G - 58], INK, .8); C(bx + 130, G - 70, 4.5, null, FAR); C(bx + 138, G - 79, 6, null, FAR); C(bx + 149, G - 88, 7.5, null, FAR); }
        else if (p === 'shop') { box(bx + 28, 94, 38); L([bx + 28, G - 42, bx + 122, G - 42], INK, 1.6); const z = [bx + 26, G - 26]; for (let i = 0; i < 6; i++) z.push(bx + 26 + i * 16.4 + 8.2, G - 19, bx + 26 + (i + 1) * 16.4, G - 26); L(z, INK, LW, RED, true); R(bx + 34, G - 17, 42, 13, null, INK, .8); for (let i = 0; i < 4; i++) C(bx + 41 + i * 9.5, G - 8, 2.4, null, INK, .8); door(bx + 90, 14, 17); R(bx + 8, G - 8, 14, 8, PAPER, INK); }
        else if (p === 'workshop') { box(bx + 20, 90, 28); roof(bx + 20, 90, 28, 12); R(bx + 32, G - 22, 36, 22, null, INK); L([bx + 36, G - 9, bx + 64, G - 9], INK, 1.2); R(bx + 40, G - 15, 3, 6, RED, INK, .8); R(bx + 50, G - 13, 8, 4, null, INK, .8); win(bx + 82, G - 19, 9, 8); for (const [x, h] of [[124, 12], [130, 16], [136, 9]]) L([bx + x, G, bx + x, G - h], INK, 1.6); }
        else if (p === 'office') { box(bx + 22, 44, 78); for (let c = 1; c < 5; c++) L([bx + 22 + c * 8.8, G, bx + 22 + c * 8.8, G - 78], INK, .7); for (let r = 1; r < 9; r++) L([bx + 22, G - r * 8.6, bx + 66, G - r * 8.6], INK, .7); box(bx + 74, 56, 54); for (let c = 1; c < 6; c++) L([bx + 74 + c * 9.3, G, bx + 74 + c * 9.3, G - 54], INK, .7); for (let r = 1; r < 6; r++) L([bx + 74, G - r * 9, bx + 130, G - r * 9], INK, .7); tree(bx + 144, .9); }
        else if (p === 'park') { tree(bx + 14, 1.5); tree(bx + 120, 1.8); tree(bx + 148, 1.1); L([bx + 46, G - 8, bx + 80, G - 8], INK, 1.6); L([bx + 46, G - 13, bx + 80, G - 13], INK, 1.2); L([bx + 50, G, bx + 50, G - 8], INK, LW); L([bx + 76, G, bx + 76, G - 8], INK, LW); for (let i = 0; i < 5; i++) C(bx + 24 + i * 24 + rnd() * 6, G + 5 + rnd() * 3, 1, i === 2 ? RED : null, INK, .7); }
        else if (p === 'yard') { box(bx + 48, 76, 23); roof(bx + 48, 76, 23, 13); door(bx + 81, 8, 13); win(bx + 58, G - 17, 7, 7); win(bx + 106, G - 17, 7, 7); tree(bx + 20, 1.5); L([bx + 4, G - 5, bx + 13, G - 5], INK, 1.4); L([bx + 5.5, G, bx + 5.5, G - 5], INK, .9); L([bx + 11.5, G, bx + 11.5, G - 5], INK, .9); for (let i = 0; i < 3; i++) { const x = bx + 134 + i * 7; R(x, G - 5, 5, 5, PAPER, INK, .8); C(x + 2.5, G - 7.4, 2.4, PAPER, INK, .8); } }
        else if (p === 'war') { L([bx + 22, G, bx + 22, G - 30, bx + 34, G - 36, bx + 40, G - 22, bx + 54, G - 26, bx + 58, G], INK, LW, '#D8C29B', true); L([bx + 86, G, bx + 86, G - 44, bx + 100, G - 40, bx + 104, G - 18, bx + 118, G - 22, bx + 120, G], INK, LW, '#D8C29B', true); win(bx + 28, G - 22, 5, 6); win(bx + 91, G - 34, 5, 6); win(bx + 91, G - 22, 5, 6); for (const [x, y, r] of [[62, 48, 8], [70, 60, 10], [82, 74, 13]]) C(bx + x, G - y, r, null, INK, .8); L([bx + 60, G - 1, bx + 80, G - 3, bx + 74, G], INK, .8); }
        else if (p === 'memorial') { L([bx + 10, G, bx + 40, G - 6, bx + 100, G - 8, bx + 150, G], INK, LW, '#D8C29B', true); L([bx + 70, G - 8, bx + 70, G - 34], INK, 1.4); C(bx + 70, G - 44, 15, PAPER, INK); L([bx + 62, G - 42, bx + 70, G - 34, bx + 79, G - 45], INK, .8); L([bx + 100, G - 8, bx + 100, G - 18, bx + 103, G - 21, bx + 107, G - 21, bx + 110, G - 18, bx + 110, G - 8], INK, LW, '#D8C29B', true); C(bx + 96, G - 9, 1.5, RED); C(bx + 115, G - 9, 1.5, RED); C(bx + 92, G - 7.5, 1.2, RED); }
        else home();
    };
    place();
    if (!memorial && !war) { if (kind === 'city' || kind === 'rivercity') { L([20, G, 20, G - 28, 27, G - 28], INK, LW); C(27, G - 26.4, 1.8, PAPER, INK, .8); } else if (kind !== 'desert' && kind !== 'coast') (m.land === 'northeast' || kind === 'mount' ? pine : tree)(22, 1.5); }

    // ----- 人物：年龄、性别、驼背、拐杖及抱婴儿逻辑保持；暖肤色与低饱和衣着 -----
    const person = (x, p, front) => {
        const a = p.age, girl = p.sex === '女', me = p.role === 'me', old = a >= 62, base = G + (front ? (H - G) * .42 : (H - G) * .2), K = 1.5;
        const h = K * (a < 2 ? 8 : a < 13 ? 9 + (a - 2) * .75 : a < 18 ? 17.5 + (a - 13) * .9 : old ? 20.5 - Math.min(2.5, (a - 62) * .08) : girl ? 21.5 : 23);
        const hr = K * (a < 6 ? 3 : a < 13 ? 3.2 : 3.4), lean = old && a >= 72 ? 2.2 : 0, bw = K * (a < 13 ? 5.4 : girl ? 6.4 : 7.2) * (a < 6 ? .9 : 1), top = base - h, neck = top + hr * 2 - .4, leg = Math.max(2.5, h * .3), hem = base - leg;
        shadow(x,base+1,bw*.85);
        L([x - bw * .22, hem, x - bw * .22, base], INK, 1.3); L([x + bw * .22, hem, x + bw * .22, base], INK, 1.3);
        const flare = girl && a >= 6 ? .62 : .46, sh = girl && a >= 6 ? .42 : .5;
        L([x - bw * sh + lean, neck, x + bw * sh + lean, neck, x + bw * flare, hem, x - bw * flare, hem], INK, LW, me ? RED : p.role==='mother'?'#3D7A74':p.role==='father'?'#4A6482':p.role==='partner'?'#C9953B':'#72958B', true);
        L([x-1+lean,neck+3,x+lean,hem-1],'#E8B48C',.65);R(x+lean,neck+4,1,1,'#FCE8C5');const hx = x + lean * 1.3, hy = top + hr;
        if (girl && a >= 6 && !old) { if (a < 18) { C(hx - hr * .95, hy + hr * .5, hr * .45, INK); C(hx + hr * .95, hy + hr * .5, hr * .45, INK); } else R(hx - hr, hy - .5, hr * 2, hr * 1.8, INK); }
        C(hx,hy,hr,'#F3CFA8',INK,.65);
        L([hx-hr*.4,hy+hr*.15,hx-hr*.25,hy+hr*.15],INK,.7);L([hx+hr*.25,hy+hr*.15,hx+hr*.4,hy+hr*.15],INK,.7);
        R(hx-2,hy+2,1,1,'#D9967C');R(hx+2,hy+2,1,1,'#D9967C');L([hx-1,hy+2.5,hx,hy+3,hx+1,hy+2.5],INK,.5);if(girl&&a>=6&&!old)R(hx+hr*.8,hy-hr*.2,2,2,me?'#D3AB5C':'#C94A29');
        L([x-bw*.45+lean,neck+2,x-bw*.8,hem-2], '#F3CFA8',2.2);L([x+bw*.45+lean,neck+2,x+bw*.85,hem-2],'#F3CFA8',2.2);
        if (!old) L([hx - hr * .92, hy - hr * .35, hx - hr * .3, hy - hr * .98, hx + hr * .5, hy - hr * .9, hx + hr * .92, hy - hr * .3, hx + hr * .5, hy - hr * .5, hx - hr * .5, hy - hr * .45], INK, .6, INK, true);
        else {L([hx-hr*.92,hy-hr*.3,hx-hr*.3,hy-hr,hx+hr*.6,hy-hr*.8,hx+hr*.92,hy-hr*.2], '#DCD8CD',2);if(girl)C(hx-hr*.1,hy-hr-.8,hr*.42,'#DCD8CD',INK,.8);}
        if (old && a >= 70) { L([x + bw * .5 + 2.6, base, x + bw * .5 + 2.6, base - h * .52, x + bw * .5 + .2, base - h * .52], INK, 1.1); }
        return { x, neck, bw };
    };
    if (!memorial) {
        const ppl = m.people || [], me = ppl.find(p => p.role === 'me') || { role: 'me', age: 20, sex: '男' };
        const elders = ppl.filter(p => p.role === 'mother' || p.role === 'father' || p.role === 'grandparent'), mate = ppl.find(p => p.role === 'partner'), kids = ppl.filter(p => p.role === 'child').slice(0, 4);
        const x = 132 - (elders.length ? 0 : 22) + (kids.length > 2 ? -14 : 0) + (mate ? -8 : 0), baby = me.age < 2, holder = baby ? elders[0] : null, by = G + (H - G) * .42;
        let ex = x - 22;
        for (const e of elders) { const f = person(ex, e, false); if (e === holder) { ops.push({ t: 'c', x: f.x + f.bw * .3, y: f.neck + 6, r: 3.6, fill: RED, stroke: INK, lw: .8 }); C(f.x + f.bw * .3 + 3.6, f.neck + 3.2, 2.2, '#F3CFA8', INK, .8); } ex -= 20; }
        if (baby && !holder) { L([x - 9, by, x - 9, by - 6, x + 9, by - 6, x + 9, by], INK, LW, '#D8C29B', true); C(x - 1, by - 8, 3.4, RED, INK, .8); C(x + 4.6, by - 9.5, 2.2, '#F3CFA8', INK, .8); }
        else if (!baby) person(x, me, true);
        let kx = x + 20;
        if (mate) { person(kx, mate, true); kx += 19; }
        for (const k of kids) { person(kx, k, true); kx += k.age < 10 ? 14 : 17; }
        for (let i = 0; i < Math.min(3, m.grandchildren || 0); i++) { person(kx, { role: 'child', age: 3 + i * 2, sex: i % 2 ? '女' : '男' }, false); kx += 12; }
    }
    if(!war&&!memorial)for(let i=0;i<12;i++){const x=8+i*29,y=H-3-i%3;R(x,y,1,3,'#7F9868');R(x-1,y,3,1,i%4===0?'#D97248':'#B9B77E');}
    // Cool the landscape, retaining warm windows and people. Keep stars independent of scenery RNG.
    if (night) {
        const dusk = { [FAR]:'#566882', [SOFT]:'#788296', [PAPER]:'#C9BCA8',
            '#A6BFBA':'#44677C', '#FCE8C5':'#F1C57B', '#8E979F':'#53647A' };
        for (const op of ops) {
            if (dusk[op.fill]) op.fill = dusk[op.fill];
            if (dusk[op.stroke]) op.stroke = dusk[op.stroke];
        }
        R(0,0,W,H,'#101D3328');
    }
    return { w: W, h: H, ops };
}
exports.paint = paint;
exports.WIDTH = W;
exports.default = { paint, WIDTH: W };
