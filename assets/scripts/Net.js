'use strict';
// 联网：只和「别人的人生」服务说话。所有请求失败都返回 null，游戏照常能玩。
Object.defineProperty(exports, '__esModule', { value: true });
let BASE = 'https://mgbtc.com/life-api';
function setBase(url) { BASE = String(url).replace(/\/+$/, ''); }
// 玩家同意隐私说明之前，一个请求都不发。
let enabled = false;
function setEnabled(on) { enabled = !!on; }
function request(method, path, body) {
    if (!enabled) return Promise.resolve(null);
    return new Promise(resolve => {
        const url = BASE + path, done = v => resolve(v == null ? null : v);
        try {
            if (typeof wx !== 'undefined' && wx && typeof wx.request === 'function') {
                wx.request({ url, method, data: body || undefined, header: { 'content-type': 'application/json' }, timeout: 8000, success: r => done(r.statusCode >= 200 && r.statusCode < 300 ? r.data : null), fail: () => done(null) });
            } else if (typeof fetch === 'function') {
                const ctl = typeof AbortController === 'function' ? new AbortController() : null, timer = setTimeout(() => ctl && ctl.abort(), 8000);
                fetch(url, { method, headers: body ? { 'content-type': 'application/json' } : undefined, body: body ? JSON.stringify(body) : undefined, signal: ctl ? ctl.signal : undefined })
                    .then(r => (r.ok ? r.json() : null)).then(done, () => done(null)).then(() => clearTimeout(timer));
            } else if (typeof XMLHttpRequest === 'function') {
                const x = new XMLHttpRequest(); x.open(method, url, true); x.timeout = 8000; if (body) x.setRequestHeader('content-type', 'application/json');
                x.onload = () => { try { done(x.status >= 200 && x.status < 300 ? JSON.parse(x.responseText) : null); } catch { done(null); } };
                x.onerror = x.ontimeout = () => done(null); x.send(body ? JSON.stringify(body) : null);
            } else done(null);
        } catch { done(null); }
    });
}
const q = o => Object.keys(o).filter(k => o[k] != null && o[k] !== '').map(k => k + '=' + encodeURIComponent(o[k])).join('&');
const submit = code => request('POST', '/lives', { code });
const list = (opts = {}) => request('GET', '/lives?' + q({ limit: 6, ...opts }));
const get = id => request('GET', '/lives/' + id);
const flower = id => request('POST', '/lives/' + id + '/flower');
const random = tag => request('GET', '/lives/random' + (tag ? '?tag=' + encodeURIComponent(tag) : ''));
const stats = game => request('GET', '/stats' + (game ? '?game=' + encodeURIComponent(game) : ''));
// 报个到（顺便说一声刚在哪里出生），拿回此刻在线人数和最近的动态。
const now = (id, born) => request('POST', '/now', { id, born: born || undefined });
exports.setBase = setBase; exports.setEnabled = setEnabled; exports.submit = submit; exports.list = list; exports.get = get; exports.flower = flower; exports.stats = stats; exports.random = random; exports.now = now;
exports.default = { setBase, setEnabled, submit, list, get, flower, stats, random, now };
