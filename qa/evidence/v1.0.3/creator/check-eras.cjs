'use strict';
// Local V1.0.3 QA adaptation of qa/check-creator-eras.cjs; added public POST blocking and UI regression assertions.
// QA only: actual ZIP release, pointer input, read-only Cocos observations.
const fs=require('fs'),path=require('path'),{chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const H=require('../../../../assets/scripts/Hant.js');const url=process.env.GAME_URL||'http://127.0.0.1:57992/game/';
const out=__dirname;fs.mkdirSync(out,{recursive:true});
(async()=>{const browser=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true}),reports=[];
for(const s of [{id:'era-mobile-1970',w:390,h:844,mobile:true,seed:3450571044,era:1970},{id:'era-desktop-1970',w:1440,h:900,mobile:false,seed:3450571044,era:1970},...['mobile','desktop'].flatMap(id=>[1990,2050].map(era=>({id:'era-'+id+'-'+era,w:id==='mobile'?390:1440,h:id==='mobile'?844:900,mobile:id==='mobile',seed:3450571044,era})))]){const context=await browser.newContext({viewport:{width:s.w,height:s.h},hasTouch:s.mobile,isMobile:s.mobile});
await context.route('https://mgbtc.com/**',route=>route.request().method()==='GET'?route.continue():route.abort('blockedbyclient'));
await context.addInitScript(seed=>{Math.random=()=>seed/4294967295;},s.seed);
const p=await context.newPage(),errors=[],network=[];p.on('pageerror',e=>errors.push(String(e)));p.on('requestfailed',r=>network.push({url:r.url(),error:r.failure()?.errorText}));
let hant=false;const tr=t=>hant?H.convert(t):t;
 async function read(){return p.evaluate(()=>{const cc=window.cc,a=cc.director.getScene().getComponentsInChildren('OneLifeApp')[0];const scope=a.overlay||a.root;return {screen:a.screen,state:a.s,guest:!!a.guest,width:a.width,height:a.height,offset:a.scroll?.getScrollOffset().y||0,maxOffset:Math.max(0,a.body.getComponent('cc.UITransform').height-a.height),overlay:!!a.overlay,labels:scope.getComponentsInChildren('cc.Label').filter(l=>cc.isValid(l.node)&&l.node.activeInHierarchy&&l.node.getComponent('cc.UITransform')).map(l=>{const b=l.node.getComponent('cc.UITransform').getBoundingBoxToWorld();return {text:l.string,x:b.x+a.width/2,y:a.height/2-b.y-b.height,w:b.width,h:b.height,font:l.fontSize,actualFont:l.actualFontSize};})};});}
 async function boot(){await p.goto(url,{waitUntil:'networkidle'});await p.waitForFunction(()=>window.cc?.director?.getScene()?.getComponentsInChildren('OneLifeApp').length,{},{timeout:45000});await p.waitForTimeout(250);}
 async function scrollTo(target){let v=await read();target=Math.max(0,Math.min(v.maxOffset,target));for(let k=0;k<10;k++){v=await read();const d=target-v.offset;if(Math.abs(d)<14)break;const dy=Math.max(-220,Math.min(220,d*s.w/v.width)),start=dy>0?s.h-150:220;await p.mouse.move(s.w/2,start);await p.mouse.down();await p.mouse.move(s.w/2,start-dy,{steps:24});await p.waitForTimeout(300);await p.mouse.up();await p.waitForTimeout(500);}}
 async function tap(text,scroll=true){text=tr(text);let v=await read(),l=v.labels.findLast(l=>l.text===text);if(!l)throw Error(s.id+': missing label '+text);if(scroll&&!v.overlay&&(l.y<210&&v.screen==='life'||l.y+l.h>v.height-170||l.y<0)){await scrollTo(v.offset+l.y+l.h/2-v.height*.57);v=await read();l=v.labels.findLast(l=>l.text===text);}
 const x=(l.x+l.w/2)*s.w/v.width,y=(l.y+l.h/2)*s.w/v.width;if(y<0||y>s.h)throw Error('Offscreen tap '+text+' at '+y);if(s.mobile)await p.touchscreen.tap(x,y);else await p.mouse.click(x,y);await p.waitForTimeout(160);}
 async function shot(name){const v=await read();await p.screenshot({path:path.join(out,s.id+'-'+name+'.png')});fs.writeFileSync(path.join(out,s.id+'-'+name+'-labels.json'),JSON.stringify(v.labels,null,2));}


await boot();await tap('同意，开始',false);await tap('出生',false);if(s.era)await tap(s.era+'年',false);await shot('chooser');await tap('世界 · 80亿人之一',false);await shot('birth');await scrollTo(600);await shot('birth-facts');
const v=await read();const D=require('../../../../assets/scripts/Data.js');const area={...D.countries.find(c=>c.id===v.state.country),...(D.eras[s.era]?.[v.state.country]||{})};
if(s.era&&v.state.year!==s.era)throw Error('Era selection did not apply');const shown=v.labels.map(l=>l.text);const le=Number(area.le).toFixed(1)+'岁';if(!shown.includes(le))throw Error('Wrong LE display '+le);if(s.era===1970&&!shown.includes('48.6岁'))throw Error('1970 rounding regression');if(errors.length)throw Error(errors.join('\n'));reports.push({id:s.id,shownLifeExpectancy:le,seed:s.seed,era:s.era,country:v.state.country,year:v.state.year,le:area.le,errors});await context.close();
}
await browser.close();fs.writeFileSync(path.join(out,'eras-results.json'),JSON.stringify(reports,null,2)+'\n');console.log(JSON.stringify(reports,null,2));
})().catch(e=>{console.error(e);process.exit(1)});
