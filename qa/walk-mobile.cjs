// Three reproducible pointer-driven lives on the real Creator build.
// Only birth RNG is fixed. No runtime state injection or direct Engine calls.
const fs=require('fs'),path=require('path');const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const out=path.join(__dirname,'evidence'),url=process.env.GAME_URL||'http://127.0.0.1:57984/';
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true});const reports=[];
 for(const scenario of [{id:'NGA',seed:131676},{id:'CHN',seed:3450571044},{id:'USA',seed:2858864944}]){
 const context=await browser.newContext({viewport:{width:390,height:844}});const p=await context.newPage(),errors=[];
 p.on('response',r=>{if(r.status()>=400)errors.push('HTTP '+r.status()+' '+r.url());});
 p.on('pageerror',e=>errors.push(e.stack));p.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
 await p.addInitScript(seed=>{Math.random=()=>seed/4294967295;},scenario.seed);
 await p.goto(url,{waitUntil:'networkidle'});await p.waitForFunction(()=>globalThis.__oneLife);await p.waitForTimeout(300);
 const read=()=>p.evaluate(()=>globalThis.__oneLife());
 async function scrollTo(target){for(let k=0;k<8;k++){const v=await read(),delta=target-v.offset;if(Math.abs(delta)<12)break;const dy=Math.max(-220,Math.min(220,delta*390/v.width));const start=dy>0?720:300;await p.mouse.move(195,start);await p.mouse.down();await p.mouse.move(195,start-dy,{steps:25});await p.waitForTimeout(300);await p.mouse.up();await p.waitForTimeout(600);}}
 async function top(){await scrollTo(0);}
 async function shot(name){await p.screenshot({path:path.join(out,scenario.id+'-'+name+'.png')});const labels=await p.evaluate(()=>{const cc=globalThis.cc,v=globalThis.__oneLife();return cc.director.getScene().getComponentsInChildren('cc.Label').filter(l=>cc.isValid(l.node)&&l.node.activeInHierarchy&&l.node.getComponent('cc.UITransform')).map(l=>{const b=l.node.getComponent('cc.UITransform').getBoundingBoxToWorld();return{text:l.string,fontSize:l.fontSize,actualFontSize:l.actualFontSize,x:b.x+v.width/2,y:v.height/2-b.y-b.height,width:b.width,height:b.height};}).filter(l=>l.y+l.height>0&&l.y<v.height);});fs.writeFileSync(path.join(out,scenario.id+'-'+name+'-labels.json'),JSON.stringify(labels,null,2));}
 async function tap(name,scrolled=false){const v=await read(),t=v.targets.find(x=>x.name===name);if(!t)throw Error('Missing '+name);await p.mouse.click((t.x+t.w/2)*390/v.width,(t.y+t.h/2-(scrolled?v.offset:0))*390/v.width);await p.waitForTimeout(100);}
 await tap('固定出生按钮');let v=await read();if(v.state.country!==scenario.id)throw Error('Unexpected birth '+v.state.country);await shot('birth');
 await scrollTo(282);await tap('开始这一生',true);await tap('❚❚ 暂停');
 const r={...scenario,country:v.state.country,name:v.state.name,birthOpened:true,decisionTitles:[],screenshots:[],errors};let recorded=false,focus=false,peers=false,decision=false;
 for(let i=0;i<400;i++){
  v=await read();if(v.screen==='result')break;
  if(v.state.pending){
   if(!decision){await shot('decision');decision=true;}
   r.decisionTitles.push(v.state.pending.title);
   // Ordinary user choice: first option, unless it declines migration (first already accepts).
   const h=320+v.state.pending.choices.length*95,y=(v.height-h)/2+230+36;
   await p.mouse.click(195,y*390/v.width);await p.waitForTimeout(100);continue;
  }
  if(!recorded&&v.state.history.slice(0,3).some(x=>x.text.includes('世界银行 WDI'))){await scrollTo(500);await shot('source-record');r.sourceRecords=v.state.history.slice(0,3).filter(x=>x.text.includes('世界银行 WDI'));recorded=true;}
  if(!focus&&v.state.age>=6){await scrollTo(1000);await shot('focus');focus=true;await top();}
  if(!peers&&v.state.age>=18){await scrollTo(1440);await shot('peers');r.peerNotes=v.state.peers.map(x=>x.note);peers=true;await top();}
  await tap('下一个抉择 »');
 }
 v=await read();await top();await shot('result');r.ended=v.screen==='result';r.age=v.state.age;r.cause=v.state.cause;r.birthCountry=v.state.born||v.state.country;r.finalCountry=v.state.country;r.abroad=v.state.abroad;r.checkpoints={recorded,focus,peers,decision};r.brokenHistory=v.state.history.filter(x=>/undefined|NaN/.test(x.text));r.history=v.state.history;
 fs.writeFileSync(path.join(out,scenario.id+'-walk.json'),JSON.stringify(r,null,2));reports.push({...r,history:undefined});await context.close();
 }
 fs.writeFileSync(path.join(out,'mobile-walks.json'),JSON.stringify(reports,null,2));await browser.close();console.log(JSON.stringify(reports.map(({id,ended,age,cause,checkpoints,errors})=>({id,ended,age,cause,checkpoints,errors})),null,2));
})().catch(e=>{console.error(e);process.exit(1)});
