'use strict';
// 平台能力：分享给好友、读取「从哪段人生的分享点进来」。没有对应平台时全部安静地什么都不做。
// TapTap：tap.showShareboard({templateId, sceneParam})，模板在开发者后台建，sceneParam 会透传给被邀请的人。
// 微信：wx.shareAppMessage({title, query})。
Object.defineProperty(exports, '__esModule', { value: true });
let TAP_TEMPLATE = '';                    // TapTap 后台建好分享模板后把模板 ID 填在这里
function setTapTemplate(id) { TAP_TEMPLATE = String(id || ''); }
const hasTap = () => typeof tap !== 'undefined' && tap && typeof tap.showShareboard === 'function';
const hasWx = () => typeof wx !== 'undefined' && wx && typeof wx.shareAppMessage === 'function';
function canShare() { return (hasTap() && !!TAP_TEMPLATE) || hasWx(); }
function shareLife(id, title) {
    try {
        if (hasTap() && TAP_TEMPLATE) { tap.showShareboard({ templateId: TAP_TEMPLATE, sceneParam: 'life=' + id }); return true; }
        if (hasWx()) { wx.shareAppMessage({ title: title || '80亿分之一', query: 'life=' + id }); return true; }
    } catch (e) { /* 平台不支持就当没按 */ }
    return false;
}
// 启动参数里的人生编号。各平台放的位置不一样，都找一遍。
function pick(v) { if (!v) return ''; if (typeof v === 'string') { const m = /(?:^|[?&])life=([a-z0-9]{6,20})/.exec(v); return m ? m[1] : ''; } if (typeof v === 'object') return pick(v.life ? 'life=' + v.life : '') || pick(v.sceneParam) || pick(v.query) || pick(v.scene_param) || pick(v.extraData); return ''; }
function launchLife() {
    try {
        if (typeof tap !== 'undefined' && tap && typeof tap.getLaunchOptionsSync === 'function') { const id = pick(tap.getLaunchOptionsSync()); if (id) return id; }
        if (typeof wx !== 'undefined' && wx && typeof wx.getLaunchOptionsSync === 'function') { const id = pick(wx.getLaunchOptionsSync()); if (id) return id; }
        if (typeof location !== 'undefined' && location && location.search) return pick(location.search);
    } catch (e) { /* 读不到就当普通启动 */ }
    return '';
}
exports.setTapTemplate = setTapTemplate; exports.canShare = canShare; exports.shareLife = shareLife; exports.launchLife = launchLife; exports.pick = pick;
exports.default = { setTapTemplate, canShare, shareLife, launchLife, pick };
