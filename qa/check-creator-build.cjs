'use strict';
// Real release build, real pointer inputs. Cocos state/labels are read-only observations.
const fs=require('fs'),path=require('path');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const root=path.resolve(__dirname,'..'),out=path.join(__dirname,'evidence/creator');fs.mkdirSync(out,{recursive:true});
const url=process.env.GAME_URL||'http://127.0.0.1:57987/';
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true}),reports=[];
 for(const s of [{id:'mobile',w:390,h:844,mobile:true,mode:'china',seed:3450571044},{id:'desktop',w:1440,h:900,mobile:false,mode:'world',seed:2858864944}]){
 const context=await browser.newContext({viewport:{width:s.w,height:s.h},hasTouch:s.mobile,isMobile:s.mobile});
 await context.addInitScript(seed=>{Math.random=()=>seed/4294967295;},s.seed);
 const p=await context.newPage(),errors=[],network=[];p.on('pageerror',e=>errors.push(String(e)));p.on('requestfailed',r=>network.push({url:r.url(),error:r.failure()?.errorText}));p.on('response',r=>{if(r.status()>=400)network.push({url:r.url(),status:r.status()});});
 async function read(){return p.evaluate(()=>{const cc=window.cc,a=cc.director.getScene().getComponentsInChildren('OneLifeApp')[0];const scope=a.overlay||a.root;return {screen:a.screen,state:a.s,guest:!!a.guest,width:a.width,height:a.height,offset:a.scroll?.getScrollOffset().y||0,maxOffset:Math.max(0,a.body.getComponent('cc.UITransform').height-a.height),overlay:!!a.overlay,labels:scope.getComponentsInChildren('cc.Label').filter(l=>cc.isValid(l.node)&&l.node.activeInHierarchy&&l.node.getComponent('cc.UITransform')).map(l=>{const b=l.node.getComponent('cc.UITransform').getBoundingBoxToWorld();return {text:l.string,x:b.x+a.width/2,y:a.height/2-b.y-b.height,w:b.width,h:b.height,font:l.fontSize,actualFont:l.actualFontSize};})};});}
 async function boot(){await p.goto(url,{waitUntil:'networkidle'});await p.waitForFunction(()=>window.cc?.director?.getScene()?.getComponentsInChildren('OneLifeApp').length,{},{timeout:45000});await p.waitForTimeout(250);}
 async function scrollTo(target){let v=await read();target=Math.max(0,Math.min(v.maxOffset,target));for(let k=0;k<10;k++){v=await read();const d=target-v.offset;if(Math.abs(d)<14)break;const dy=Math.max(-220,Math.min(220,d*s.w/v.width)),start=dy>0?s.h-150:220;await p.mouse.move(s.w/2,start);await p.mouse.down();await p.mouse.move(s.w/2,start-dy,{steps:24});await p.waitForTimeout(300);await p.mouse.up();await p.waitForTimeout(500);}}
 async function tap(text,scroll=true){let v=await read(),l=v.labels.findLast(l=>l.text===text);if(!l)throw Error(s.id+': missing label '+text);if(scroll&&!v.overlay&&(l.y<210&&v.screen==='life'||l.y+l.h>v.height-170||l.y<0)){await scrollTo(v.offset+l.y+l.h/2-v.height*.57);v=await read();l=v.labels.findLast(l=>l.text===text);}
 const x=(l.x+l.w/2)*s.w/v.width,y=(l.y+l.h/2)*s.w/v.width;if(y<0||y>s.h)throw Error('Offscreen tap '+text+' at '+y);if(s.mobile)await p.touchscreen.tap(x,y);else await p.mouse.click(x,y);await p.waitForTimeout(160);}
 async function shot(name){const v=await read();await p.screenshot({path:path.join(out,s.id+'-'+name+'.png')});fs.writeFileSync(path.join(out,s.id+'-'+name+'-labels.json'),JSON.stringify(v.labels,null,2));}
 await boot();await shot('01-home');let v=await read();const homeLabels=v.labels;
 await scrollTo(s.mobile?1400:650);await shot('02-modes');await tap(s.mode==='china'?'中国 · 14亿人之一':'世界 · 80亿人之一');
 // This call redraws the page; the fixed birth dock remains visible.
 v=await read();await tap(v.labels.findLast(l=>l.text==='出生').text,false);await shot('03-birth');v=await read();const birthCountry=v.state.country;
 await tap('开始这一生');v=await read();if(v.screen!=='life')throw Error('Life did not open');await shot('04-life');
 let choices=0,blockedClock=null,speedSelected=false;
 for(let i=0;i<400;i++){
  v=await read();if(v.screen==='result')break;
  if(v.state.pending){if(choices<3)await shot('05-choice-'+(choices+1));if(choices===0){const age=v.state.age;await p.waitForTimeout(400);blockedClock=(await read()).state.age===age;}
   await tap(v.state.pending.choices[0].label,false);choices++;if(choices===3){await tap('16×',false);speedSelected=(await read()).state.speed===16;await shot('06-life-after-three');}continue;}
  await tap(s.mobile?'下一个 »':'下一个抉择 »',false);
 }
 v=await read();if(v.screen!=='result'||choices<3)throw Error('Did not finish with 3 decisions');await scrollTo(0);await shot('07-result');const ended=v.state;if(v.labels.some(l=>/undefined|NaN|\[object Set\]/.test(l.text)))throw Error('Broken result text');const hasUnexpectedAds=v.labels.some(l=>l.text.startsWith('▶ 看一段视频')||l.text==='发给好友');
 await tap('看看别人的人生');await p.waitForTimeout(8500);await shot('08-others-public');let publicView=await read();
 const publicResult=publicView.labels.map(l=>l.text).filter(t=>/现在连不上|还没有人|另一段|出生|岁|一生/.test(t));
 // Separate local integration: same unmodified server + identical generated data.
 // Only this private browser context forwards the API requests; shipping URL is unchanged.
 await tap('返回',false);await context.route('https://mgbtc.com/life-api/**',async route=>{const u=new URL(route.request().url());const response=await route.fetch({url:(process.env.TEST_API_URL||'http://127.0.0.1:57989')+u.pathname.replace('/life-api','')+u.search});await route.fulfill({response});});
 await tap('回到首页');await scrollTo(0);await tap('珍藏 ›');v=await read();const row=v.labels.find(l=>l.text.startsWith(ended.name+' · '+ended.age+'岁'));if(!row)throw Error('Archive row missing');await tap(row.text,false);await p.waitForTimeout(500);await tap('看看别人的人生');await p.waitForTimeout(500);await shot('09-others-local');
 v=await read();const guestRow=v.labels.find(l=>l.text.startsWith(ended.name+' · '+ended.age+'岁'));if(!guestRow)throw Error('Local server did not accept/replay life');await tap(guestRow.text,false);await p.waitForTimeout(400);v=await read();await scrollTo(0);await shot('10-guest-local');
 const r={date:'2026-12-08',...s,releaseBuild:true,homeLabels,birthCountry,ended:ended.mode==='result',age:ended.age,cause:ended.cause,decisions:choices,blockedClock,speedSelected,guestReplayed:v.guest,unexpectedAds:hasUnexpectedAds,publicResult,errors,network};reports.push(r);
 fs.writeFileSync(path.join(out,s.id+'-report.json'),JSON.stringify(r,null,2));await context.close();
 }
 await browser.close();fs.writeFileSync(path.join(out,'results.json'),JSON.stringify(reports,null,2));console.log(JSON.stringify(reports.map(({id,birthCountry,ended,age,decisions,blockedClock,speedSelected,guestReplayed,unexpectedAds,errors,publicResult})=>({id,birthCountry,ended,age,decisions,blockedClock,speedSelected,guestReplayed,unexpectedAds,errors,publicResult})),null,2));
 if(reports.some(r=>r.errors.length||!r.ended||!r.blockedClock||!r.speedSelected||!r.guestReplayed||r.unexpectedAds))process.exitCode=1;
})().catch(e=>{console.error(e);process.exit(1)});
