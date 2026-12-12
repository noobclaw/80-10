'use strict';
// The envelope belongs to JSB only. Store.js and Ads.js exchange their original JSON.
const Store = require('./Store.js');
let sequence = 0;
function install(bus, storage) {
    if (!bus) return;
    const pending = new Map();
    const bridge = (channel, timeout) => ({
        request(raw) {
            const payload = JSON.parse(raw);
            return new Promise(resolve => {
                const id = String(++sequence);
                const done = value => {
                    clearTimeout(timer);
                    pending.delete(id);
                    resolve(JSON.stringify(value));
                };
                const timer = setTimeout(() => done({}), timeout);
                pending.set(id, done);
                try {
                    bus.dispatchEventToNative('OneLife.request', JSON.stringify({id, channel, payload}));
                } catch (_) { done({}); }
            });
        }
    });
    const store = bridge('store', 120000);
    const ads = bridge('ads', 180000);
    let available = false;
    const syncAds = () => {
        if (available && storage.getItem('one-life.privacy') === 'yes') globalThis.__nativeAds = ads;
        else if (globalThis.__nativeAds === ads) delete globalThis.__nativeAds;
    };
    const handlers = {
        'OneLife.reply'(msg) {
            const done = pending.get(msg.id);
            if (done) done(msg.payload || {});
        },
        'OneLife.entitlement'(msg) {
            if (msg.productId === 'life_pro' && msg.verified === true && typeof msg.active === 'boolean') {
                Store.setPro(msg.active);
            }
        },
        'OneLife.ads'(msg) {
            available = msg.available === true;
            session.privacyRequired = msg.privacyRequired === true;
            syncAds();
        }
    };
    const session = {
        syncAds,
        privacyRequired: false,
        privacy() { bus.dispatchEventToNative('OneLife.privacy', ''); },
        close() {
            for (const event of Object.keys(handlers)) bus.removeNativeEventListener(event, handlers[event]);
            pending.forEach(done => done({}));
            if (globalThis.__nativeStore === store) delete globalThis.__nativeStore;
            if (globalThis.__nativeAds === ads) delete globalThis.__nativeAds;
        }
    };
    for (const event of Object.keys(handlers)) {
        const handler = handlers[event];
        handlers[event] = raw => {
            let msg;
            try { msg = JSON.parse(raw); } catch (_) { return; }
            if (msg && typeof msg === 'object') handler(msg);
        };
        bus.addNativeEventListener(event, handlers[event]);
    }
    globalThis.__nativeStore = store;
    bus.dispatchEventToNative('OneLife.ready', '');
    return session;
}
module.exports = {install};
