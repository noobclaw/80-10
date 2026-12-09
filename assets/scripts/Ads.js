'use strict';
// 激励视频。只有玩家自己点了才播，看完才给东西；没有广告位或平台不支持时 ready() 为假，相关按钮全部不出现。
// TapTap：tap.createRewardedVideoAd({adUnitId})，整个游戏只建一个实例，只认 onClose 里的 isEnded === true；平台没明说「看完了」就不算看完。
Object.defineProperty(exports, '__esModule', { value: true });
let UNIT = '', ad = null, waiting = null, test = false;
function setUnit(id) { UNIT = String(id || ''); }
function setTest(on) { test = !!on; }
const host = () => (typeof tap !== 'undefined' && tap && typeof tap.createRewardedVideoAd === 'function' ? tap : typeof wx !== 'undefined' && wx && typeof wx.createRewardedVideoAd === 'function' ? wx : null);
function ready() { return test || (!!UNIT && !!host()); }
function finish(ok) { const w = waiting; waiting = null; if (w) { clearTimeout(w.timer); w.resolve(!!ok); } }
function show() {
    if (test) return Promise.resolve(true);
    if (!ready()) return Promise.resolve(false);
    if (waiting) return Promise.resolve(false);            // 上一段还没结束，不重复拉起
    return new Promise(resolve => {
        waiting = { resolve, timer: setTimeout(() => finish(false), 180000) };
        try {
            if (!ad) { ad = host().createRewardedVideoAd({ adUnitId: UNIT }); ad.onClose(res => finish(!!res && res.isEnded === true)); if (ad.onError) ad.onError(() => finish(false)); }
            const p = ad.show(); if (p && p.catch) p.catch(() => { const q = ad.load && ad.load(); if (q && q.then) q.then(() => ad.show()).catch(() => finish(false)); else finish(false); });
        } catch (e) { finish(false); }
    });
}
exports.setUnit = setUnit; exports.setTest = setTest; exports.ready = ready; exports.show = show;
exports.default = { setUnit, setTest, ready, show };
