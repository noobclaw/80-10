import test from 'node:test'
import assert from 'node:assert/strict'
import {allowed} from '../crazygames/sitelock-crazygames.js'

test('release rejects clones and loopback, QA allows only explicit local hosts', () => {
  assert.equal(allowed('evil-clone.example'), process.env.RED === 'host')
  for (const host of ['crazygames.com','games.crazygames.com','a.games.crazygames.com','TESTGAME.game-files.crazygames.com'])
    assert.equal(allowed(host), true)
  for (const host of [null, '',0,'evilcrazygames.com','crazygames.com.evil.net','a..crazygames.com','foo@bar.crazygames.com','evil-mirror.com'])
    assert.equal(allowed(host,true), false)
  for (const host of ['127.0.0.1','localhost']) {
    assert.equal(allowed(host), false)
    assert.equal(allowed(host,true), true)
  }
})

import {createRequire, registerHooks} from 'node:module'
import {compileCatalog,encode} from '../tools/crazygames_catalog.mjs'
import {cjk} from '../tools/crazygames_common.mjs'
const require = createRequire(import.meta.url)
const report = compileCatalog()
const E = require('../crazygames/generated/engine.cjs')
const {tr,region,city,t,labels} = require('../crazygames/generated/translate.cjs')
const {catalog,regions,...proper} = require('../crazygames/generated/english.json')
const D = require('../delivery/Data.js')
const original = registerHooks({resolve(id,ctx,next) {
  if (id==='./Data.js' && ctx.parentURL.endsWith('/assets/scripts/Engine.js'))
    return {url:new URL('../delivery/Data.js', import.meta.url).href,shortCircuit:true}
  return next(id,ctx)
}})
const reference = require('../assets/scripts/Engine.js')
original.deregister()

test('whole English catalog, regions, proper names and all memory slots resolve',()=>{
  assert.deepEqual(report.counts,[282,463,419,211])
  assert.equal(labels.every(Boolean),true)
  for(const k of Object.keys(catalog)) assert.doesNotMatch(t(k,[1,2,3,4,5]),/Q_|[一-鿿]|[{}]/)
  for(const group of Object.values(proper)) for(const name of Object.values(group)) assert.doesNotMatch(name,cjk)
  for(const [id,english] of Object.entries(regions)) assert.equal(region(id),english)
  for(const x of Object.keys(proper.cities)) assert.equal(city(x),proper.cities[x])
  assert.equal(tr(encode('菲律宾马尼拉')), 'Philippines · Manila')
  assert.equal(tr(encode('巴西萨尔瓦多')), 'Brazil · Salvador')
  assert.equal(tr(encode('五岁的你，最离不开的是什么？')), 'At five, what do you need most?')
})
function checkLives(stratified) {
  const pool = [...D.countries,...D.china], visited = new Set(), decisions = new Set(), endings = new Set(), missing = new Set()
  let strings=0, lives=0, picks=0
  function inspect(x) {
    if(typeof x==='string' && x) {
      const text = tr(x)
      if(!text || cjk.test(text) || /Q_|undefined|NaN|\{\w+\}/.test(text)) missing.add(text.replace(/Q_([0-9a-z]{3})/g,(_,s)=>String.fromCharCode(parseInt(s,36)+0x4e00)))
      strings++
    } else if(x && typeof x==='object') Object.values(x).forEach(inspect)
  }
  inspect([E.traits,E.incomes,E.focusLabels,E.focusHints,E.themes])
  const empty = {getItem:()=>null,setItem:()=>{}}
  reference.bindStorage(empty); E.bindStorage(empty)
  for(let i=0;i<500;i++){
    const c=stratified?pool[i]:undefined
    // Include a naturally occurring conflict ending in the regional sample.
    // The remaining 289 births use the engine's unmodified weighted draw.
    const seed=c?.id==='PSE'?2915367602:Math.imul(i+(stratified?1:501),2654435761)>>>0
    const opt={seed,mode:c?.cn||(!c&&i%4===1)?'china':'world',country:c?.id,theme:stratified?i%E.themes.length:undefined}
    const s=E.newPerson({...opt,country:c&&encode(c.id)}), b=reference.newPerson(opt)
    assert.equal(s.country,encode(b.country))
    visited.add(s.country)
    inspect([s.name,s.job,s.sex,s.city,E.traits[s.temper],E.incomes[s.quintile-1],s.history[0].text])
    s.mode=b.mode='life'
    for(let j=0;j<400 && s.mode==='life';j++){
      E.nextDecision(s);reference.nextDecision(b)
      assert.equal(s.pending?.id,b.pending?.id)
      assert.equal(s.seed,b.seed)
      assert.equal(s.age,b.age)
      inspect([E.phase(s),s.job,s.name,s.city])
      if(s.pending){
        const d=s.pending
        decisions.add(d.id.replace(/\d+$/,''))
        inspect([d.title,d.body,d.choices.map(o=>[o.label,o.hint])])
        const pick=(s.seed>>>5)%d.choices.length
        E.choose(s,pick);reference.choose(b,pick);picks++
      }
    }
    assert.equal(s.mode,'result')
    assert.equal(b.mode,'result')
    const snapshot=({id,...state})=>JSON.stringify(state)
    assert.equal(snapshot(s)===encode(snapshot(b)),true,'state diverged at seed '+opt.seed)
    const m=E.memorial(s), bio=E.biography(s)
    inspect([s.history.map(h=>h.text),s.cause,s.peers.map(p=>[p.name,p.country,p.note]),bio.summary.headline,bio.lines,bio.compare,bio.paragraphs,m.things,m.colour,m.album.map(a=>a.caption)])
    endings.add(tr(s.cause));lives++
  }
  console.info({stratified,lives,regions:visited.size,decisions:decisions.size,picks,causes:endings.size,strings,missing:missing.size,examples:[...missing].slice(0,16)})
  assert.equal(lives,500)
  assert.equal(missing.size,0)
  return {visited,decisions,endings}
}

test('500 random births with default rules preserve the original simulation and emit English',()=>{
  const {visited}=checkLives(false)
  assert.ok(visited.size>1)
})
test('500 stratified lives cover every region, decision family and cause of death',()=>{
  const {visited,decisions,endings}=checkLives(true)
  assert.equal(visited.size,211)
  assert.equal(decisions.size,39)
  assert.equal(endings.size,24)
  assert.ok(endings.has('War'))
})

import {bridge} from '../crazygames/crazygames-adapter.js'
function fixture({basic=false,search='',platform=false}={}) {
  const calls=[],updates=[],callbacks=[],listeners={},data=new Map(),local=new Map()
  function storage(map) {
    return {getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)}
  }
  const game={settings:{muteAudio:platform},addSettingsChangeListener:fn=>listeners.settings=fn}
  for(const name of ['gameplayStart','gameplayStop','loadingStart','loadingStop','happytime']) game[name]=()=>calls.push(name)
  const sdk={async init(){calls.push('init')},game,data:storage(data),
    ad:{requestAd(type,cb){calls.push(type);callbacks.push(cb)}}}
  const on=(event,fn)=>listeners[event]=fn
  const env={document:{hidden:false,addEventListener:on},addEventListener:on,CrazyGames:{SDK:sdk},location:{search},localStorage:storage(local)}
  return {api:bridge(env,(...args)=>updates.push(args),basic),listeners,env,sdk,calls,updates,callbacks,data,local}
}

test('lifecycle deduplicates notifications and overlapping pauses, mute setting survives focus',async()=>{
  const {api,listeners,env,calls}=fixture({platform:true})
  await api.init(); api.ready();api.play(true);api.play(true)
  assert.equal(api.muted(),true)
  assert.deepEqual(calls,['init','loadingStart','loadingStop','gameplayStart'])
  listeners.settings({muteAudio:false})
  assert.equal(api.muted(),false)
  env.document.hidden=true;listeners.visibilitychange();listeners.blur()
  assert.equal(api.blocked(),true)
  env.document.hidden=false;listeners.visibilitychange()
  assert.equal(api.blocked(),true)
  listeners.settings({muteAudio:true});listeners.focus()
  assert.equal(api.blocked(),false)
  assert.equal(api.muted(),true)
  api.play(false);api.play(false);api.celebrate()
  assert.deepEqual(calls.slice(4),['gameplayStop','gameplayStart','gameplayStop','happytime'])
})

test('URL mute overrides platform unmute and SDK init failure still permits play',async()=>{
  const {api,listeners}=fixture({search:'?muteAudio=true'})
  await api.init()
  listeners.settings({muteAudio:false})
  assert.equal(api.muted(),true)
  const broken=fixture()
  broken.sdk.init=async()=>{throw Error('blocked')}
  await broken.api.init()
  broken.api.play(true)
  assert.equal(broken.api.blocked(),false)
  assert.equal(await broken.api.ad('rewarded','reroll'),false)
  assert.deepEqual(broken.calls,[])
})

test('cloud priority, empty value, disabled data module and denied local storage',async()=>{
  const {api,sdk,env,data,local}=fixture()
  await api.init()
  assert.equal(api.getItem('key'),null)
  api.setItem('key','')
  assert.equal(data.get('key'),'')
  assert.equal(local.has('key'),false)
  local.set('key','stale')
  assert.equal(api.getItem('key'),'')
  api.removeItem('key')
  assert.equal(api.getItem('key'),null)
  Object.defineProperty(sdk,'data',{get(){throw Error('dataModuleDisabled')}})
  api.setItem('key','fallback')
  assert.equal(local.get('key'),'fallback')
  assert.equal(api.getItem('key'),'fallback')
  Object.defineProperty(env,'localStorage',{get(){throw new DOMException('denied','SecurityError')}})
  api.setItem('key','session')
  assert.equal(api.getItem('key'),'session')
  api.removeItem('key')
  assert.equal(api.getItem('key'),null)
})

test('Full reroll settles once on finish, never on error, midgame only on rebirth', async()=>{
  const {api,callbacks,calls,updates,listeners}=fixture()
  await api.init();api.play(true)
  for(const invalid of ['menu','settings','pause','',null]) assert.equal(await api.ad('midgame',invalid),false)
  const pending=api.ad('rewarded','reroll')
  callbacks[0].adStarted()
  assert.deepEqual(updates.at(-1),[true,true,true])
  assert.equal(await api.ad('rewarded','reroll'),false)
  assert.equal(callbacks.length,1)
  callbacks[0].adFinished();callbacks[0].adFinished();callbacks[0].adError()
  assert.equal(await pending,true)
  assert.deepEqual(updates.at(-1),[false,false,false])
  const fail=api.ad('rewarded','reroll')
  callbacks[1].adStarted();callbacks[1].adError();callbacks[1].adFinished()
  assert.equal(await fail,false)
  assert.equal(api.blocked(),false)
  api.play(false)
  const mid=api.ad('midgame','rebirth')
  callbacks[2].adStarted();listeners.blur();callbacks[2].adError()
  assert.equal(await mid,false)
  assert.equal(api.muted(),true)
  listeners.focus()
  assert.equal(api.muted(),false)
  assert.deepEqual(calls.filter(x=>['rewarded','midgame'].includes(x)),['rewarded','rewarded','midgame'])
  assert.equal(calls.filter(x=>x==='gameplayStart').length,3)
})

test('Basic suppresses both ad types including otherwise valid breakpoints',async()=>{
  const {api,callbacks}=fixture({basic:true})
  await api.init()
  assert.equal(await api.ad('midgame','rebirth'),false)
  assert.equal(await api.ad('rewarded','reroll'),false)
  assert.deepEqual(callbacks,[])
  assert.equal(api.blocked(),false)
})
test('invalid choice and age bounds do not advance a pending year, invalid saves rejected',()=>{
  const s=E.newPerson({seed:712321,quintile:6,year:2101})
  assert.equal(s.year,2026)
  assert.equal(s.opt.quintile,null)
  assert.equal(E.clamp(-1),0)
  assert.equal(E.clamp(101),100)
  s.mode='life'
  while(!s.pending && s.mode==='life') E.nextDecision(s)
  assert.ok(s.pending)
  const before=JSON.stringify(s)
  E.choose(s,-1);E.choose(s,s.pending.choices.length);E.advance(s,60000)
  assert.equal(JSON.stringify(s),before)
  for(const raw of ['null','{','[]','',JSON.stringify({...s,age:131})]) {
    E.bindStorage({getItem:()=>raw})
    assert.equal(E.load(),null)
  }
})
