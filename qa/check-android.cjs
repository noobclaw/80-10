'use strict';
// Exercise LifeApp's actual startup and JSB contract offline, without opening Play.
const {test, afterEach} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), os = require('node:os');
const Module = require('node:module');
const editor = process.env.COCOS_CREATOR || path.join(os.homedir(), '.cache/cocos-creator-3.8.8/editor/CocosCreator.app');
const ts = require(path.join(editor, 'Contents/Resources/resources/3d/engine/node_modules/typescript'));
const cc = require('../tools/ui-preview/cc-stub.cjs');
const Store = require('../assets/scripts/Store.js');
const Ads = require('../assets/scripts/Ads.js');
const ids = ['life_pro','tip_coffee','tip_meal'];
const filename = require.resolve('../assets/scripts/LifeApp.ts');
const js = ts.transpileModule(fs.readFileSync(filename,'utf8'), {compilerOptions:{
    target:ts.ScriptTarget.ES2020, module:ts.ModuleKind.CommonJS, experimentalDecorators:true, esModuleInterop:true
}}).outputText;

function boot(os = 'Android', isNative = true) {
    const events = new Map(), sent = [];
    const bus = {
        addNativeEventListener:(k,fn)=>events.set(k,fn),
        removeNativeEventListener(k,fn) { assert.equal(events.get(k),fn); events.delete(k); },
        dispatchEventToNative(k,raw) { sent.push([k,raw && JSON.parse(raw)]); }
    };
    const storage = cc.sys.localStorage;
    storage.setItem('one-life.privacy','no');
    storage.setItem('one-life.pro','1');
    const sys = {localStorage:storage, os, OS:{ANDROID:'Android',IOS:'iOS'}, isNative, isBrowser:!isNative};
    const mod = new Module(filename);
    mod.filename = filename;
    mod.require = id=>id==='cc'?{...cc,sys,native:{jsbBridgeWrapper:bus}}:
        id==='cc/env'?{DEBUG:false}:Module.createRequire(filename)(id);
    mod._compile(js,filename);
    const app = new mod.exports.OneLifeApp();
    app.start();
    const emit = (event,obj)=>events.get(event)(JSON.stringify(obj));
    function answer(payload, reply) {
        const [event,msg] = sent.shift();
        assert.equal(event,'OneLife.request');
        assert.deepEqual(msg,{id:msg.id,channel:'store',payload});
        emit('OneLife.reply',{id:msg.id,payload:reply});
    }
    function close() {
        app.onDestroy();
        assert.equal(events.size,0);
        assert.equal(global.__nativeStore,undefined);
    }
    return {sent, emit, answer, close};
}

afterEach(()=>{
    delete global.tap; delete global.wx; delete global.__nativeStore;
    cc.__store.clear();
    Store.init(cc.sys.localStorage,false);
});

test('Android sync, stale local unlock, revocation, no SDK, and shutdown',async ()=>{
    const {sent, emit, close} = boot();
    assert.deepEqual(sent.shift(),['OneLife.ready','']);
    assert.equal(Store.isPreview(),false);
    assert.equal(Store.isPro(),false);
    emit('OneLife.ads',{available:false});
    assert.equal(Ads.ready(),false);
    const event = {productId:'life_pro',active:true,verified:true};
    emit('OneLife.entitlement',{...event,verified:false});
    assert.equal(Store.isPro(),false);
    emit('OneLife.entitlement',event);
    assert.equal(Store.isPro(),true);
    emit('OneLife.entitlement',{...event,active:false});
    assert.equal(Store.isPro(),false);
    const pending = Store.restore();
    close();
    assert.equal(await pending,'failed');
});

test('Localized Play prices, tips, pending, cancellation, verification and restore',async ()=>{
    const {sent, answer, close} = boot();
    sent.shift();
    const products = ids.map((id,i)=>({id,displayPrice:['3,99 €','¥120','₩3,000'][i]}));
    const prices = Store.products();
    answer({action:'products',productIds:ids},{products});
    assert.deepEqual(await prices,products);
    for (const productId of ids.slice(1)) {
        const tip = Store.purchase(productId);
        answer({action:'purchase',productId},{productId,status:'success',verified:true});
        assert.equal(await tip,'success');
        assert.equal(Store.isPro(),false);
    }
    const productId = ids[0];
    for (const status of ['pending','cancelled','success']) {
        const buy = Store.purchase(productId);
        answer({action:'purchase',productId},{productId,status,verified:false});
        assert.equal(await buy,status==='success'?'failed':status);
        assert.equal(Store.isPro(),false);
    }
    for (const status of ['empty','success']) {
        const restore = Store.restore();
        answer({action:'restore',productId},{status,productId,verified:status==='success'});
        assert.equal(await restore,status);
        assert.equal(Store.isPro(),status==='success');
    }
    close();
});

test('iOS still installs, web preview and TapTap never attach Play',()=>{
    const ios = boot('iOS');
    assert.deepEqual(ios.sent,[['OneLife.ready','']]);
    ios.close();
    const web = boot('Android',false);
    assert.equal(Store.isPreview(),true);
    assert.deepEqual(web.sent,[]);
    web.close();
    global.tap = {};
    const tap = boot();
    assert.deepEqual(tap.sent,[]);
    assert.equal(Store.isIapAvailable(),false);
    tap.close();
});

test('Release template, Java lifecycle and Billing 8.x contract',()=>{
    const cfg = require('../tools/build-android.json');
    const opts = cfg.packages.android;
    assert.equal(cfg.debug,false);
    assert.equal(opts.packageName,'com.noobclaw.onelife');
    assert.match(opts.apiLevel,/^android-\d+$/);
    assert.ok(Number(opts.apiLevel.slice('android-'.length)) >= 36, 'Play requires API 36+');
    const exporter = fs.readFileSync(path.join(__dirname,'../tools/android_export.py'),'utf8');
    assert.match(exporter,/api = params\['apiLevel'\]\.removeprefix\('android-'\)/);
    for (const key of ['PROP_COMPILE_SDK_VERSION','PROP_TARGET_SDK_VERSION'])
        assert.ok(exporter.includes(`'${key}': api,`),key);
    assert.equal(opts.appBundle,true);
    assert.deepEqual(Object.keys(opts.orientation).filter(k=>opts.orientation[k]),['portrait']);
    const base = path.join(__dirname,'../native/engine/android');
    const read = file=>fs.readFileSync(path.join(base,'app',file),'utf8');
    const gradle = read('play.gradle');
    assert.match(gradle,/^\s*implementation ['"]com\.android\.billingclient:billing:8\.\d+\.\d+['"]\s*$/m);
    assert.doesNotMatch(gradle,/ads|admob/i);
    const source = read('src/com/cocos/game/PlayStoreBridge.java');
    const activity = read('src/com/cocos/game/AppActivity.java');
    for (const key of ['new PlayStoreBridge(this)','store.resume()','store.close()']) assert.ok(activity.includes(key),key);
    for (const key of [...ids,'OneLife.ready','OneLife.request','OneLife.reply','OneLife.entitlement',
        'enableOneTimeProducts','getProductDetailsList','getFormattedPrice','getOfferToken','setOfferToken',
        'queryPurchasesAsync','acknowledgePurchase','consumeAsync','PurchaseState.PURCHASED',
        'PurchaseState.PENDING','endConnection','removeScriptEventListener','runOnGameThread'])
        assert.ok(source.includes(key),key);
    for (const [density,size] of Object.entries({mdpi:48,hdpi:72,xhdpi:96,xxhdpi:144,xxxhdpi:192})) {
        const png = fs.readFileSync(path.join(base,'res','mipmap-'+density,'ic_launcher.png'));
        assert.equal(png.subarray(0,8).toString('hex'),'89504e470d0a1a0a');
        assert.deepEqual([png.readUInt32BE(16),png.readUInt32BE(20)],[size,size]);
    }
});
