'use strict';
// Run after tools/editor.py web. Serve build/web-mobile on loopback port 58268.
// A new, offline Chrome context for each locale. Only the birth record is seeded.
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const {chromium} = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const E = require('../assets/scripts/Engine.js'), I = require('../assets/scripts/I18n.js');
const out = path.resolve(process.argv[2] || path.join(__dirname,'evidence/v1.2.0-i18n/creator'));
fs.mkdirSync(out,{recursive:true});
const errors = [], results = [];
const codes = I.languages().map(x=>x.code);
const url = 'http://127.0.0.1:58268/';
const person = E.newPerson({mode:'world',seed:8955065,theme:1});
async function run(browser,lang,desktop) {
    const viewport = desktop?{width:1440,height:900}:{width:390,height:844};
    const page=await browser.newPage({viewport,locale:'zh-CN',acceptDownloads:true});
    const name=lang+(desktop?'-desktop':'');
    page.on('pageerror',e=>errors.push(name+' '+e.message));
    page.on('console',m=>{if (m.type()==='error') errors.push(name+' '+m.text());});
    await page.route('**/*',r=>{
        if(r.request().url()===url+'favicon.ico') return r.fulfill({status:204});
        if(!r.request().url().startsWith(url)) { errors.push(r.request().url());return r.abort(); }
        return r.continue();
    });
    await page.addInitScript(([key,s])=>{
        localStorage.setItem('one-life.privacy','no');
        if (!localStorage.getItem(key)) localStorage.setItem(key,JSON.stringify(s));
        window.gameApp=()=>window.cc?.director?.getScene()?.children[0]?.components.find(c=>c.root?.name==='LifeCanvas');
    },[E.liveKey,person]);
    const wait=ms=>page.waitForTimeout(ms);
    const ready=async()=>{await page.waitForFunction(()=>window.gameApp()?.worldPoints?.length);await wait(250);};
    const state=()=>page.evaluate(()=>{const a=window.gameApp();return [a.screen,a.s?.age,a.s?.pending?.id,!!a.overlay];});
    const click=async(x,y,ms=165)=>{const scale=viewport.width/(desktop?1440:720);await page.mouse.click(x*scale,y*scale);await wait(ms);};
    const shot=async(label,save=true)=>{
        await wait(145);
        const strings=await page.evaluate(()=>window.gameApp().root.getComponentsInChildren(cc.Label).map(l=>l.string));
        const forbid=lang==='ja'?/[这们说过还没见岁业习经给让问门开关东车书买钱边语亲爱华简选择终录难历顾]/:/\p{Script=Han}/u;
        const bad=strings.filter(v=>/NaN|undefined|�/.test(v)||(!lang.startsWith('zh') && label!=='languages' && forbid.test(v)));
        if(bad.length) errors.push([name,label,bad]);
        if(save) await page.screenshot({path:path.join(out,name+'-'+label+'.png')});
        return strings;
    };
    try {
        await page.goto(url);
        await ready();
        await click(desktop?1275:567,desktop?37:52);
        assert.ok((await state())[3], 'Language menu');
        await click(desktop?720:360,(desktop?900:1558)/2-425+142+89*codes.indexOf(lang));
        assert.equal(await page.evaluate(()=>localStorage.getItem('one-life.lang')),lang);
        assert.equal(await page.evaluate(()=>document.documentElement.lang),lang);
        if(lang==='en'&&!desktop) {
            await click(560,50);
            const list=await shot('languages');
            for(const l of I.languages()) assert.ok(list.some(v=>v.includes(l.name)));
            await click(360,1558/2-425+780);
        }
        await page.reload();
        await ready();
        assert.equal(await page.evaluate(()=>document.documentElement.lang),lang);
        await shot('home');
        await click(desktop?1100:350,desktop?485:1480);
        await shot('where',!desktop && lang==='en');
        await click(desktop?720:360, (desktop?900:1558)/2-350+154);
        await shot('landing',!desktop && lang==='en');
        await page.waitForFunction(()=>window.gameApp().screen==='birth');
        await shot('birth',!desktop && lang==='en');
        // Scroll via Creator to the bottom edge, then click the live button.
        await page.evaluate(()=>window.gameApp().scroll.scrollToBottom(0));
        await wait(150);
        const y=await page.evaluate(()=>1827-window.gameApp().scroll.getScrollOffset().y);
        await click(desktop?800:450,y);
        assert.equal((await state())[0],'life');
        const next=()=>click(desktop?170:550,desktop?240:148);
        for(let i=0;i<70;i++){
            const [screen,age,pending]=await state();
            if(screen==='result') break;
            if(!pending){await next();continue;}
            const y=await page.evaluate(()=>{
                const a=window.gameApp(),d=a.s.pending;
                const height=320+d.choices.length*95+(/^reflect/.test(d.id)?95:0);
                return (a.height-height)/2+266;
            });
            await wait(490);
            await shot('choice',age===6 && ['de','en','fr'].includes(lang));
            await click(desktop?720:360,y);
            if(age===21) {
                await shot('life');
                if(!desktop) {
                    await click(350,837);
                    assert.equal((await state())[3],true);
                    await shot('family',lang==='en');
                    await click(350,1558/2+186);
                    await click(655,145);
                    await shot('menu',false);
                    await click(350,1558/2-370+155);
                    await shot('identity',lang==='en');
                    await click(350,1558/2+246);
                    await click(655,145);
                    await click(350,1558/2-370+455);
                    const help=await shot('support',lang==='zh-Hant'||lang==='zh-Hans');
                    assert.ok(help.some(v=>v.includes(lang==='zh-Hans'?'12356':'findahelpline.com')));
                    await click(350,1558/2+256);
                    assert.equal((await state())[3],false);
                }
                if(!desktop && lang==='en'){
                    await click(655,145);
                    await click(350,1558/2-370+555);
                    await page.locator('textarea').fill('A family of my own.');
                    await page.screenshot({path:path.join(out,'en-thought.png')});
                    await page.locator('button[type=submit]').click();
                    await wait(200);
                }
                if(desktop) break;
            }
        }
        const [screen,age]=await state();
        if(!desktop){
            assert.equal(screen,'result');
            assert.equal(age,76);
            await shot('result');
            const download=page.waitForEvent('download',{timeout:5000});
            await click(350,1140);
            await (await download).saveAs(path.join(out,name+'-export.png'));
        } else assert.equal(age,21);
        results.push([name,screen,age]);
    } finally { await page.close(); }
}
(async()=>{
    const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
    try {
        const tasks=process.argv.slice(3);
        for (const key of tasks.length?tasks:[...codes,'en-desktop','de-desktop','fr-desktop']) {
            console.log('Chrome',key);
            await run(browser,key.replace('-desktop',''),key.endsWith('-desktop'));
        }
        console.log(JSON.stringify({version:browser.version(),results,errors},null,2));
        assert.equal(errors.length,0);
    } finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exitCode=1;});
