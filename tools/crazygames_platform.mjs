import assert from 'node:assert/strict'
import {performance} from 'node:perf_hooks'
import {turn} from './crazygames_browser.mjs'
import {visibility} from './crazygames_visibility.mjs'

const silent=page=>page.evaluate(()=>[...document.querySelectorAll('audio')].filter(a=>a.muted && a.paused).length)
const soundOn=page=>page.waitForFunction(()=>{const a=document.querySelector('audio');return a&&!a.muted&&!a.paused&&a.currentTime>0})
async function release(rig,block) {
  const host=block?'https://crazygames.com/':'https://testgame.game-files.crazygames.com/'
  const r=await rig.open({target:'basic',host,deny:!block,block,query:''})
  const {page,calls,click,view,errors,expected}=r
  await view('home')
  const storage=await page.evaluate(()=>{
    try{ return typeof localStorage }catch(e){return e.name}
  })
  assert.equal(storage,block?'object':'SecurityError')
  assert.equal(await page.evaluate(()=>typeof window.render_game_to_text),'undefined')
  await click('start');await view('life')
  const name=await page.locator('.identity h2').innerText()
  assert.equal(await page.locator('[data-go=reroll]').count(),0)
  await turn(r)
  const content=await page.locator('main').innerText()
  await page.reload()
  await page.locator('main.life,main.end').waitFor()
  assert.equal(await page.locator('.identity h2').innerText(),name)
  assert.equal(await page.locator('main').innerText(),content)
  if(block) {
    assert.deepEqual(calls,[])
    assert.ok(expected.some(msg=>msg.includes('ERR_BLOCKED_BY_CLIENT')))
  } else {
    assert.deepEqual(calls.slice(0,4),['init','loadingStart','get','loadingStop'])
    assert.equal(r.cloud.size,1)
    assert.ok(calls.includes('gameplayStart') && calls.includes('set'))
  }
  assert.deepEqual(errors,[])
  await r.context.close()
  return {host,storage,block,expectedBrowserDiagnostics:expected,calls,errors,persistence:true}
}
async function muted(rig) {
  const r=await rig.open({query:'muteAudio=true&useLocalSdk=true'})
  const {page,click,view,observation,calls}=r
  await view('home')
  await click('start')
  await view('spin')
  assert.equal(await silent(page),6)
  await page.waitForFunction(()=>document.querySelector('main.life')!==null)
  await click('settings')
  for(const k of ['music','music','sound','sound']) {
    await click(k)
    assert.equal(await silent(page),6)
    assert.equal((await observation()).muted,true)
  }
  await click('back')
  await turn(r)
  assert.equal(await silent(page),6)
  assert.deepEqual(calls.filter(s=>s.startsWith('gameplay')).slice(0,3),['gameplayStart','gameplayStop','gameplayStart'])
  await r.context.close()
  assert.deepEqual(r.errors,[])
  return {silentChannels:6,errors:r.errors,calls}
}
async function timing(rig,hz) {
  const r=await rig.open({hz})
  const {page,click,view,observation}=r
  await view('home')
  const start=performance.now()
  await click('start')
  await page.waitForFunction(()=>document.querySelector('main.life')!==null)
  const wall=performance.now()-start
  const spin=(await observation()).spinMs
  assert.ok(spin>=1350 && spin<=1401, String(spin))
  const transition=await page.evaluate(()=>document.querySelector('.story h2').getAnimations()[0]?.effect.getTiming().duration)
  assert.equal(transition,220)
  const frameMs=await page.evaluate(async()=>{
    const frame=()=>new Promise(ok=>requestAnimationFrame(ok))
    const first=await frame()
    for(let i=0;i<29;i++)await frame()
    return ((await frame())-first)/30
  })
  assert.deepEqual(r.errors,[])
  await r.context.close()
  return {hz,frameMs,spin,wall,transition,errors:r.errors}
}
async function advertising(rig) {
  const r=await rig.open({target:'full-qa',ads:['adError','adFinished','adError','adFinished']})
  const {page,calls,click,view,errors}=r
  await view('home')
  await click('settings');await click('back')
  assert.equal(calls.includes('midgame'),false)
  assert.equal(await page.evaluate(()=>typeof window.render_game_to_text),'undefined')
  await click('start');await view('life');await soundOn(page)
  const passport=await page.locator('.identity').innerText()
  const count=name=>calls.filter(c=>c===name).length
  async function lock() {
    await page.locator('main[inert]').waitFor()
    assert.equal(await silent(page),6)
    await page.keyboard.press('Space')
    await page.locator('main[inert]').waitFor({state:'detached'})
  }
  await click('reroll')
  await click('reroll')
  await lock()
  await page.getByText('Video unavailable.',{exact:false}).waitFor()
  assert.equal(await page.locator('.identity').innerText(),passport)
  assert.equal(count('rewarded'),1)
  await soundOn(page)
  await click('reroll');await lock()
  await view('spin');await view('life')
  assert.equal(await page.locator('[data-go=reroll]').count(),0)
  assert.equal(count('rewarded'),2)
  assert.equal(count('midgame'),0)
  for(let j=0;j<2;j++){
    for(let i=0;i<400&&await page.locator('main.life').count();i++) await turn(r,i)
    await view('end')
    await click('settings');await click('back')
    assert.equal(count('midgame'),j)
    await click('restart');await lock()
    await view('spin');await view('life');await soundOn(page)
    assert.equal(count('midgame'),j+1)
    assert.equal(await page.locator('[data-go=next]').count(),1)
  }
  assert.deepEqual(errors,[])
  await r.context.close()
  return {calls,errors,ads:['rewarded error','rewarded finish twice','midgame error','midgame finish twice']}
}
export async function sandboxTest(rig) {
  const host='https://testgame.game-files.crazygames.com/'
  const r=await rig.open({target:'basic',host,sandbox:true,query:''})
  try {
    const frame=r.page.frame({url:host})
    await frame.locator('main.home').waitFor()
    const storage=await frame.evaluate(()=>{try{return typeof localStorage}catch(e){return e.name}})
    assert.equal(storage,'SecurityError')
    await frame.locator('[data-go=start]').click()
    await frame.locator('main.life').waitFor()
    await frame.locator('[data-go=next]').click()
    await frame.locator('main.end,.choice,[data-go=next]').first().waitFor()
    const age=await frame.locator('.identity strong').innerText()
    assert.match(age,/[1-9]/)
    assert.deepEqual(r.errors,[])
    assert.equal(r.cloud.size,1)
    return {sandbox:'allow-scripts',storage,age,errors:r.errors,calls:r.calls}
  } finally {await r.context.close()}
}
export async function platform(rig) {
  const sandboxedFrame=await sandboxTest(rig)
  const visibilityCheck=await visibility(rig)
  const releases=[await release(rig,false),await release(rig,true)]
  const mute=await muted(rig)
  const rates=[await timing(rig,60),await timing(rig,144)]
  assert.ok(rates[0].frameMs>1.6*rates[1].frameMs)
  assert.ok(Math.abs(rates[0].spin-rates[1].spin)<50)
  assert.ok(Math.abs(rates[0].wall-rates[1].wall)<180)
  const full=await advertising(rig)
  return {sandboxedFrame,visibility:visibilityCheck,releases,mute,rates,full}
}
