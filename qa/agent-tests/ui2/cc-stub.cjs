'use strict';
// QA copy of tools/ui-preview/cc-stub.cjs (changes: scheduleOnce records its callbacks; destroy() also invalidates descendants, as the engine does once the frame ends).
// 假的 cc：只记下每个节点的位置、图形和文字，供 render.cjs 画成 SVG。不是引擎，量字宽是估的。
const loose = obj => new Proxy(obj, { get: (t, k) => (k in t ? t[k] : (typeof k === 'symbol' ? undefined : (t[k] = () => undefined))) });
class Color { constructor(r = 0, g = 0, b = 0, a = 255) { this.r = r; this.g = g; this.b = b; this.a = a; } fromHEX(s) { const h = s.replace('#', ''); this.r = parseInt(h.slice(0, 2), 16); this.g = parseInt(h.slice(2, 4), 16); this.b = parseInt(h.slice(4, 6), 16); this.a = h.length > 6 ? parseInt(h.slice(6, 8), 16) : 255; return this; } clone() { return new Color(this.r, this.g, this.b, this.a); } }
class Comp { constructor(node) { this.node = node; } }
class UITransform extends Comp { constructor(n) { super(n); this.ax = .5; this.ay = .5; this.width = 0; this.height = 0; } setAnchorPoint(x, y) { this.ax = x; this.ay = y; } setContentSize(w, h) { this.width = w; this.height = h; } get contentSize() { return { width: this.width, height: this.height }; } }
class Graphics extends Comp { constructor(n) { super(n); this.out = []; this.path = []; this.fillColor = new Color(); this.strokeColor = new Color(); this.lineWidth = 1; this.fresh = false; }
    add(s) { if (this.fresh) { this.path = []; this.fresh = false; } this.path.push(s); }
    clear() { this.out = []; this.path = []; } rect(x, y, w, h) { this.add({ t: 'r', x, y, w, h, r: 0 }); } roundRect(x, y, w, h, r) { this.add({ t: 'r', x, y, w, h, r }); } circle(x, y, r) { this.add({ t: 'c', x, y, r }); } ellipse(x, y, rx, ry) { this.add({ t: 'e', x, y, rx, ry }); }
    moveTo(x, y) { this.add({ t: 'p', pts: [x, y] }); } lineTo(x, y) { const p = this.path[this.path.length - 1]; if (p && p.t === 'p') p.pts.push(x, y); } close() { }
    fill() { this.out.push({ shapes: this.path, fill: this.fillColor.clone ? this.fillColor.clone() : this.fillColor }); this.fresh = true; } stroke() { this.out.push({ shapes: this.path, stroke: this.strokeColor.clone ? this.strokeColor.clone() : this.strokeColor, lw: this.lineWidth }); this.fresh = true; } }
class Label extends Comp { constructor(n) { super(n); this.string = ''; this.fontSize = 20; this.lineHeight = 30; this.color = new Color(); this.horizontalAlign = 0; this.verticalAlign = 0; } }
Label.HorizontalAlign = { LEFT: 0, CENTER: 1, RIGHT: 2 }; Label.VerticalAlign = { TOP: 0, CENTER: 1, BOTTOM: 2 }; Label.Overflow = { NONE: 0, CLAMP: 1, SHRINK: 2, RESIZE_HEIGHT: 3 };
class ScrollView extends Comp { constructor(n) { super(n); this.off = 0; } scrollToTop() { this.off = 0; } getScrollOffset() { return { x: 0, y: this.off }; } scrollToOffset(v) { this.off = v.y; } getMaxScrollOffset() { return { x: 0, y: 1e6 }; } stopAutoScroll() { } }
class Mask extends Comp { } Mask.Type = { GRAPHICS_RECT: 0 };
class Canvas extends Comp { } class Camera extends Comp { } Camera.ProjectionType = { ORTHO: 0 };
class AudioSource extends Comp { play() { } stop() { } pause() { } playOneShot() { } }
class Node { constructor(name = '') { this.name = name; this.children = []; this.parent = null; this.x = 0; this.y = 0; this.comps = []; this.handlers = {}; this.isValid = true; this.active = true; }
    addChild(c) { c.parent = this; this.children.push(c); } setPosition(x, y) { this.x = x; this.y = y || 0; } setScale(x, y) { this.sx = x; this.sy = y == null ? x : y; } get position() { return { x: this.x, y: this.y }; }
    addComponent(C) { const c = loose(new C(this)); this.comps.push(c); return c; } getComponent(C) { return this.comps.find(c => c instanceof C) || null; }
    on(ev, fn, target) { (this.handlers[ev] = this.handlers[ev] || []).push(fn.bind(target)); } off() { }
    destroy() { const kill = n => { n.isValid = false; n.children.forEach(kill); }; kill(this); if (this.parent) { const i = this.parent.children.indexOf(this); if (i >= 0) this.parent.children.splice(i, 1); } } removeFromParent() { this.destroy(); } }
Node.EventType = { TOUCH_END: 'touch-end', TOUCH_START: 'touch-start', TOUCH_MOVE: 'touch-move', TOUCH_CANCEL: 'touch-cancel' };
class Component { constructor() { this.node = new Node('App'); this.__timers = []; } schedule() { } unschedule() { } scheduleOnce(fn, t) { this.__timers.push({ fn, t }); } }   // QA copy: timers are recorded so a test can fire them by hand
const store = new Map(), frame = { width: 390, height: 844 };
module.exports = { _decorator: { ccclass: () => c => c, property: () => () => { } }, Component, Node, Canvas, Camera, Layers: { Enum: { UI_2D: 1 } }, UITransform, Graphics, Color, Label, ScrollView, Mask, Vec2: class { constructor(x = 0, y = 0) { this.x = x; this.y = y; } }, AudioSource, AudioClip: class { }, JsonAsset: class { },
    resources: { load: (p, T, cb) => { if (p === 'world-points') cb(null, { json: require('fs').existsSync(module.exports.__assets + '/world-points.json') ? JSON.parse(require('fs').readFileSync(module.exports.__assets + '/world-points.json', 'utf8')) : [] }); else cb(new Error('none')); } },
    view: loose({ getVisibleSize: () => frame, getFrameSize: () => frame, setDesignResolutionSize() { } }), ResolutionPolicy: { SHOW_ALL: 0 }, sys: loose({ localStorage: { getItem: k => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)), removeItem: k => store.delete(k) }, isMobile: true, isBrowser: true }),
    profiler: { hideStats() { } }, game: loose({ on() { }, off() { } }), Game: { EVENT_HIDE: 'hide', EVENT_SHOW: 'show' }, isValid: o => !!o && o.isValid !== false, __frame: frame, __store: store, __assets: '' };
