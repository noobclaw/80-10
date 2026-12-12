'use strict';
// Serve the validated build/web-mobile on 127.0.0.1:58269. All gallery responses are local fixtures.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const E=require('../assets/scripts/Engine.js'),I=require('../assets/scripts/I18n.js');
const url='http://127.0.0.1:58269/',out=path.join(__dirname,'evidence/v1.2.0-phase-b/creator');
fs.mkdirSync(out,{recursive:true});
const errors=[],birth=E.newPerson({mode:'world',seed:8955065,theme:1});
const other=E.newPerson({mode:'world',seed:400,theme:1});other.mode='life';
while(other.mode==='life'){E.nextDecision(other);if(other.pending)E.choose(other,0);}
const guest={...E.summary(other),id:'guest01',flowers:2,code:E.lifeCode(other)};
async function run(browser,lang){
    console.log('Chrome',lang);
    I.setLang(lang);
    const page=await browser.newPage({viewport:{width:390,height:844},locale:'zh-CN',acceptDownloads:true});
    page.on('pageerror',e=>errors.push(e.message));
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
    await page.route('**/*',r=>{
        const u=r.request().url();
        if(u===url+'favicon.ico')return r.fulfill({status:204});
        if(u.startsWith(url))return r.continue();
        if(u.startsWith('https://mgbtc.com/life-api/')){
            const api=new URL(u).pathname;
            const json=api.endsWith('/lives')?{list:[guest]}:api.endsWith('/guest01')?guest:null;
            return r.fulfill({headers:{'access-control-allow-origin':'*'},body:JSON.stringify(json),contentType:'application/json'});
        }
        errors.push(u);return r.abort();
    });
    await page.addInitScript(([lang,key,s])=>{
        if(!localStorage.getItem('one-life.privacy'))localStorage.setItem('one-life.privacy','no');
        localStorage.setItem('one-life.lang',lang);
        if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify(s));
        window.app=()=>window.cc?.director?.getScene()?.children[0]?.components.find(c=>c.root?.name==='LifeCanvas');
    },[lang,E.liveKey,birth]);
    const wait=ms=>page.waitForTimeout(ms);
    const ready=async()=>{await page.waitForFunction(()=>window.app()?.worldPoints?.length);await wait(220);};
    const click=async(x,y)=>{await page.mouse.click(x*390/720,y*390/720);await wait(175);};
    const labels=()=>page.evaluate(()=>{const a=app();return (a.overlay||a.root).getComponentsInChildren(cc.Label).map(l=>l.string);});
    const shot=async(name)=>{
        await wait(110);
        const strings=await labels();
        const re=lang==='ja'?/[这们说过还没见岁业习经给让问门开关东车书买钱边语亲爱华简选择终录难历顾]/:/\p{Script=Han}/u;
        const bad=strings.filter(s=>/NaN|undefined|�/.test(s)||(!lang.startsWith('zh')&&re.test(s)));
        assert.deepEqual(bad,[],lang+' '+name+' '+bad.join(','));
        if(name)await page.screenshot({path:path.join(out,name+'.png')});
        return strings;
    };
    const bottom=async()=>{await page.evaluate(()=>app().scroll.scrollToBottom(0));await wait(250);};
    try{
        await page.goto(url);await ready();
        await click(360,1480);
        assert.ok((await shot(lang==='zh-Hans'?'eras-locked':null)).includes(I.t('现在')));
        await click(255,940);
        assert.ok((await shot(['zh-Hans','en'].includes(lang)?lang+'-pro':null)).includes(I.t('恢复购买')));
        await click(360,935);
        assert.ok((await shot(null)).includes(I.t('没有可恢复的购买。')));
        await click(360,1040);
        assert.ok((await shot(lang==='en'?'en-tips':null)).includes(I.t('请开发者吃顿饭')));
        await click(360,695);
        assert.ok((await shot(null)).includes(I.t('模拟成功，未扣款。')));
        assert.equal(await page.evaluate(()=>localStorage.getItem('one-life.pro')),null);
        await click(360,1005);
        await click(360,841);
        assert.ok((await shot(null)).includes(I.t('已解锁 Pro。')));
        await click(360,1150);await click(360,1055);
        await click(560,130);
        await page.reload();await ready();
        assert.equal(await page.evaluate(()=>app().dark),true);
        await shot(lang==='zh-Hans'?'midnight-home':null);
        if(lang==='zh-Hans'){
            await click(360,1480);await click(360,580);
            await page.waitForFunction(()=>app().screen==='birth');
            await bottom();
            const y=await page.evaluate(()=>1827-app().scroll.getScrollOffset().y);
            assert.ok((await labels()).includes('换一种出生'));
            await click(450,y);
            let captured=false;
            for(let i=0;i<80;i++){
                const [screen,age,choice]=await page.evaluate(()=>{
                    const a=app(),box=a.overlay?.children[1];
                    return [a.screen,a.s.age,box?266-box.position.y:0];
                });
                if(screen==='result')break;
                if(!choice){await click(550,148);continue;}
                await wait(480);await click(360,choice);
                if(age===21&&!captured){await shot('midnight-life');captured=true;}
            }
            assert.ok(captured);
            assert.deepEqual(await page.evaluate(()=>[app().screen,app().s.age]),['result',76]);
            await shot('midnight-result');
            const file=page.waitForEvent('download',{timeout:5000});
            await click(360,1140);await (await file).saveAs(path.join(out,'midnight-export.png'));
            await click(600,44);
        }
        // Enable the local fixture after the offline playthrough.
        await page.evaluate(()=>localStorage.setItem('one-life.privacy','yes'));
        await page.goto(url+'?life='+guest.id);await ready();
        await page.waitForFunction(()=>app().guest?.sharedId==='guest01');
        await bottom();
        const report=I.t('举报并屏蔽');
        assert.ok((await shot(lang==='zh-Hans'?'guest-report':null)).includes(report));
        await click(360,1368);
        assert.ok((await shot(lang==='zh-Hans'?'guest-confirm':null)).includes(I.t('取消')));
        await click(480,930);
        assert.deepEqual(await page.evaluate(()=>[app().screen,localStorage.getItem('one-life.blocked')]),['home','["guest01"]']);
        await page.reload();await ready();
        assert.equal(await page.evaluate(()=>app().guest),null);
        await click(335,125);await wait(150);
        assert.ok(!(await labels()).some(x=>x.includes(I.localizeText(guest.name))));
    }catch(e){console.error(await labels().catch(()=>[]),errors);throw e;}
    finally{await page.close();}
}
// The price is intentionally synthetic to test long labels with a currency suffix.
async function hostCheck(browser,type,lang='en'){
    const mobile=type==='narrow';
    const page=await browser.newPage({viewport:mobile?{width:320,height:568}:{width:1440,height:900}});
    page.on('pageerror',e=>errors.push(e.message));
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
    await page.route('**/favicon.ico',r=>r.fulfill({status:204}));
    await page.addInitScript(([type,lang])=>{
        localStorage.setItem('one-life.privacy','no');
        localStorage.setItem('one-life.lang',lang);
        window.calls=[];
        window.__nativeStore={request:async raw=>{
            const {action,productId,productIds}=JSON.parse(raw);
            calls.push(action);
            if(action==='products')return JSON.stringify({products:productIds.map(id=>({id,displayPrice:'12,99 €'}))});
            return JSON.stringify({status:'success',productId,verified:true});
        }};
        if(type==='tap'){window.tap={};localStorage.setItem('one-life.pro','1');}
        window.app=()=>window.cc?.director?.getScene()?.children[0]?.components.find(c=>c.root?.name==='LifeCanvas');
    },[type,lang]);
    await page.goto(url);
    await page.waitForFunction(()=>window.app()?.worldPoints?.length);
    await page.waitForTimeout(250);
    const text=()=>page.evaluate(()=>{const a=app();return (a.overlay||a.root).getComponentsInChildren(cc.Label).map(l=>l.string).join(' ');});
    const click=async(x,y)=>{
        const k=mobile?320/720:1;
        await page.mouse.click(x*k,y*k);await page.waitForTimeout(350);
    };
    if(type==='tap'){
        assert.ok(!(await text()).includes('Pro'));
        await click(1100,490);await click(620,610);
        assert.equal(await page.evaluate(()=>app().options.era),1970);
        assert.deepEqual(await page.evaluate(()=>calls),[]);
    }else if(mobile){
        await click(565,130);
        for(const screen of ['pro','tips']){
            if(screen==='tips')await click(360,900);
            assert.ok((await text()).includes('12,99 €'));
            await page.screenshot({path:path.join(out,lang+'-mock-'+screen+'.png')});
        }
    }else{
        await click(916,39);
        assert.ok((await text()).includes('12,99 €'));
        await click(720,602);
        assert.equal(await page.evaluate(()=>localStorage.getItem('one-life.pro')),'1');
        assert.ok((await text()).includes('Purchases restored'));
        assert.deepEqual(await page.evaluate(()=>calls),['products','restore']);
    }
    await page.close();
    console.log('Chrome',type,lang);
}
(async()=>{
    const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
    try{
        const tasks=process.argv.slice(2);
        for(const lang of tasks.length?tasks:I.languages().map(l=>l.code))if(lang!=='hosts')await run(browser,lang);
        if(!tasks.length||tasks.includes('hosts')){
            await hostCheck(browser,'tap');
            await hostCheck(browser,'native');
            for(const lang of ['de','fr'])await hostCheck(browser,'narrow',lang);
        }
        console.log({version:browser.version(),errors});
        assert.deepEqual(errors,[]);
    }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
