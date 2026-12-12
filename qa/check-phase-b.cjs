'use strict';
// Offline tests exercise real component handlers with the project's in-memory Cocos stub.
const {test,afterEach}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),Module=require('node:module');
const editor=process.env.COCOS_CREATOR||path.join(os.homedir(),'.cache/cocos-creator-3.8.8/editor/CocosCreator.app');
const ts=require(path.join(editor,'Contents/Resources/resources/3d/engine/node_modules/typescript'));
const cc=require('../tools/ui-preview/cc-stub.cjs');
const Store=require('../assets/scripts/Store.js'), Ads=require('../assets/scripts/Ads.js');
const Net=require('../assets/scripts/Net.js').default, E=require('../assets/scripts/Engine.js');
const storage=cc.sys.localStorage, tick=()=>new Promise(resolve=>setImmediate(resolve));
const filename=require.resolve('../assets/scripts/LifeApp.ts');
const mod=new Module(filename);
mod.filename=filename;
mod.require=id=>id==='cc'?cc:id==='cc/env'?{DEBUG:false}:Module.createRequire(filename)(id);
mod._compile(ts.transpileModule(fs.readFileSync(filename,'utf8'),{
    compilerOptions:{target:ts.ScriptTarget.ES2020,module:ts.ModuleKind.CommonJS,experimentalDecorators:true,esModuleInterop:true}
}).outputText,filename);
const {OneLifeApp}=mod.exports;
function boot(){
    storage.setItem('one-life.privacy','no');
    storage.setItem('one-life.lang','zh-Hans');
    const app=new OneLifeApp();
    app.start();
    return app;
}
function labels(n){
    const l=n.getComponent(cc.Label);
    return [...(l?[l]:[]),...n.children.flatMap(labels)];
}
function button(app,text){
    const l=labels(app.overlay||app.root).find(l=>l.string.includes(text)&&l.node.parent.handlers['touch-end']);
    assert.ok(l,'button '+text);
    return l;
}
function tapButton(app,text){ button(app,text).node.parent.handlers['touch-end'][0](); }
function has(app,text){return labels(app.overlay||app.root).some(l=>l.string.includes(text));}
afterEach(()=>{
    delete global.tap;delete global.wx;delete global.__nativeAds;delete global.__nativeStore;
    cc.__store.clear();Store.init(storage,false);Ads.setTest(false);
});

test('Web preview, tips, subscription cleanup, reload and restore',async()=>{
    Store.init(storage,false);
    const events=[],off=Store.onChange(on=>events.push(on));
    assert.deepEqual((await Store.products()).map(p=>p.id),['life_pro','tip_coffee','tip_meal']);
    assert.equal(await Store.restore(),'empty');
    assert.equal(await Store.purchase('unknown'),'failed');
    for(const id of ['tip_coffee','tip_meal'])assert.equal(await Store.purchase(id),'simulated');
    assert.equal(Store.isPro(),false);
    assert.equal(await Store.purchase('life_pro'),'simulated');
    assert.equal(storage.getItem('one-life.pro'),'1');
    Store.init(storage,false);assert.ok(Store.isPro());
    Store.setPro(false);assert.equal(await Store.restore(),'simulated');
    assert.ok(Store.isPro());off();Store.setPro(false);
    assert.deepEqual(events,[true,false,true]);
});
test('Native fails closed and only accepts verified matching transactions',async()=>{
    Store.init(storage,true);
    assert.equal(await Store.purchase('life_pro'),'failed');
    let reply;
    global.__nativeStore={request:async raw=>{
        const msg=JSON.parse(raw);
        if(msg.action==='products')return {products:[{id:'life_pro',displayPrice:'€4,99'}]};
        assert.equal(msg.productId,'life_pro');
        return JSON.stringify(reply);
    }};
    assert.equal((await Store.products())[0].displayPrice,'€4,99');
    for(reply of [{status:'cancelled'},{status:'pending'},{status:'success',productId:'life_pro'},
        {status:'success',verified:true,productId:'tip_meal'}]){
        await Store.purchase('life_pro');assert.equal(Store.isPro(),false);
    }
    reply={status:'success',verified:true,productId:'life_pro'};
    const first=Store.purchase('life_pro');
    assert.equal(await Store.purchase('life_pro'),'failed');
    assert.equal(await first,'success');assert.ok(Store.isPro());
    Store.setPro(false);assert.equal(await Store.restore(),'success');assert.ok(Store.isPro());
});
test('TapTap hides IAP even with a cached entitlement, leaves eras open and rewards gated',async()=>{
    global.tap={createRewardedVideoAd(){throw Error('unavailable');}};
    storage.setItem('one-life.pro','1');
    const a=boot();
    assert.ok(!Store.isIapAvailable()&&!Store.isPro()&&!has(a,'Pro'));
    assert.deepEqual(await Store.products(),[]);
    assert.equal(await Store.purchase('life_pro'),'failed');
    assert.equal(await Ads.show(),false);
    a.beginBirth();tapButton(a,'1970');assert.equal(a.options.era,1970);
    a.undo={used:3};assert.equal(a.canUndo(),false);
    tapButton(a,'再想想');tapButton(a,'午夜蓝');assert.ok(a.dark);
});
test('Native ad completion is strict. Pro bypasses ads, quotas and undo limit',async()=>{
    let calls=0;
    global.__nativeAds={request:async raw=>{
        assert.equal(JSON.parse(raw).action,'showRewarded');
        calls++;return JSON.stringify({rewarded:calls===1?1:true});
    }};
    const a=boot();assert.ok(Ads.ready());
    assert.equal(await Ads.show(),false);assert.ok(await Ads.show());
    storage.setItem('one-life.views',JSON.stringify({day:a.today(),left:0}));
    a.undo={used:3};assert.ok(!a.canUndo()&&a.viewNeedsAd());
    Store.setPro(true);assert.ok(a.canUndo()&&!a.viewNeedsAd());
    assert.ok(await Ads.show());
    a.s=E.newPerson({seed:77});a.show('birth');
    assert.ok(!has(a,'▶'));const first=a.s;
    tapButton(a,'换一种出生');await tick();assert.notEqual(a.s,first);
    assert.equal(calls,2);
    delete global.__nativeAds;assert.ok(Ads.ready()&&await Ads.show());
});
test('Era and theme locks, preview purchase, persisted midnight, actual button contrast',async()=>{
    storage.setItem('one-life.theme','midnight');
    const a=boot();assert.equal(a.dark,false);
    tapButton(a,'午夜蓝');assert.ok(has(a,'恢复购买'));tapButton(a,'返回');
    a.beginBirth();tapButton(a,'现在');assert.equal(a.options.era,null);
    for(const era of [1970,1990,2050]){
        tapButton(a,String(era));assert.ok(has(a,'一次性买断'));assert.equal(a.options.era,null);
        tapButton(a,'返回');
    }
    tapButton(a,'1990');tapButton(a,'一次性买断');await tick();
    assert.ok(has(a,'模拟成功'));tapButton(a,'返回');
    for(const era of [1970,1990,2050]){tapButton(a,String(era));assert.equal(a.options.era,era);}
    tapButton(a,'再想想');tapButton(a,'午夜蓝');
    assert.ok(a.dark&&boot().dark);
    const l=button(a,'出生'),fill=l.node.parent.getComponent(cc.Graphics).fillColor;
    const rgb=c=>[c.r,c.g,c.b];
    assert.deepEqual(rgb(l.color),[23,36,60]);assert.deepEqual(rgb(fill),[241,197,123]);
    function lum(c){return rgb(c).map(v=>v/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4)
        .reduce((n,v,i)=>n+v*[.2126,.7152,.0722][i],0);}
    const ratio=(lum(fill)+.05)/(lum(l.color)+.05);
    assert.equal(ratio.toFixed(2),'9.61');console.log('Midnight contrast',ratio.toFixed(2));
    tapButton(a,'宣纸白');assert.ok(!a.dark&&!boot().dark);
});
test('Guest only, cancel, confirm, relaunch, cards, list and random ID filtering',async t=>{
    const s=E.newPerson({seed:400,auto:true});s.mode='life';
    for(let i=0;i<400&&s.mode==='life';i++){E.nextDecision(s);if(s.pending)E.choose(s,0);}
    const d={...E.summary(s),id:'guest01',code:E.lifeCode(s)};
    t.mock.method(Net,'list',async()=>({list:[d,{...d,id:'guest02',name:'OtherGuest'}]}));
    t.mock.method(Net,'get',async()=>d);
    const a=boot();await tick();assert.ok(has(a,d.name));
    a.others();await tick();tapButton(a,d.name);await tick();
    assert.equal(a.guest.sharedId,d.id);
    tapButton(a,'举报并屏蔽');tapButton(a,'取消');assert.equal(storage.getItem('one-life.blocked'),null);
    tapButton(a,'举报并屏蔽');tapButton(a,'举报并屏蔽');
    assert.deepEqual(JSON.parse(storage.getItem('one-life.blocked')),[d.id]);
    assert.equal(a.screen,'home');assert.equal(a.guest,null);
    const b=boot();await tick();assert.ok(!has(b,d.name)&&has(b,'OtherGuest'));
    b.others();await tick();assert.ok(!has(b,d.name)&&has(b,'OtherGuest'));
    b.viewLife(async()=>d);await tick();assert.equal(b.guest,null);
    b.guest={...s,mine:true};b.show('result');assert.ok(!has(b,'举报并屏蔽'));
});
assert.equal(E.dataTag(),'0.3.6.jm84t9');

test('Pro can actually undo four times, then replay the same birth without an ad',async t=>{
    let now=Date.now();
    t.mock.method(Date,'now',()=>now);
    const a=boot();
    Store.setPro(true);
    a.s=E.newPerson({seed:8955065,mode:'world',theme:1});
    const seed=a.s.seed0;
    a.s.mode='life';
    a.show('life');
    for(let step=1;step<=4;step++){
        for(let i=0;i<50&&!has(a,'悔一步');i++){
            if(a.s.pending){
                now+=600;
                tapButton(a,a.s.pending.choices[0].label);
            }else tapButton(a,'下个抉择');
        }
        const previous=JSON.parse(a.undo.shot);
        tapButton(a,'悔一步');await tick();
        assert.equal(a.undo.used,step);
        assert.equal(a.s.pending.id,previous.pending.id);
        assert.equal(a.s.age,previous.age);
    }
    for(let i=0;i<400&&a.s.mode==='life';i++){
        E.nextDecision(a.s);
        if(a.s.pending)E.choose(a.s,0);
    }
    a.show('result');
    assert.ok(!has(a,'▶'));
    tapButton(a,'同样的出生再活一次');await tick();
    assert.equal(a.s.seed0,seed);assert.equal(a.screen,'birth');
});

test('World map finishing first does not cancel a shared link, and blocked links skip lookup',async t=>{
    const Platform=require('../assets/scripts/Platform.js').default;
    const s=E.newPerson({seed:400,auto:true});s.mode='life';
    while(s.mode==='life'){E.nextDecision(s);if(s.pending)E.choose(s,0);}
    t.mock.method(Platform,'launchLife',()=> 'guest01');
    const get=t.mock.method(Net,'get',async id=>({id,code:E.lifeCode(s)}));
    const a=boot();await tick();
    assert.equal(a.guest?.sharedId,'guest01');
    storage.setItem('one-life.blocked','["guest01"]');
    const b=boot();await tick();
    assert.equal(b.guest,null);
    assert.equal(get.mock.callCount(),1);
});
