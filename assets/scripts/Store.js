'use strict';
// Stage C injects __nativeStore.request(JSON string) -> Promise<JSON string>.
// Only Swift verifies StoreKit transactions. A missing native bridge must never
// fall through to a simulated purchase.
const ids = ['life_pro', 'tip_coffee', 'tip_meal'];
const key = 'one-life.pro', receipt = 'one-life.preview-purchase';
const listeners = new Set();
let storage, native = false, pro, busy = false;
function read(k) {
    try { return (storage || globalThis.localStorage).getItem(k) === '1'; }
    catch (_) { return false; }
}
function write(k, on) {
    try { (storage || globalThis.localStorage).setItem(k, on ? '1' : '0'); }
    catch (_) { /* Session access still works without persistent storage. */ }
}
function init(store, isNative) {
    storage = store;
    native = isNative === true;
    // iOS starts locked until StoreKit confirms the current account.
    pro = native ? false : read(key);
}
function isIapAvailable() {
    return typeof tap === 'undefined' && typeof wx === 'undefined';
}
function isPreview() {
    return isIapAvailable() && !native && !globalThis.jsb && !globalThis.__nativeStore;
}
function isPro() {
    return isIapAvailable() && (pro === undefined ? read(key) : pro);
}
function setPro(on) {
    if (!isIapAvailable()) return;
    const changed = isPro() !== !!on;
    pro = !!on;
    write(key, pro);
    if (changed) listeners.forEach(fn => fn(pro));
}
function onChange(fn) {
    listeners.add(fn);
    return () => listeners.delete(fn);
}
async function request(action, args) {
    let timer;
    try {
        const raw = await Promise.race([
            globalThis.__nativeStore.request(JSON.stringify({action, ...args})),
            new Promise(resolve => { timer = setTimeout(() => resolve(null), 120000); })
        ]);
        return (typeof raw === 'string' ? JSON.parse(raw) : raw) || {};
    } catch (_) { return {}; }
    finally { clearTimeout(timer); }
}
async function products() {
    if (!isIapAvailable()) return [];
    if (isPreview()) return ids.map(id => ({id, displayPrice:''}));
    const r = await request('products', {productIds:ids});
    return Array.isArray(r.products) ? r.products.filter(p => p && ids.includes(p.id) &&
        typeof p.displayPrice === 'string' && p.displayPrice.trim()) : [];
}
async function transact(action, productId) {
    if (!isIapAvailable() || busy || !ids.includes(productId)) return 'failed';
    busy = true;
    try {
        if (isPreview()) {
            if (action === 'restore' && !read(receipt) && !isPro()) return 'empty';
            if (productId === 'life_pro') { write(receipt, true); setPro(true); }
            return 'simulated';
        }
        const r = await request(action, {productId});
        if (r.status === 'cancelled' || r.status === 'pending') return r.status;
        if (action === 'restore' && r.status === 'empty') return 'empty';
        if (r.status !== 'success' || r.verified !== true || r.productId !== productId) return 'failed';
        if (productId === 'life_pro') setPro(true);
        return 'success';
    } finally { busy = false; }
}
const purchase = id => transact('purchase', id);
const restore = () => transact('restore', 'life_pro');
module.exports = {init, isPro, setPro, isIapAvailable, isPreview, products, purchase, restore, onChange};
