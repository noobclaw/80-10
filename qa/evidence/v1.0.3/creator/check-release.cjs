'use strict';
// Local V1.0.3 QA adaptation of qa/check-creator-release.cjs; added public POST blocking and UI regression assertions.
// QA only: actual ZIP release, pointer input, read-only Cocos observations.
const fs=require('fs'),path=require('path'),{chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const H=require('../../../../assets/scripts/Hant.js');const url=process.env.GAME_URL||'http://127.0.0.1:57992/game/';
const out=__dirname;fs.mkdirSync(out,{recursive:true});
(async()=>{const browser=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true}),reports=[];
for(const s of [{id:'mobile',w:390,h:844,mobile:true,mode:'china',seed:3450571044},{id:'desktop',w:1440,h:900,mobile:false,mode:'world',seed:2858864944}]){
const context=await browser.newContext({viewport:{width:s.w,height:s.h},hasTouch:s.mobile,isMobile:s.mobile});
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

await boot();await shot('00-privacy');await tap('同意，开始',false);
await shot('01-home');if(s.mobile){await tap('◐  简体中文',false);hant=true;await shot('01-home-hant');}
let v=await read();for(const fraction of [.25,.5,.75,1]){await scrollTo(v.maxOffset*fraction);await shot('01-home-scroll-'+fraction);}await tap('♪ 轻柔的音乐');await shot('01-music');await tap('知道了',false);await tap('隐私政策');await shot('01-privacy-settings');await tap('同意联网',false);await scrollTo(0);
await tap('出生',false);await shot('02-chooser');await tap(s.mode==='china'?'中国 · 14亿人之一':'世界 · 80亿人之一',false);
await shot('03-birth');await scrollTo(1000);await shot('03-birth-bottom');await tap('开始这一生');await shot('04-life');await tap(s.mobile?'❚❚':'❚❚ 暂停',false);if(!(await read()).state.paused)throw Error('Pause failed');await tap(s.mobile?'▶':'▶ 继续',false);for(const speed of [2,4,8,12,16,1]){await tap(speed+'×',false);if((await read()).state.speed!==speed)throw Error('Speed failed');}if(s.mobile){await tap('⋯',false);await shot('04-life-menu');await tap('自动抉择：关',false);if(!(await read()).state.auto)throw Error('Auto on failed');await tap('⋯',false);await tap('自动抉择：开',false);}else{await tap('自动抉择：关',false);if(!(await read()).state.auto)throw Error('Auto on failed');await tap('自动抉择：开',false);}if((await read()).state.auto)throw Error('Auto off failed');
let choices=0,blockedClock=false;
for(let k=0;k<400;k++){v=await read();if(v.screen==='result')break;
 if(v.state.pending){if(choices<3)await shot('05-choice-'+(choices+1));if(!choices){const age=v.state.age;await p.waitForTimeout(500);blockedClock=(await read()).state.age===age;}
 await tap(v.state.pending.choices[0].label,false);choices++;if(choices===3){await tap('16×',false);await shot('06-life-after-three');}continue;}
 await tap(s.mobile?'下个抉择':'下一个抉择 »',false);
}
v=await read();if(v.screen!=='result'||choices<3)throw Error(s.id+' did not end with >=3 decisions');const ended=v.state;
await scrollTo(0);await shot('07-result');v=await read();for(const fraction of [.3,.6,1]){await scrollTo(v.maxOffset*fraction);await shot('07-result-scroll-'+fraction);}
await tap('▷ 回放这一生');await shot('08-film-first');const frame=async()=>((await read()).labels.find(l=>/^\d+ \/ \d+/.test(l.text))||{}).text;
const first=await frame();await p.waitForTimeout(3500);const second=await frame();await shot('08-film-auto');if(first===second)throw Error('Film did not auto advance');
await tap('‹ 上一幕',false);const previous=await frame();await tap('下一幕 ›',false);const next=await frame();if(previous===next)throw Error('Film manual controls failed');
await tap('关闭',false);await p.waitForTimeout(3600);if((await read()).overlay)throw Error('Film reopened after close');
await tap('看看别人的人生');await p.waitForTimeout(8500);await shot('09-others-public');const publicLabels=(await read()).labels.map(l=>l.text);await tap('返回',false);
await tap('我走过的人生');await shot('09-archive');await tap('返回',false);await tap('回到首页');await p.waitForTimeout(3600);if((await read()).overlay)throw Error('Film appeared on home');await shot('10-home-after-film');await tap('出生',false);await shot('11-rebirth-chooser');await tap('再想想',false);
reports.push({id:s.id,viewport:[s.w,s.h],language:hant?'hant':'hans',choices,age:ended.age,country:ended.born||ended.country,blockedClock,film:{first,second,previous,next,closed:true,homeStayedClosed:true},publicLabels,errors,network});
if(errors.length)throw Error(JSON.stringify(errors));await context.close();
}
await browser.close();fs.writeFileSync(path.join(out,'results.json'),JSON.stringify(reports,null,2)+'\n');console.log(JSON.stringify(reports,null,2));
})().catch(e=>{console.error(e);process.exit(1)});
