const {chromium}=require('playwright'),fs=require('fs'),path=require('path')
const E=require(path.join(process.argv[2],'Engine.js'))
E.bindStorage({getItem:()=>null,setItem:()=>{}})
const url=require('url').pathToFileURL(path.resolve('dist/xhs-minitool/index.html')).href
const dir='dist/xhs-smoke/'
fs.mkdirSync(dir,{recursive:true})
const report={assertions:[],screenshots:[],consoleErrors:[],pageErrors:[],failedRequests:[],external:[],
  zipSHA256:require('crypto').createHash('sha256').update(fs.readFileSync('dist/one-life-xhs-1.0.2.zip')).digest('hex')}
function check(ok,msg){if(!ok)throw Error(msg);report.assertions.push(msg)}
function mock(o){
  if(window.name){o=JSON.parse(window.name);window.name=''}
  if(o.jan2){
    const RealDate=Date
    window.Date=class extends RealDate{constructor(...args){super(...(args.length?args:[2026,0,2,12]))}}
  }
  Math.random=()=>o.rand||.482
  if(o.none)return
  window.plays=[]
  document.addEventListener('DOMContentLoaded',()=>{
    window.audio=Array.from(document.querySelectorAll('audio'))
    for(const a of window.audio)a.onplaying=()=>{if(!a.muted)plays.push(a.id)}
    if(!o.split){
      const native=document.createElement('div')
      native.style.cssText='position:fixed;z-index:8;pointer-events:none;right:10px;display:flex;text-align:center;align-items:center;background:#39291dc4;color:white;width:90px;border-radius:20px;height:32px'
      native.innerHTML='<span style="width:45px;font:bold 23px Georgia">···</span><span style="width:45px;font:20px Arial;border-left:1px solid #ffffff66">×</span>'
      const place=()=>native.style.top=(innerWidth>innerHeight?6:45)+'px'
      place();window.addEventListener('resize',place)
      document.body.appendChild(native)
    }
  })
  window.shareResult=o.shareResult||{errMsg:'share:ok'}
  window.commentResult={routed:true}
  window.noteResult={errMsg:'postNote:ok',canceled:true}
  window.giftCloud=o.giftCloud
  const data=window.data=o.data||{},calls=window.calls=[]
  let failures=o.retries||0
  let cloud=o.cloud||null
  const opts={miniToolEnv:{buildVersion:o.version||9560001},miniToolSnapshotInfo:o.snapshot}
  const api={
    getLaunchOptions:()=>o.timeout?new Promise(()=>{}):opts,
    getWindowInfo:()=>{
      const wide=innerWidth>innerHeight, top=wide?6:45
      const rect={top,left:innerWidth-100,bottom:top+32,width:90,height:32}
      return {safeArea:{top:wide?0:44,left:wide?28:0,right:innerWidth-(wide?28:0),bottom:innerHeight-(wide?12:24)},
        menuButtons:o.split?{back:rect,share:rect,me:null}:{capsule:rect}}
    },
    getStorageInfo:()=>({keys:Object.keys(data)}),
    getStorage:({key})=>{if(o.readFail)throw {errCode:2001};return {data:data[key]}},
    setStorage:({key,data:value})=>{if(o.writeFail)throw {errCode:2001};data[key]=value;return {errMsg:'setStorage:ok'}},
    queryCloudStorage:({collection})=>{if(o.cloudFail)throw {errCode:1006};const row=collection==='life_gifts'?giftCloud:cloud;return {items:row?[row]:[]}},
    addCloudStorage:write,updateCloudStorage:write,
    getRankList:args=>{
      if(failures-->0)throw {errCode:2002}
      if(o.rankFail)throw {errCode:o.rankFail}
      return {data:args.period==='day'?[]:[{rank:1,nickname:'青禾',score:args.board===1?101:98},
        {rank:2,nickname:'山间来信',score:args.board===1?98:96},{rank:3,nickname:'云雀',score:92}]}
    },
    getMyRank:({period})=>({status:{all:'EXACT',week:'NO_SCORE',month:'OVER_LIMIT',day:'NOT_PARTICIPATING'}[period],rank:17,score:85}),
    submitScore:({score})=>({score}),
    rewardAuthor:()=>({errMsg:'rewardAuthor:ok'}),setCloseRetentionEnabled:()=>({}),vibrateShort:()=>({}),setKeepScreenOn:()=>({}),
    writeTempFile:({data})=>{window.png=data;return {filePath:'xhsfile://tmp/card.png'}},
    share:()=>window.shareResult,postNote:()=>window.noteResult,interactionOpenApi:()=>window.commentResult,
    saveMediaToPhotosAlbum:()=>({results:[{errCode:o.deny?1005:0}]}),
    saveImageToPhotosAlbum:()=>({errMsg:o.deny?'saveImageToPhotosAlbum:fail':'saveImageToPhotosAlbum:ok'})
  }
  function write({items,collection}) {
    if(collection==='life_gifts'){
      window.giftCloud={id:'1234567890abcdef12345679',content:items[0].content}
      return {data:[{id:giftCloud.id,status:'SUCCESS'}]}
    }
    cloud=window.cloud={id:'1234567890abcdef12345678',content:items[0].content}
    return {data:[{id:cloud.id,status:'SUCCESS'}]}
  }
  for(const name of o.missing||[])delete api[name]
  if(o.oldSave)delete api.saveMediaToPhotosAlbum
  const mt={}
  for(const name in api)mt[name]=async arg=>{
    calls.push({name,arg:name==='writeTempFile'?arg.data.slice(0,28):name==='setStorage'?arg.key:arg,t:performance.now()})
    return api[name](arg)
  }
  window.xhs={miniTool:mt,launchOptions:o.async?null:opts,AI:{createModel(model){return {generateText:async arg=>{
    calls.push({name:'generateText',model,arg})
    if(o.aiFail)throw Error('AI_NOT_ALLOWED')
    if(o.slow)return new Promise(resolve=>setTimeout(()=>resolve({choices:[{message:{content:'超时。超时。'}}]}),3800))
    return {choices:[{message:{content:'你把平凡的年月折成一封长信。那些被你爱过的人，至今还在读它。'}}]}
  }}}}}
}
let browser,p
const read=f=>p.evaluate(f)
const tap=key=>p.locator('[data-key="'+key+'"]').last().click({timeout:2500})
const visible=key=>p.locator('[data-key="'+key+'"]').isVisible()
const state=()=>read(()=>JSON.parse(window.render_game_to_text()))
const calls=n=>p.evaluate(n=>window.calls.filter(c=>c.name===n),n)
const live=async()=>JSON.parse((await read(()=>window.data))[E.liveKey])
const waitText=t=>p.waitForFunction(t=>document.body.innerText.includes(t),t,nullTimeout)
const nullTimeout={timeout:6500}
async function start(o={},js=true) {
  if(p)await p.context().close()
  const context=await browser.newContext({viewport:{width:390,height:844},deviceScaleFactor:2,offline:true,javaScriptEnabled:js})
  await context.addInitScript(mock,o)
  p=await context.newPage()
  p.on('console',m=>{if(m.type()==='error')report.consoleErrors.push(m.text())})
  p.on('pageerror',e=>report.pageErrors.push(String(e)))
  p.on('requestfailed',r=>report.failedRequests.push(r.url()))
  p.on('request',r=>{if(!r.url().startsWith('file:'))report.external.push(r.url())})
  await p.goto(url)
  if(js)await p.waitForFunction(()=>!!window.render_game_to_text,null,{timeout:5500})
}
async function shot(name,scale='css'){
  await p.waitForTimeout(125)
  const layout=await read(()=>{
    const a=document.querySelector('#app'),d=document.querySelector('#shade'),child=d.hidden?a:d
    return {top:child.getBoundingClientRect().top,dx:child.scrollWidth-child.clientWidth,dy:child.scrollHeight-child.clientHeight}
  })
  check(layout.top>=(p.viewportSize().width===844?38:77)&&layout.dx<2,name+' safe area and width '+JSON.stringify(layout))
  await p.screenshot({path:dir+name+'.png',scale})
  report.screenshots.push(name+'.png')
}
async function complete(){
  for(let i=0;i<190;i++){
    const q=await state()
    if(q.page==='result')return
    await tap(q.modal==='decision'?'choose-0':'next')
  }
  throw Error('no ending')
}
async function claim(code){
  await p.locator('#code').fill(code);await tap('claim')
}
async function inventory(counts,gold,today,msg){
  const v=(await state()).inventory
  check(String(v.counts)===String(counts)&&v.gold===gold&&v.today===today,msg+' '+JSON.stringify(v))
}
async function run(){
  report.environment='Offline Playwright Chrome with simulated xhs SDK and capsule'
  report.physicalDevice='not_run'
  report.audio=JSON.parse(fs.readFileSync(dir+'audio.json','utf8'))
  const {duration,lufs,truePeak,peaks}=report.audio
  check(duration>=34&&duration<=38,'BGM decoded duration '+duration)
  check(lufs>=-16.5&&lufs<=-15.5,'BGM integrated '+lufs+' LUFS')
  check(truePeak<=-2.5,'BGM peak '+truePeak+' dBTP')
  for(const name of ['page','spin','fate','award','ending'])check(peaks[name]>=-5.5&&peaks[name]<=-3.5,name+' '+peaks[name]+' dBFS')
  browser=await chromium.launch({headless:true,channel:'chrome'})
  report.chrome=browser.version()
  await start({},false)
  check(await p.locator('#boot h1').isVisible(),'JS disabled title')
  await start({retries:1})
  await shot('01-home-world')
  report.fcpMs=await read(()=>performance.getEntriesByName('first-contentful-paint')[0]?.startTime)
  check(report.fcpMs<=100,'local FCP <=100 ms')
  check(await read(()=>document.querySelector('#atlas').width>580),'DPR atlas')
  await tap('odds')
  await p.waitForFunction(()=>window.audio[0].currentTime>0 && window.audio[1].currentTime>0,null,{timeout:2000})
  check(await read(()=>window.audio.length===6 && window.audio[0].loop && window.audio.every(a=>a.hasAttribute('playsinline')&&a.readyState>=2&&!a.error)),'audio unlock and decode six tracks')
  check((await p.locator('#sheet').innerText()).includes('印度'),'world weights');await tap('odds-1');await tap('close')
  await tap('mute');check(await read(()=>audio[0].paused),'music off')
  await tap('quiet');await tap('quiet');await p.waitForTimeout(65)
  check(await read(()=>audio[0].paused&&!audio[1].paused&&!audio[1].muted),'effects independent of music')
  await tap('mute');check(await read(()=>!window.audio[0].paused),'unmute')
  await tap('china');await shot('02-home-china')
  await tap('odds');check((await p.locator('#sheet').innerText()).includes('34'),'china weights');await tap('close')
  await tap('reward');check((await calls('rewardAuthor')).length===1,'reward on click')
  await tap('new');await shot('03-birth-card')
  const birth=await live(), oracle=E.newPerson({mode:'china',seed:birth.seed0,duration:3})
  check(birth.country===oracle.country&&birth.name===oracle.name&&birth.seed===oracle.seed,'unbundled china birth')
  await tap('begin')
  await tap('pause');check((await state()).paused,'pause')
  for(const n of [4,2,1]){await tap('speed-'+n);check((await live()).speed===n,'speed '+n)}
  await tap('tab-1');check(await p.locator('#notes').getByText('同刻出生者').isVisible(),'peers')
  await tap('tab-2');check(await p.locator('#grid').isVisible(),'century grid')
  await tap('tab-0');await tap('next')
  await tap('choose-0'); await tap('next'); await shot('04-life-scene')
  check((await state()).modal==='decision','engine decision')
  const save=await read(()=>window.data)
  await start({data:save})
  await tap('resume')
  check((await state()).modal==='decision','restored pending decision')
  await tap('choose-0')
  while((await state()).modal==='decision')await tap('choose-0')
  await tap('focus-sport');check((await live()).focus==='sport','annual focus')
  await complete()
  await waitText('AI 人生判词')
  check((await state()).modal==='follow','first ending guide')
  await shot('07-follow-guide')
  check(await read(()=>{
    const r=document.querySelector('#ring').getBoundingClientRect(),a=document.querySelector('#arc').getBoundingClientRect()
    return Math.abs(r.x+r.width/2-(innerWidth-77.5))<1&&r.y+r.height/2===61&&a.bottom<=document.querySelector('#sheet').getBoundingClientRect().top&&Math.abs(a.right-8-r.x-r.width/2)<1
  }),'ring and arc target left half of capsule')
  await tap('later')
  await shot('05-result-ai')
  await tap('games');await shot('08-more-games')
  check(await read(()=>{const b=document.querySelectorAll('.book');return b.length===8&&b[2].innerText.includes('当前在玩')&&b[6].innerText.includes('超级变色龙躲猫猫')&&b[6].innerText.includes('涂鸦鸦游戏 · 横屏3D单机捉迷藏')}),'eight games, current stamp and chameleon')
  await tap('follow');await tap('redeem')
  check(await p.locator('#code').getAttribute('placeholder')==='输入作者主页获取的兑换码','placeholder')
  await claim('LAURA666')
  await shot('09-redeem-success')
  await inventory([5,2,0],false,0,'LAURA666 real balance')
  await claim('laura666');await waitText('已领取过')
  await inventory([5,2,0],false,0,'no duplicate case-insensitive')
  await tap('close')
  const end=await live(),again=E.replay(E.lifeCode(end))
  check(again&&again.age===end.age&&again.cause===end.cause&&again.seed===end.seed&&JSON.stringify(again.years)===JSON.stringify(end.years),'unbundled replay age/cause/seed/happiness')
  check((await calls('generateText'))[0].model==='DeepSeek-V4.1-Flash-1017','AI model')
  check((await calls('setCloseRetentionEnabled'))[0].arg.enabled,'retention')
  const keep=await calls('setKeepScreenOn')
  check(keep.some(c=>c.arg.keepScreenOn)&&!keep.at(-1).arg.keepScreenOn,'screen wake and release')
  const taps=await calls('vibrateShort')
  check(taps.length>0&&taps.every((a,i)=>!i||a.t-taps[i-1].t>=60),'haptic intervals')
  const scores=await calls('submitScore')
  check(scores.length===2 && scores[0].arg.board===1 && scores[0].arg.score===end.age&&scores[1].arg.board===2&&scores[1].arg.score===Math.round((end.health+end.happiness+end.knowledge+end.relations)/4),'boards 1/2 and score')
  const cloud=await read(()=>window.cloud)
  check(cloud&&Buffer.byteLength(JSON.stringify(cloud.content))<=65536&&E.replay(cloud.content.codes[0]).age===end.age,'cloud add compact replay')
  for(let i=0;i<4;i++)await tap('tag-'+i)
  await tap('preview');await shot('06-poster-card')
  check(await read(()=>{const c=document.querySelector('#poster canvas');return c.width===1080&&c.height===1350}),'poster size')
  const poster=await read(()=>document.querySelector('#poster canvas').toDataURL())
  fs.writeFileSync(dir+'poster.png',Buffer.from(poster.split(',')[1],'base64'))
  await tap('close');await tap('save');await waitText('已存入相册')
  await tap('note');await tap('pk')
  check((await calls('writeTempFile')).length===3 && (await calls('writeTempFile')).every(c=>c.arg.startsWith('data:image/png;base64,')),'temporary PNG handles')
  check((await calls('saveMediaToPhotosAlbum'))[0].arg.items[0].filePath==='xhsfile://tmp/card.png','unified save')
  check((await calls('postNote'))[0].arg.mediaInfo.image_resources[0].url==='xhsfile://tmp/card.png','note')
  await inventory([5,2,0],false,0,'cancelled postNote and comment draft grant nothing')
  const pk=(await calls('interactionOpenApi'))[0].arg, snapshot=pk.payload.miniToolSnapshotInfo
  check(pk.payload.action==='post_comment'&&pk.payload.media_bean[0].cover_image_url==='xhsfile://tmp/card.png'&&!pk.saveToAlbum&&Buffer.byteLength(snapshot)<=2048&&JSON.parse(snapshot).seed===birth.seed0,'PK snapshot')
  await p.waitForFunction(()=>document.querySelector('#toast').hidden);await tap('archive');await shot('07-archive');await tap('record-0');check(!(await state()).modal,'archive no guide');await tap('story');await tap('close')
  await tap('again');check((await state()).page==='birth','again')
  await tap('home');await tap('rank');await waitText('第 17 名')
  await shot('07-rank-archive')
  await tap('score');await waitText('第 17 名')
  await tap('long');await waitText('第 17 名')
  check((await calls('getRankList')).length===2,'two board cache')
  for(const [i,msg] of [[1,'500+'],[2,'本期暂无成绩'],[3,'未参与']]){await tap('period-'+i);await waitText(msg);check(true,'rank '+msg)}
  await tap('close')
  await start({async:true,split:true,cloud,snapshot})
  await tap('challenge')
  check((await live()).name===birth.name&&(await live()).country===birth.country,'cold challenge')
  await tap('home');await tap('archive')
  check(await visible('record-0'),'cloud restored');await tap('close')
  await tap('world');await tap('restart');await tap('new')
  const w=await live()
  check(w.country===E.newPerson({mode:'world',seed:w.seed0}).country,'world birth')
  await tap('begin');await complete()
  check((await calls('updateCloudStorage')).filter(c=>c.arg.collection==='life_archive').length===1,'cloud update')
  await tap('later')
  await tap('home');await p.setViewportSize({width:844,height:390});await shot('08-landscape')
  check(await read(()=>document.querySelector('main').scrollHeight<=document.querySelector('main').clientHeight+1),'landscape fits')
  await require('./social-tests.cjs')({start,page:()=>p,tap,shot,live,check,read,calls,inventory,waitText,state,complete,E})
  await require('./growth-tests.cjs')({start,page:()=>p,tap,shot,live,check,read,calls,inventory,claim,waitText,state,complete,E})
  await variants(save,end)
  check(!report.external.length&&!report.consoleErrors.length&&!report.pageErrors.length&&!report.failedRequests.length,'offline clean runtime')
}
async function variants(save,end){
  await start({version:9459999})
  await tap('new')
  check(!(await calls('getStorageInfo')).length && !(await calls('setStorage')).length,'pre 9460 storage not invoked')
  await start({version:9460000,writeFail:true})
  await tap('new');await tap('begin')
  check((await calls('setStorage')).length===1 && (await state()).page==='life','failed write stays playable without retries')
  await start({version:9490000})
  await tap('new');await tap('begin')
  check(!(await calls('vibrateShort')).length&&!(await calls('setKeepScreenOn')).length,'pre 9500 haptics and screen wake off')
  await start({version:9532999})
  await tap('new');await tap('begin');await complete()
  check(!(await calls('setCloseRetentionEnabled')).length,'9532 retention off')
  await start({version:9550000})
  await tap('settings');await tap('lang');await tap('close')
  check((await p.locator('h1').innerText()).includes('億'),'Hant conversion')
  await tap('settings');await tap('lang');await tap('close')
  for (const [width,height] of [[320,640],[768,1024],[1024,768]]){
    await p.setViewportSize({width,height});await p.waitForTimeout(120)
    check(await read(()=>{const el=document.querySelector('main');return el.scrollWidth===el.clientWidth &&
      [...el.querySelectorAll('button')].every(b=>b.getBoundingClientRect().right<=innerWidth+1)}),'home viewport '+width+'x'+height)
  }
  await tap('new');await tap('begin')
  check(await read(()=>document.querySelector('#scene').width>500),'tablet scene')
  await start({none:true});await tap('new');await tap('begin');await complete()
  check((await state()).page==='result'&&!(await visible('reward')),'no SDK complete')
  await start({version:9532999,data:save,readFail:true,snapshot:'{"age":2}'})
  check(!(await visible('reward'))&&!(await visible('resume'))&&(await state()).modal==='','9532 + invalid snapshot')
  await tap('new');await tap('begin');await tap('next')
  check(!(await calls('setStorage')).length && !(await calls('addCloudStorage')).length,'read failed zero writes')
  await start({data:{[E.liveKey]:'{"version":2}'}})
  await tap('new');check(!(await calls('setStorage')).length,'invalid engine save protected')
  await start({async:true,timeout:true});check(!(await visible('reward')),'launch timeout')
  await start({version:9533000,cloudFail:true,rankFail:1005,aiFail:true,oldSave:true})
  check(await visible('reward'),'9533 gated')
  await tap('rank');await p.waitForTimeout(100)
  check(!await visible('rank'),'1005 hidden')
  await tap('new');await tap('begin');await complete()
  check((await calls('setCloseRetentionEnabled')).length===1,'9533 retention on')
  check((await calls('queryCloudStorage')).length===2&&!(await calls('addCloudStorage')).length,'1006 local only')
  check((await p.locator('#by').innerText())==='人生判词'&&(await p.locator('#verse').innerText()).includes(E.birthArea(await live()).ko),'AI failure local verse')
  await tap('later');await tap('save');check((await calls('saveImageToPhotosAlbum')).length===1,'legacy save')
  await start({rankFail:2009})
  await tap('rank');await waitText('稍后再试');await tap('rank');check((await calls('getRankList')).length===1,'2009 cooldown')
  await start({retries:2,slow:true,deny:true})
  await tap('rank');await waitText('第 17 名')
  const list=await calls('getRankList')
  check(list.length===3&&list[1].t-list[0].t>=490&&list[2].t-list[1].t>=990,'2002 exponential backoff')
  await tap('close');await tap('new');await tap('begin')
  const hidden=val=>p.evaluate(v=>{Object.defineProperty(document,'hidden',{value:v,configurable:true});document.dispatchEvent(new Event('visibilitychange'))},val)
  await hidden(true);check(await read(()=>window.audio.every(a=>a.paused)),'background audio paused');const before=await state();await p.waitForTimeout(2700)
  check((await state()).age===before.age,'hidden paused')
  await hidden(false);await p.waitForTimeout(120);check(await read(()=>!window.audio[0].paused),'foreground audio resumes');check((await state()).age===before.age,'resume no jump')
  await complete();const fallback=await p.locator('#verse').innerText();await p.waitForTimeout(4000)
  check((await p.locator('#verse').innerText())===fallback,'AI timeout ignores late response')
  await tap('later');await tap('save');await waitText('请检查授权');check(!(await calls('saveImageToPhotosAlbum')).length,'no second prompt after denial')
}
run().catch(async e=>{report.error=e.stack;process.exitCode=1;console.error(e);if(p)console.log(await p.locator('body').innerText())}).finally(async()=>{
  report.passed=report.assertions.length
  if(browser)await browser.close()
  fs.writeFileSync(dir+'report.json',JSON.stringify(report,null,2))
  console.log(report)
})
