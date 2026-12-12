'use strict';
// 离线模拟宿主，每例重新加载模块，避免单例和广告位跨用例复用。
const { test, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const adsPath = require.resolve('../assets/scripts/Ads.js');
afterEach(() => {
    delete global.tap;
    delete global.wx;
    delete require.cache[adsPath];
});

function mockHost() {
    const calls = [];
    const ad = {
        onClose(fn) { this.close = fn; },
        onError(fn) { this.error = fn; },
        async show() { calls.push('show'); },
        async load() { calls.push('load'); }
    };
    return {
        calls, ad,
        createRewardedVideoAd(...args) { calls.push(args); return ad; }
    };
}

test('普通浏览器不显示广告，测试模式及默认导出兼容', async () => {
    const ads = require(adsPath);
    for (const key of ['setUnit', 'setTest', 'ready', 'show']) assert.equal(ads.default[key], ads[key]);
    assert.equal(ads.ready(), false);
    ads.setUnit('unused');
    assert.equal(ads.ready(), false);
    assert.equal(await ads.show(), false);
    ads.setTest(true);
    assert.equal(ads.ready(), true);
    assert.equal(await ads.show(), true);
    ads.setTest(false);
    assert.equal(ads.ready(), false);
});

test('TapTap 无广告位传空对象，拒绝并发，复用实例，严格判定完播', async () => {
    global.tap = mockHost();
    const ads = require(adsPath);
    assert.equal(ads.ready(), true);
    const first = ads.show();
    assert.deepEqual(tap.calls, [[{}], 'show']);
    assert.equal(await ads.show(), false);
    tap.ad.close({ isEnded: true });
    assert.equal(await first, true);
    for (const res of [{ isEnded: false }, { isEnded: 1 }, {}, undefined]) {
        const next = ads.show();
        tap.ad.close(res);
        assert.equal(await next, false);
    }
    assert.deepEqual(tap.calls, [[{}], ...Array(5).fill('show')]);
});

test('双宿主优先 TapTap，传入已配置的广告位', async () => {
    global.tap = mockHost();
    global.wx = mockHost();
    const ads = require(adsPath);
    ads.setUnit('tap-unit');
    const result = ads.show();
    tap.ad.close({ isEnded: true });
    assert.equal(await result, true);
    assert.deepEqual(tap.calls, [[{ adUnitId: 'tap-unit' }], 'show']);
    assert.deepEqual(wx.calls, []);
});

test('微信必须有广告位，TapTap 接口缺失时可回退微信', async () => {
    global.wx = mockHost();
    const ads = require(adsPath);
    assert.equal(ads.ready(), false);
    assert.equal(await ads.show(), false);
    assert.deepEqual(wx.calls, []);
    global.tap = {};
    ads.setUnit('wx-unit');
    assert.equal(ads.ready(), true);
    const result = ads.show();
    wx.ad.close({ isEnded: true });
    assert.equal(await result, true);
    assert.deepEqual(wx.calls, [[{ adUnitId: 'wx-unit' }], 'show']);
});

for (const success of [true, false]) {
    test('show 拒绝后只 load 并重试一次，重试' + (success ? '成功' : '失败'), async () => {
        global.tap = mockHost();
        let attempts = 0;
        tap.ad.show = async () => {
            tap.calls.push('show');
            if (++attempts === 1 || !success) throw new Error('show failed');
            tap.ad.close({ isEnded: true });
        };
        assert.equal(await require(adsPath).show(), success);
        assert.deepEqual(tap.calls, [[{}], 'show', 'load', 'show']);
    });
}

test('iOS 字符串错误码、errno 及缺失错误信息均结束等待且不发奖', async t => {
    global.tap = mockHost();
    const ads = require(adsPath);
    const codes = [];
    t.mock.method(console, 'warn', (_, code) => codes.push(code));
    for (const err of [{ errCode: '1004' }, { errno: '2004' }, { errCode: 1001, errno: -1 }, undefined, { errCode: Symbol() }]) {
        const result = ads.show();
        tap.ad.error(err);
        assert.equal(await result, false);
    }
    assert.deepEqual(codes, [1004, 2004, 1001]);
});

test('180 秒超时解除等待，过期的加载结果不能触发新播放', async t => {
    global.tap = mockHost();
    let timeout, loaded;
    t.mock.method(global, 'setTimeout', (fn, ms) => { timeout = { fn, ms }; });
    tap.ad.show = () => Promise.reject(new Error('not loaded'));
    tap.ad.load = () => new Promise(resolve => { loaded = resolve; });
    const ads = require(adsPath);
    const first = ads.show();
    await new Promise(setImmediate);
    assert.equal(timeout.ms, 180000);
    timeout.fn();
    assert.equal(await first, false);
    let shows = 0;
    tap.ad.show = () => { shows++; };
    const next = ads.show();
    loaded();
    await new Promise(setImmediate);
    assert.equal(shows, 1);
    tap.ad.close({ isEnded: true });
    assert.equal(await next, true);
});
