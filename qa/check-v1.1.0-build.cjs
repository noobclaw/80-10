'use strict';
// Local V1.0.3 QA adaptation of qa/check-creator-release.cjs; added public POST blocking and UI regression assertions.
// QA only: actual ZIP release, pointer input, read-only Cocos observations.
const fs=require('fs'),path=require('path'),{chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const H=require('../assets/scripts/Hant.js');const url=process.env.GAME_URL||'http://127.0.0.1:58010/game/';
const out=path.join(__dirname,'evidence/v1.1.0/creator');fs.mkdirSync(out,{recursive:true});
(async()=>{const browser=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true}),reports=[];
for(const s of [{id:'mobile',w:390,h:844,mobile:true,mode:'china',seed:3450571044},{id:'desktop',w:1440,h:900,mobile:false,mode:'world',seed:2858864944}]){
const context=await browser.newContext({viewport:{width:s.w,height:s.h},hasTouch:s.mobile,isMobile:s.mobile});
await context.route('https://**/*',route=>route.abort('blockedbyclient')); // keep all acceptance traffic local
await context.addInitScript(seed=>{Math.random=()=>seed/4294967295;},s.seed);
const p=await context.newPage(),errors=[],network=[],warnings=[];p.on('pageerror',e=>errors.push(String(e)));p.on('console',m=>{if(m.type()==='warning'||m.type()==='error')warnings.push({type:m.type(),text:m.text()});});p.on('requestfailed',r=>network.push({url:r.url(),error:r.failure()?.errorText}));
let hant=false;const tr=t=>hant?H.convert(t):t;
 async function read(){return p.evaluate(()=>{const cc=window.cc,a=cc.director.getScene().getComponentsInChildren('OneLifeApp')[0];const scope=a.overlay||a.root;return {screen:a.screen,state:a.s,guest:!!a.guest,width:a.width,height:a.height,offset:a.scroll?.getScrollOffset().y||0,maxOffset:Math.max(0,a.body.getComponent('cc.UITransform').height-a.height),overlay:!!a.overlay,labels:scope.getComponentsInChildren('cc.Label').filter(l=>cc.isValid(l.node)&&l.node.activeInHierarchy&&l.node.getComponent('cc.UITransform')).map(l=>{const b=l.node.getComponent('cc.UITransform').getBoundingBoxToWorld();return {text:l.string,x:b.x+a.width/2,y:a.height/2-b.y-b.height,w:b.width,h:b.height,font:l.fontSize,actualFont:l.actualFontSize};})};});}
 async function boot(){await p.goto(url,{waitUntil:'networkidle'});await p.waitForFunction(()=>window.cc?.director?.getScene()?.getComponentsInChildren('OneLifeApp').length,{},{timeout:45000});await p.waitForTimeout(250);}
 async function scrollTo(target){let v=await read();target=Math.max(0,Math.min(v.maxOffset,target));for(let k=0;k<10;k++){v=await read();const d=target-v.offset;if(Math.abs(d)<14)break;const dy=Math.max(-220,Math.min(220,d*s.w/v.width)),start=dy>0?s.h-150:220;await p.mouse.move(s.w/2,start);await p.mouse.down();await p.mouse.move(s.w/2,start-dy,{steps:24});await p.waitForTimeout(300);await p.mouse.up();await p.waitForTimeout(500);}}
 async function tap(text,scroll=true){text=tr(text);let v=await read(),l=v.labels.findLast(l=>l.text===text);if(!l)throw Error(s.id+': missing label '+text);if(scroll&&!v.overlay&&(l.y<210&&v.screen==='life'||l.y+l.h>v.height-170||l.y<0)){await scrollTo(v.offset+l.y+l.h/2-v.height*.57);v=await read();l=v.labels.findLast(l=>l.text===text);}
 const x=(l.x+l.w/2)*s.w/v.width,y=(l.y+l.h/2)*s.w/v.width;if(y<0||y>s.h)throw Error('Offscreen tap '+text+' at '+y);if(s.mobile)await p.touchscreen.tap(x,y);else await p.mouse.click(x,y);await p.waitForTimeout(160);}
 async function shot(name){const v=await read();await p.screenshot({path:path.join(out,s.id+'-'+name+'.png')});fs.writeFileSync(path.join(out,s.id+'-'+name+'-labels.json'),JSON.stringify(v.labels,null,2));}

await boot();await tap('不联网，直接玩',false);await shot('01-home');
await tap('出生',false);await tap(s.mode==='china'?'中国 · 14亿人之一':'世界 · 80亿人之一',false);await shot('02-landing');await p.waitForTimeout(1600);
let v=await read();if(v.screen!=='birth'||v.overlay)throw Error('Landing did not finish');const birthId=v.state.id;await shot('03-birth');await tap('‹ 首页',false);if((await read()).screen!=='home')throw Error('Birth home failed');
await p.reload({waitUntil:'networkidle'});await p.waitForFunction(()=>window.cc?.director?.getScene()?.getComponentsInChildren('OneLifeApp').length,{},{timeout:45000});await p.waitForTimeout(300);await tap('出生',false);await tap(s.mode==='china'?'中国 · 14亿人之一':'世界 · 80亿人之一',false);await tap('跳过',false);if((await read()).state.id!==birthId)throw Error('Birth progress lost');await p.waitForTimeout(1700);if((await read()).screen!=='birth')throw Error('Skipped animation reopened');
await tap('开始这一生');await shot('04-life');await tap('‹ 首页',false);const home=await read();if(home.screen!=='home'||!home.state.paused)throw Error('Life home did not pause');
await p.reload({waitUntil:'networkidle'});await p.waitForFunction(()=>window.cc?.director?.getScene()?.getComponentsInChildren('OneLifeApp').length,{},{timeout:45000});await p.waitForTimeout(300);await tap(s.mobile?'继续':'继续这一生',false);v=await read();if(v.state.id!==birthId||!v.state.paused||v.state.age!==home.state.age)throw Error('Life progress lost');
async function note(value){if(s.mobile)await tap('⋯',false);await tap('✎ 记一句想法',false);await p.getByRole('textbox').fill(value);await shot('05-thought-input');await p.getByRole('button',{name:'保存想法'}).click();await p.waitForTimeout(250);}
const thought='愿这一生，有人陪着看晚霞。';await note(thought);
let choices=0,reflection=false,map=false,lateMap=false;const scenes=[];
for(let k=0;k<450;k++){v=await read();if(v.screen==='result')break;
 if(!map&&v.state.age>=20&&!v.overlay){await scrollTo(s.mobile?2450:750);await shot('06-heatmap');await scrollTo(0);map=true;}
 if(map&&!lateMap&&v.state.age>=70&&!v.overlay){await scrollTo(s.mobile?2450:750);await shot('06-heatmap-late');await scrollTo(0);lateMap=true;}
 if([0,15,30,50,70].some(age=>v.state.age>=age&&!scenes.includes(age))&&!v.overlay){const age=[0,15,30,50,70].find(age=>v.state.age>=age&&!scenes.includes(age));await shot('04-scene-'+age);scenes.push(age);}
 if(v.state.pending){if(/^reflect/.test(String(v.state.pending.id))&&!reflection){await shot('05-reflection-entry');await tap('✎ 记一句想法',false);await p.getByRole('textbox').fill('走到这里，也记得最初的心愿。');await p.getByRole('button',{name:'保存想法'}).click();await p.waitForTimeout(250);reflection=true;v=await read();}
 await p.waitForTimeout(480);await tap(v.state.pending.choices[0].label,false);choices++;continue;}
 await tap(s.mobile?'下个抉择':'下一个抉择 »',false);
}
v=await read();if(v.screen!=='result'||!reflection||!map)throw Error('Incomplete life flow');await scrollTo(0);await shot('07-result');const ended=v.state;
const downloaded=p.waitForEvent('download',{timeout:10000}); // next click initiates another explicit export
await tap('保存结局长图');const download=await downloaded;const exportPath=path.join(out,'../'+(s.mobile?'exported-ending-card.png':'exported-ending-card-desktop.png'));await download.saveAs(exportPath);if(fs.statSync(exportPath).size<10000)throw Error('Empty export');
{const vv=await read(),ln=vv.labels.find(l=>l.text==='此刻的想法');if(!ln)throw Error('Missing ending notes');await scrollTo(vv.offset+ln.y-200);await shot('07-ending-thoughts');}
const stored=await p.evaluate(()=>JSON.parse(localStorage.getItem('one-life.thoughts')));if(!stored[ended.id].some(t=>t.text===thought))throw Error('Thoughts missing');
await tap('‹ 首页',false);if((await read()).screen!=='home')throw Error('Result home failed');await p.reload({waitUntil:'networkidle'});await p.waitForFunction(()=>window.cc?.director?.getScene()?.getComponentsInChildren('OneLifeApp').length,{},{timeout:45000});await p.waitForTimeout(300);if((await read()).state.id!==ended.id)throw Error('Ending lost');await shot('08-home-restored');
reports.push({id:s.id,viewport:[s.w,s.h],mode:s.mode,birthId,age:ended.age,country:ended.country,choices,reflection,map,scenes,notes:stored[ended.id],exportPath,errors,warnings,network});
if(errors.length)throw Error(JSON.stringify(errors));await context.close();
}
await browser.close();fs.writeFileSync(path.join(out,'results.json'),JSON.stringify(reports,null,2)+'\n');console.log(JSON.stringify(reports,null,2));
})().catch(e=>{console.error(e);process.exit(1)});
