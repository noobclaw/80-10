'use strict';
// Run with Node on macOS. JSB transport is simulated. No purchases or SDK network calls.
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), os = require('node:os');
const {execFileSync} = require('node:child_process');
const Store = require('../assets/scripts/Store.js');
const Ads = require('../assets/scripts/Ads.js');
const IOS = require('../assets/scripts/IOSBridge.js');
const root = path.resolve(__dirname, '..');
const ios = path.join(root, 'native/engine/ios');
const source = name => path.join(ios, 'OneLife', name);
const read = name => fs.readFileSync(source(name), 'utf8');
const run = (program, ...args) => execFileSync(program, args, {encoding:'utf8', cwd:root});
const ids = ['life_pro', 'tip_coffee', 'tip_meal'];

function install(t) {
    const data = new Map([['one-life.pro','1'], ['one-life.privacy','yes']]);
    const storage = {getItem:k=>data.get(k), setItem:(k,v)=>data.set(k,v)};
    const events = new Map(), sent = [];
    const bus = {
        addNativeEventListener:(key,fn)=>events.set(key,fn),
        removeNativeEventListener(key,fn) { assert.equal(events.get(key),fn); events.delete(key); },
        dispatchEventToNative(key,raw) { sent.push([key,raw && JSON.parse(raw)]); }
    };
    Store.init(storage,true);
    const session = IOS.install(bus, storage);
    assert.deepEqual(sent.shift(), ['OneLife.ready','']);
    t.after(()=>{ session.close(); assert.equal(events.size,0); Store.init(null,false); });
    const emit = (name,obj)=>events.get(name)(JSON.stringify(obj));
    function receive(channel,payload) {
        const [event,msg] = sent.shift();
        assert.equal(event,'OneLife.request');
        assert.deepEqual(msg,{id:msg.id,channel,payload});
        return result=>emit('OneLife.reply',{id:msg.id,payload:result});
    }
    return {emit,receive,session,sent,data};
}

test('Startup ignores a stale local unlock. Updates and revocations require a verified Pro event', t=>{
    const {emit,data} = install(t);
    assert.equal(Store.isPro(),false);
    const event = {productId:'life_pro',verified:true,active:true};
    for (const delta of [{productId:'tip_meal'},{verified:1},{active:'yes'}]) {
        emit('OneLife.entitlement',{...event,...delta});
        assert.equal(Store.isPro(),false);
    }
    emit('OneLife.entitlement',event);
    assert.equal(Store.isPro(),true);
    emit('OneLife.entitlement',{...event,active:false});
    assert.equal(data.get('one-life.pro'),'0');
    assert.equal(Store.isPro(),false);
});

test('Localized product list, out-of-order replies, both consumables, purchase and restore',async t=>{
    const {receive} = install(t);
    const list = Store.products(), products = [{id:'life_pro',displayPrice:'3,99 €'}];
    const prices = receive('store',{action:'products',productIds:ids});
    for (const productId of ids.slice(1)) {
        const result = Store.purchase(productId);
        receive('store',{action:'purchase',productId})({status:'success',verified:true,productId});
        assert.equal(await result,'success');
        assert.equal(Store.isPro(),false);
    }
    prices({products});
    assert.deepEqual(await list,products);
    for (const status of ['pending','cancelled','failed','empty','success']) {
        const productId = 'life_pro', action = status==='empty' || status==='success'?'restore':'purchase';
        const result = action==='purchase'?Store.purchase(productId):Store.restore();
        receive('store',{action,productId})({status,productId,verified:status==='success'});
        assert.equal(await result,status);
        assert.equal(Store.isPro(),status==='success');
    }
    Store.setPro(false);
    const purchase = Store.purchase('life_pro');
    receive('store',{action:'purchase',productId:'life_pro'})({status:'success',productId:'life_pro',verified:true});
    assert.equal(await purchase,'success');
});

test('No SDK, opt-out, earned reward, stale callback and listener cleanup',async t=>{
    const {emit,receive,session,data,sent} = install(t);
    emit('OneLife.ads',{available:false});
    assert.equal(Ads.ready(),false);
    emit('OneLife.ads',{available:true,privacyRequired:true});
    assert.ok(session.privacyRequired);
    session.privacy();
    assert.deepEqual(sent.shift(),['OneLife.privacy','']);
    const first = Ads.show();
    const stale = receive('ads',{action:'showRewarded'});
    stale({rewarded:1});
    assert.equal(await first,false);
    const second = Ads.show();
    stale({rewarded:true});
    receive('ads',{action:'showRewarded'})({rewarded:false});
    assert.equal(await second,false);
    const third = Ads.show();
    receive('ads',{action:'showRewarded'})({rewarded:true});
    assert.equal(await third,true);
    data.set('one-life.privacy','no');
    session.syncAds();
    assert.equal(Ads.ready(),false);
});

test('Native selectors, protocol keys and no-AdMob Swift compile against the macOS SDK',()=>{
    const sw = read('OneLifeStoreBridge.swift'), ad = read('OneLifeAdsBridge.swift');
    const glue = read('OneLifeBridge.mm');
    for (const key of [...ids,'action','productIds','products','id','displayPrice','purchase','restore',
        'productId','status','verified','success','pending','cancelled','empty','failed','active'])
        assert.ok(sw.includes('"'+key+'"'),key);
    for (const key of ['action','showRewarded','rewarded','available','privacyRequired'])
        assert.ok((ad+glue).includes('"'+key+'"'),key);
    const js = fs.readFileSync(require.resolve('../assets/scripts/IOSBridge.js'),'utf8');
    const events = text=>[...new Set(text.match(/OneLife\.\w+/g))].sort();
    assert.deepEqual(events(glue),events(js));
    const editor = process.env.COCOS_CREATOR || path.join(os.homedir(),'.cache/cocos-creator-3.8.8/editor/CocosCreator.app');
    const headers = path.join(editor,'Contents/Resources/resources/3d/engine/native/cocos');
    const dir = fs.mkdtempSync(path.join(os.tmpdir(),'onelife-header-'));
    try {
        run('swiftc','-swift-version','5','-module-name','OneLife','-emit-module','-emit-module-path',
            path.join(dir,'OneLife.swiftmodule'),'-emit-objc-header-path',path.join(dir,'OneLife-Swift.h'),
            source('OneLifeStoreBridge.swift'),source('OneLifeAdsBridge.swift'));
        run('clang++','-std=c++17','-fno-objc-arc','-fblocks','-fsyntax-only','-Werror',
            '-I'+dir,'-I'+headers,source('OneLifeBridge.mm'));
    } finally { fs.rmSync(dir,{recursive:true,force:true}); }
});

test('Privacy plist, RGB icon, data tag and iOS export configuration',()=>{
    const manifest = path.join(ios,'PrivacyInfo.xcprivacy');
    run('plutil','-lint',manifest);
    const plist = JSON.parse(run('plutil','-convert','json','-o','-',manifest));
    assert.equal(plist.NSPrivacyTracking,false);
    assert.ok(plist.NSPrivacyAccessedAPITypes.some(row=>
        row.NSPrivacyAccessedAPIType==='NSPrivacyAccessedAPICategoryUserDefaults' &&
        row.NSPrivacyAccessedAPITypeReasons.includes('CA92.1')));
    const icon = path.join(ios,'AppIcon.appiconset');
    const [entry] = require(path.join(icon,'Contents.json')).images;
    assert.equal(entry.filename,'AppIcon-1024.png');
    const png = fs.readFileSync(path.join(icon,entry.filename));
    assert.equal(png.subarray(0,8).toString('hex'),'89504e470d0a1a0a');
    assert.deepEqual([png.readUInt32BE(16),png.readUInt32BE(20),png[24],png[25]],[1024,1024,8,2]);
    assert.match(run('sips','-g','hasAlpha',path.join(icon,entry.filename)),/hasAlpha: no/);
    assert.equal(require('../assets/scripts/Engine.js').dataTag(),'0.3.6.jm84t9');
    const cfg = require('../tools/build-ios.json').packages.ios;
    assert.equal(cfg.packageName,'com.noobclaw.onelife');
    assert.deepEqual(Object.keys(cfg.orientation).filter(k=>cfg.orientation[k]),['portrait']);
});
