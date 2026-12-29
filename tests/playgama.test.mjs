import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createRequire,registerHooks} from 'node:module'
import {read,configName,validateConfig,cjk} from '../tools/playgama_common.mjs'
import {compileCatalog} from '../tools/playgama_catalog.mjs'
import {createPlaygamaPlatform,mapPlatformLanguage} from '../playgama/bridge.mjs'

test('Bridge v2 strict keys, types, nested properties, orientations and placement references',()=>{
  const config=JSON.parse(read('playgama/'+configName))
  validateConfig(config)
  for(const edit of [
    c=>c.$schema='v1',c=>c.unknown=true,c=>c.advertisement.foo=true,
    c=>c.device.supportedOrientations.push('auto'),c=>c.device.foo=1,
    c=>c.sendAnalyticsEvents='true',c=>c.advertisement.minimumDelayBetweenInterstitial='60',
    c=>delete c.advertisement.rewarded,c=>c.advertisement.rewarded.preloadOnStart=true,
    c=>c.advertisement.interstitial.placementFallback='unknown',
    c=>c.advertisement.rewarded.placements[1].id='fate_reroll',
    c=>c.advertisement.rewarded.placements[0].extra=1,
    c=>delete c.advertisement.interstitial.placements[0].id,
    c=>c.advertisement.interstitial.placements=null,
    c=>c.advertisement.interstitial.disable=1
  ]) {
    const bad=structuredClone(config)
    edit(bad)
    assert.throws(()=>validateConfig(bad))
  }
})

function fixture({audio=true,pause=false}={}) {
  const win=new EventTarget(),doc=win.document=new EventTarget()
  const calls=[],listeners={},on=(k,f)=>listeners[k]=f
  const emit=(k,v)=>listeners[k+'_state_changed'](v)
  const sdk={
    initialize(){calls.push('init')},
    setGameLoadingProgress:n=>calls.push(n),
    platform:{language:'fr',isAudioEnabled:audio,isPaused:pause,on,sendMessage:(...a)=>calls.push(a)},
    advertisement:{on,isRewardedSupported:true,isInterstitialSupported:true,
      showRewarded:k=>calls.push(k),showInterstitial:k=>calls.push(k)},
    storage:{get:(...a)=>{calls.push(a);return ['{"age":5}']},set:(...a)=>calls.push(a),flush:()=>calls.push('flush')}
  }
  const api=createPlaygamaPlatform(()=>sdk,win)
  return {api,calls,sdk,emit,win,doc}
}

test('English fallback, boot once, raw storage, write dedup and retry, pagehide flush',async()=>{
  const {api,calls,sdk,win,doc}=fixture()
  await Promise.all([api.init(),api.init()])
  for(const lang of ['en','ru','zh-CN',null]) assert.equal(mapPlatformLanguage(lang),'en')
  assert.equal(api.language,'en')
  assert.deepEqual(await api.load('life'),{age:5})
  api.setGameplay(true)
  api.ready();api.ready()
  await api.write('life','{}')
  await api.write('life','{}')
  win.dispatchEvent(new Event('pagehide'))
  assert.deepEqual(calls,['init',50,[['life'],false],100,['game_ready'],['gameplay_started'],['life','{}'],'flush'])
  assert.equal(doc.dispatchEvent(new Event('contextmenu',{cancelable:true})),false)
  const original=sdk.storage.set
  sdk.storage.set=()=>Promise.reject(Error('offline'))
  await api.write('life','1')
  sdk.storage.set=original
  await api.write('life','1')
  assert.deepEqual(calls.at(-1),['life','1'])
  assert.doesNotMatch(read('playgama/bridge.mjs')+read('playgama/main.js'),/localStorage|sessionStorage|document\.cookie/)
})

test('initial and live platform, focus, visibility and opened ad state aggregate',async()=>{
  const {api,calls,emit,win,doc}=fixture({audio:false,pause:true})
  await api.init()
  api.ready();api.setGameplay(true)
  assert(api.paused() && api.muted())
  assert.equal(await api.reward(),false)
  emit('pause',false)
  assert(!api.paused() && api.muted())
  emit('audio',true)
  const ad=api.interstitial()
  emit('interstitial','opened')
  assert(api.paused() && api.muted())
  emit('pause',true)
  emit('interstitial','closed')
  assert(await ad)
  win.dispatchEvent(new Event('blur'))
  emit('pause',false)
  doc.hidden=true
  doc.dispatchEvent(new Event('visibilitychange'))
  win.dispatchEvent(new Event('focus'))
  assert(api.paused())
  doc.hidden=false
  doc.dispatchEvent(new Event('visibilitychange'))
  assert(!api.paused() && !api.muted())
  assert.equal(calls.filter(x=>x[0]==='gameplay_started').length,2)
  assert(calls.includes('flush'))
})

test('both ads gated, no reentry, independent loading and opened timeouts',async t=>{
  t.mock.timers.enable({apis:['setTimeout']})
  const {api,emit,calls,sdk}=fixture()
  await api.init()
  assert.equal(await api.interstitial(),false)
  assert.equal(await api.reward(),false)
  api.ready()
  const first=api.interstitial()
  assert.equal(await api.reward(),false)
  assert.equal(await api.interstitial(),false)
  assert.equal(calls.filter(k=>k==='life_stage').length,1)
  t.mock.timers.tick(8001)
  assert.equal(await first,false)
  const next=api.reward()
  emit('rewarded','opened')
  t.mock.timers.tick(10001)
  assert(api.blocked())
  t.mock.timers.tick(80000)
  assert.equal(await next,false)
  assert(!api.blocked())
  sdk.advertisement.isRewardedSupported=false
  assert(!api.canReward())
  assert.equal(await api.reward(),false)
  sdk.advertisement.showInterstitial=()=>{throw Error('sdk')}
  assert.equal(await api.interstitial(),false)
  assert(!api.blocked())
})

test('only rewarded before closed grants a single reward',async()=>{
  const {api,emit}=fixture()
  await api.init();api.ready()
  for(const [events,ok] of [[['closed','rewarded'],false],[['failed'],false],[['rewarded','failed'],false],[['rewarded','closed','closed'],true]]) {
    const result=api.reward('second_chance')
    emit('rewarded','opened')
    emit('interstitial','closed')
    assert(api.blocked())
    for(const e of events) emit('rewarded',e)
    assert.equal(await result,ok)
    assert(!api.blocked())
  }
})

test('unavailable SDK still allows offline play without writing browser storage',async()=>{
  const api=createPlaygamaPlatform(()=>null)
  await api.init()
  api.ready()
  assert(!api.blocked() && !api.canReward())
  assert.equal(await api.load('life'),null)
  assert.equal(await api.interstitial(),false)
})

test('English simulation matches original choices, numbers and endings across all 211 regions',()=>{
  const report=compileCatalog('playgama/generated')
  assert.deepEqual(report.counts,[282,463,419,211])
  const require=createRequire(import.meta.url)
  const E=require('../playgama/generated/engine.cjs'),I=require('../playgama/generated/translate.cjs')
  const D=require('../delivery/Data.js')
  const hook=registerHooks({resolve(id,ctx,next) {
    if(id==='./Data.js' && ctx.parentURL.endsWith('/assets/scripts/Engine.js'))
      return {url:new URL('../delivery/Data.js',import.meta.url).href,shortCircuit:true}
    return next(id,ctx)
  }})
  const ref=require('../assets/scripts/Engine.js')
  hook.deregister()
  const empty={getItem:()=>null,setItem(){}}
  ref.bindStorage(empty);E.bindStorage(empty)
  const missing=new Set()
  function check(...fields) {
    for(const field of fields) {
      if(!field)continue
      const t=I.tr(field)
      if(!t || cjk.test(t) || /_[a-z_]{6}\d\d|undefined|NaN|\{\d+\}/.test(t)) missing.add(t)
    }
  }
  const pool=[...D.countries,...D.china]
  const translated=require('../playgama/generated/data.json')
  const regions=[...translated.countries,...translated.china]
  const regionIds=new Map(pool.map((c,i)=>[c.id,regions[i].id]))
  assert.equal(pool.length,211)
  for(const [i,c] of pool.entries()) {
    const opt={seed:Math.imul(i+1,2654435761)>>>0,mode:c.cn?'china':'world',country:c.id,theme:i%E.themes.length}
    const a=E.newPerson({...opt,country:regionIds.get(c.id)}), b=ref.newPerson(opt)
    a.mode=b.mode='life'
    check(a.name,a.city,a.sex,E.traits[a.temper],E.incomes[a.quintile-1])
    for(let j=0;j<400 && a.mode==='life';j++) {
      E.nextDecision(a);ref.nextDecision(b)
      const sample=s=>[regionIds.get(s.country)??s.country,s.seed,s.mode,s.age,s.pending?.id,s.health,s.happiness,s.knowledge,s.relations,s.assets,s.children,s.jobKind]
      assert.deepEqual(sample(a),sample(b),c.id)
      check(a.job,E.phase(a))
      if(a.pending) {
        const d=a.pending
        check(d.title,d.body,...d.choices.flatMap(o=>[o.label,o.hint]))
        const idx=(a.seed>>>5)%d.choices.length
        E.choose(a,idx);ref.choose(b,idx)
      }
    }
    assert.equal(a.mode,'result')
    check(...a.history.map(h=>h.text),a.cause,E.summary(a).headline)
  }
  assert.deepEqual([...missing].slice(0,10),[])
})
