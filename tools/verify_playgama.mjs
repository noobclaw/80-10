import assert from 'node:assert/strict'
import {spawnSync} from 'node:child_process'
import {mkdirSync,statSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {json,zip,sdkUrl} from './playgama_common.mjs'
import {openGame,withGame,shots,sha256,sdkPath,check} from './playgama_browser.mjs'

const negative=process.argv.includes('--negative-control')
if(process.argv.includes('--require-real-sdk') && !sdkPath)
  throw Error('--require-real-sdk requires PLAYGAMA_BRIDGE_JS')
if(sdkPath) assert(statSync(sdkPath).isFile())
const result={zip,sha256:sha256(zip),cases:[]}
const shot=(g,name)=>shots+'/'+g.width+'x'+g.height+'-'+name+'.png'
mkdirSync(shots,{recursive:true})
async function finish(g,name,extra={}) {
  const log=g.real?undefined:await g.log()
  if(log)assert.equal(log.filter(([k])=>k==='game_ready').length,1)
  await g.page.close()
  assert.deepEqual(g.errors,[])
  result.cases.push({name,viewport:[g.width,g.height],touch:g.touch,steps:g.steps,errors:g.errors,inputs:g.inputs,log,...extra})
  process.stdout.write('PASS '+name+' '+g.width+'x'+g.height+' '+g.steps.length+' checks\n')
}

async function realSdk(env) {
  const g=await openGame(env,1280,720,{real:true})
  const sdk=await g.page.evaluate(()=>({version:bridge.version,initialized:bridge.isInitialized,
    platform:bridge.platform.id,overlay:window.overlayEvents,hasTestHost:!!window.qa}))
  assert.equal(sdk.version,'2.5.3')
  assert(sdk.initialized&&!sdk.hasTestHost)
  assert.deepEqual(sdk.overlay,['shown','removed'])
  assert.deepEqual(g.config,[200])
  assert.deepEqual(g.requests,[sdkUrl])
  await check(g,'title')
  await g.click('start');await g.wait('main.life')
  await check(g,'birth')
  await g.click('next')
  const story=await check(g,'advance',shot(g,'real-sdk'))
  assert(Number(story.age)>0)
  await finish(g,'Bridge v2.5.3',{sdk,config:g.config,sdkSHA256:sha256(sdkPath)})
}
async function bootOrder(g) {
  assert.deepEqual((await g.log()).filter(([k])=>['initialize','progress','get','game_ready'].includes(k)),[
    ['initialize','javascript','1.1.1'],['progress',50,false],['get',['passport.v1'],false],
    ['progress',100,true],['game_ready']])
  assert.equal(await g.page.getAttribute('html','lang'),'en')
}
async function audio(g,muted,paused) {
  await g.page.waitForFunction(([m,p])=>{
    const tracks=[...document.querySelectorAll('audio')]
    return document.body.classList.contains('paused')===p && tracks.length===6 &&
      tracks.every(a=>a.muted===m && (!m || a.paused)) && (m || !tracks[0].paused && tracks[0].currentTime>0)
  },[muted,paused])
}
const profile=g=>g.page.evaluate(()=>JSON.parse(qa.initial['passport.v1']))
async function rewarded(g,id,outcome) {
  const before=await profile(g)
  await g.click(id)
  assert.deepEqual((await g.log()).at(-1),['showRewarded',id==='reroll'?'fate_reroll':'second_chance'])
  await g.emit('rewarded','opened')
  await audio(g,true,true)
  if(outcome==='rewarded') {
    await g.emit('rewarded','rewarded')
    assert.deepEqual(await profile(g),before)
  }
  await g.emit('rewarded',outcome==='failed'?'failed':'closed')
  await g.page.waitForFunction(()=>!document.querySelector('main').inert)
  await audio(g,false,false)
  if(outcome!=='rewarded') {
    assert.deepEqual(await profile(g),before)
    assert.match(await g.page.locator('.story>small').innerText(),/Video/)
    await check(g,id+' '+outcome)
  } else {
    await g.wait('main.life')
    const next=await profile(g)
    if(id==='reroll') {
      assert(next.rerolled && before.life.id!==next.life.id && before.life.name!==next.life.name)
    } else {
      assert(next.rescued && !next.checkpoint && next.life.id===before.life.id)
      assert.equal(next.life.age,before.checkpoint.age)
      assert.equal(next.life.health,Math.min(100,before.checkpoint.health+20))
      assert.equal(next.archive.length,0)
    }
    assert.equal(await g.button(id).count(),0)
    await check(g,id+' complete')
  }
}
async function runLife(g) {
  for(let i=0;i<90 && await g.page.locator('main.life').count();i++) {
    const id=await g.button('next').count()?'next':'pick0'
    const prior=await profile(g)
    await g.click(id)
    const next=await profile(g)
    assert(next.life.age>prior.life.age || next.life.trail.p.length>prior.life.trail.p.length)
    await check(g,'turn '+(i+1))
  }
  assert.equal((await profile(g)).life.mode,'result')
}
async function viewport(env,width,height,touch) {
  const g=await openGame(env,width,height,{touch,language:'fr',audio:false})
  const {page,click,wait,emit,button}=g
  await bootOrder(g)
  await check(g,'home',shot(g,'home'))
  await audio(g,true,false)
  await click('settings');await check(g,'settings')
  await click('music');await click('music');await click('back')
  await click('start');await wait('main.spin')
  await emit('audio',true);await audio(g,false,false)
  await emit('pause',true);await audio(g,true,true)
  const rotation=()=>page.locator('.atlas').evaluate(n=>n.style.transform)
  const angle=await rotation()
  await page.waitForTimeout(220)
  assert.equal(await rotation(),angle)
  assert((await g.log()).some(([k])=>k==='flush'))
  await emit('audio',false);await emit('pause',false);await audio(g,true,false)
  await emit('audio',true);await audio(g,false,false)
  await wait('main.life');await check(g,'birth',shot(g,'birth'))
  await page.evaluate(()=>{
    window.prevented=[]
    for(const k of ['contextmenu','keydown']) window.addEventListener(k,e=>prevented.push([e.key||e.type,e.defaultPrevented]))
  })
  await page.mouse.click(5,5,{button:'right'})
  await page.keyboard.press('ArrowDown');await page.keyboard.press('ArrowUp')
  assert.deepEqual(await page.evaluate(()=>prevented),[['contextmenu',true],['ArrowDown',true],['ArrowUp',true]])
  for(const event of ['early close','failed','rewarded'])await rewarded(g,'reroll',event)
  await click('next')
  await check(g,'first decision',shot(g,'decision'))
  await click('journal');await check(g,'journal');await click('back')
  await click('settings');await click('sound');await click('back')
  const before=await profile(g)
  assert(before.life.pending && !before.sound)
  await page.waitForFunction(()=>qa.initial['passport.v1'])
  assert.deepEqual(JSON.parse(g.storage['passport.v1']),before)
  const firstLog=await g.log()
  await g.boot(true);await bootOrder(g)
  assert.deepEqual(await profile(g),before)
  assert.equal(await page.locator('.story h2').innerText(),g.steps.find(s=>s.scene==='first decision').title)
  await check(g,'reload')
  await click('settings');await click('sound');await click('back')
  await emit('audio',true)
  await runLife(g)
  await check(g,'end',shot(g,'end'))
  await click('archive');await check(g,'past lives');await click('back')
  for(const event of ['early close','failed','rewarded']) await rewarded(g,'rescue',event)
  await runLife(g)
  assert.equal(await button('rescue').count(),0)
  await click('restart');await wait('main.life')
  await check(g,'new life')
  const log=await g.log()
  for(const key of ['level_started','level_completed','gameplay_started','gameplay_stopped','player_got_achievement'])
    assert(log.some(([k])=>k===key),key)
  const breaks=log.filter(([k])=>k==='showInterstitial').map(([,id])=>id)
  assert(breaks.includes('life_stage') && breaks.at(-1)==='life_end')
  const paused=log.filter(([k])=>k==='interstitial paused')
  assert.equal(breaks.length,paused.length)
  for(const row of paused)assert.deepEqual(row.slice(1),[true,true,true])
  await page.evaluate(()=>bridge.advertisement.isRewardedSupported=false)
  await button('reroll').waitFor({state:'detached'})
  await check(g,'unsupported')
  await page.evaluate(()=>bridge.advertisement.isRewardedSupported=true)
  await button('reroll').waitFor()
  await finish(g,'mouse/touch life cycle',{firstLog,breaks,reload:true})
}
async function unsupported(env) {
  const g=await openGame(env,390,844,{touch:true,rewarded:false,seed:2957461289})
  await g.click('start');await g.wait('main.life')
  assert.equal(await g.button('reroll').count(),0)
  await check(g,'unsupported birth')
  await runLife(g)
  assert.equal(await g.button('rescue').count(),0)
  assert(!/Watch ad/.test(await g.page.locator('main').innerText()))
  assert(!(await g.log()).some(([k])=>k==='showRewarded'))
  await finish(g,'no video support')
}

if(negative) {
  await withGame(async env=>{
    const g=await openGame(env,1280,720)
    const home=await check(g,'negative')
    assert.equal(home.view,'end','negative control expected end on first launch')
  })
} else {
  const child=spawnSync(process.execPath,[fileURLToPath(import.meta.url),'--negative-control'],{encoding:'utf8'})
  assert.equal(child.status,1,child.stderr)
  assert.match(child.stderr,/negative control expected end on first launch/)
  result.negativeControl={exit:child.status,assertion:'end instead of home'}
  process.stdout.write('Expected negative control exit 1\n')
  await withGame(async env=>{
    result.browser=env.browser.version()
    for(const args of [[1280,720,false],[1024,600,false],[390,844,true],[844,390,true]])await viewport(env,...args)
    await unsupported(env)
    if(sdkPath)await realSdk(env)
    result.realSdk=sdkPath?'passed':'skipped'
  })
  result.status='passed'
  json('qa/playgama-verify-report.json',result)
}
