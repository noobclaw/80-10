'use strict';
// TapTap H5 可以省略广告位，微信必须配置。仅玩家主动播放且宿主确认完播才发奖。
Object.defineProperty(exports, '__esModule', { value: true });
let UNIT = '', ad = null, waiting = null, test = false;
function setUnit(id) { UNIT = String(id || ''); }
function setTest(on) { test = !!on; }
function availableHost() {
    if (typeof tap !== 'undefined' && tap && typeof tap.createRewardedVideoAd === 'function') return tap;
    if (UNIT && typeof wx !== 'undefined' && wx && typeof wx.createRewardedVideoAd === 'function') return wx;
    return null;
}
function ready() { return test || !!availableHost(); }
function finish(ok) { const w = waiting; waiting = null; if (w) { clearTimeout(w.timer); w.resolve(!!ok); } }
function onError(err) {
    try {
        const code = Number(err && (err.errCode ?? err.errno));
        if (err && Number.isFinite(code)) console.warn('RewardedVideoAd', code);
    } catch (e) { /* 宿主返回异常值也要解除等待 */ }
    finish(false);
}
function show() {
    if (test) return Promise.resolve(true);
    const host = availableHost();
    if (!host || waiting) return Promise.resolve(false);
    return new Promise(resolve => {
        const request = { resolve, timer: setTimeout(() => finish(false), 180000) };
        waiting = request;
        try {
            if (!ad) {
                const instance = host.createRewardedVideoAd(UNIT ? { adUnitId: UNIT } : {});
                instance.onClose(res => finish(!!res && res.isEnded === true));
                if (instance.onError) instance.onError(onError);
                ad = instance;
            }
            // 超时或出错后，旧请求的异步重试不能影响下一次播放。
            Promise.resolve(ad.show()).catch(() => {
                if (waiting !== request) return;
                return ad.load().then(() => {
                    if (waiting === request) return ad.show();
                });
            }).catch(() => {
                if (waiting === request) finish(false);
            });
        } catch (e) { finish(false); }
    });
}
exports.setUnit = setUnit; exports.setTest = setTest; exports.ready = ready; exports.show = show;
exports.default = { setUnit, setTest, ready, show };
