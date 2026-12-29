import {platform as api} from './bridge.mjs'
import E from './generated/engine.cjs'
import I from './generated/translate.cjs'

boot()

async function boot() {
  const book = document.querySelector('#book')
  const {labels, tr, region} = I
  const audio = Object.fromEntries(['bgm','page','award','ending','spin','fate'].map(key=>{
    const player = new Audio(key==='bgm'?'bgm.mp3':'sfx-'+key+'.wav')
    player.loop = key==='bgm'
    player.volume = player.loop ? .41 : .63
    document.body.append(player)
    return [key,player]
  }))
  let music=true, sound=true, started=false, screen='home', panel='', life, archive=[], stamps=[]
  let elapsed=0, frame, previous, origin, rerolled=false, notice='', regionMode=false
  function play(a) { a.play().catch(()=>{}) }
  function syncAudio(muted) {
    for (const [key,a] of Object.entries(audio)) {
      a.muted = muted || !(key==='bgm'?music:sound)
      if (a.muted) a.pause()
      else if (key==='bgm' && started && a.paused) play(a)
    }
  }
  function cue(name) {
    const a = audio[name]
    if (a.muted || api.muted()) return
    a.currentTime=0
    play(a)
  }
  let checkpoint=null, rescued=false, busy=false
  api.onAudioMuteChange = syncAudio
  api.onPauseChange = pause => {
    book.inert = pause || busy
    document.body.classList.toggle('paused',pause)
    if (pause) { cancelAnimationFrame(frame); previous=null }
    else if (screen==='spin' && previous==null) animate()
  }
  await api.init()
  document.documentElement.lang=api.language
  const key='passport.v1'
  const saved=await api.load(key) || {}
  // Persist once per input. The engine's internal yearly checkpoints stay
  // in memory, and the archive stores compact summaries instead of 50 states.
  function restore(state) {
    E.bindStorage({getItem:k=>k===E.liveKey?JSON.stringify(state):null,setItem(){}})
    return E.load()
  }
  life=restore(saved.life)
  if(life?.mode==='result' && saved.checkpoint?.id===life.id) checkpoint=restore(saved.checkpoint)
  rescued=!!saved.rescued
  E.bindStorage({getItem:()=>null,setItem(){}})
  music=saved.music!==false
  sound=saved.sound!==false
  regionMode=!!saved.regionMode
  if (Array.isArray(saved.archive)) archive=saved.archive.filter(a=>a && a.name && a.title).slice(0,50)
  if (Array.isArray(saved.stamps)) stamps=saved.stamps.filter(s=>typeof s==='string')
  if (life) {
    origin=saved.origin || life.city
    rerolled=!!saved.rerolled
    screen=life.mode==='result'?'end':'life'
  }
  function save() {
    api.write(key,JSON.stringify({life,origin,music,sound,regionMode,archive,stamps,rerolled,checkpoint,rescued}))
  }
  const esc = text=>String(text).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
  const english = text=>esc(tr(text))
  const btn=(id,text,style='')=>`<button type="button" data-go="${id}" class="${style}">${text}</button>`
  const emblem='<span class="diamond">✦</span>'
  const top=(title,button)=>`<header><b>${emblem} ${title}</b>${button}</header>`
  const section = (title,content)=>`<section class="sheet"><article>${top(title,btn('back','Back'))}${content}</article></section>`
  const plate='<img alt="" class="atlas" src="atlas.svg">'
  const menu=()=>btn('archive','Past Lives')+btn('settings','Settings')
  const primary=(id,label)=>btn(id,label+'<span> →</span>','primary')
  const stage=()=>life.age<12?0:life.age<24?1:life.age<60?2:3
  const locationText=()=>esc(region(E.birthArea(life)))+' · '+esc(I.city(origin))
  const stats=['health','happiness','knowledge','relations']
  function passport() {
    const c=E.birthArea(life)
    const code=c.cn?'CN':c.id
    return `<section class="passport">
      ${top('Citizen Passport',btn('settings','Settings'))}
      <div class="identity"><div class="seal">${code}</div><div><h2>${english(life.name)}</h2>${locationText()}</div>
      <strong><small>Age</small>${life.age}</strong></div>
      <div class="tags">${[life.sex,E.traits[life.temper],E.incomes[life.quintile-1],life.job].map(v=>`<span>${english(v)}</span>`).join('')}</div>
      <div class="stats">${stats.map((s,i)=>`<div>${labels[i]}<b>${Math.round(life[s])}</b><i style="--v:${life[s]}%"></i></div>`).join('')}</div>
      <div class="journal">${top('Chronicle',btn('journal','Read all'))}<div class="log">${entries(life.history.slice(0,3))}</div></div>
      <nav>${btn('journal','Chronicle')}${btn('archive','Past Lives')}${btn('settings','Settings')}</nav>
    </section>`
  }
  function entries(list) {
    return list.map(h=>`<p><b>${life.year+h.age}</b><span>${english(h.text)}</span></p>`).join('')
  }
  function summary() {
    const m=E.summary(life)
    return {name:tr(life.name),region:region(m.born),age:life.age,title:tr(m.headline),year:life.year,cause:tr(m.cause)}
  }
  function story() {
    const end=screen==='end', d=life.pending
    const title=end?english(E.summary(life).headline):d?english(d.title):life.age?'A turning point':labels[4]
    const text=english(d?d.body:life.history[0].text)
    const choices=end?primary('restart','Start New Life')+
      (checkpoint && !rescued && api.canReward()?btn('rescue','Second Chance · Watch ad to return to age '+checkpoint.age):'')+`<nav>${btn('archive','Past Lives')}${btn('home','Home')}</nav>`:
      d?d.choices.map((o,i)=>btn('pick'+i,`<kbd>${i+1}</kbd><span>${english(o.label)}${o.hint?`<small>${english(o.hint)}</small>`:''}</span>`,'choice')).join(''):
      primary('next',life.age?labels[5]:labels[8])+(api.canReward() && !life.age && !rerolled?btn('reroll','Fate Reroll · Watch ad'):'')
    return `<section class="story"><div class="scene" style="background-image:url(stage-${end?3:stage()}.svg)"></div>
      <div class="chapter">${end?labels[9]:english(E.phase(life))} &nbsp; ✦ &nbsp; ${life.year+life.age}</div>
      <h2>${title}</h2><p>${text}</p>${notice?'<small>'+notice+'</small>':''}
      <div class="choices">${choices}</div></section>`
  }
  function overlay() {
    if(panel==='settings') return section('Settings',`<h2>Sound &amp; story</h2>
      ${btn('music',labels[10]+'<b>'+(music?'On':'Off')+'</b>')}
      ${btn('sound','Sound effects<b>'+(sound?'On':'Off')+'</b>')}
      ${btn('region','Next birthplace<b>'+(regionMode?'China':'World')+'</b>')}
      <p>${api.muted()?'Audio paused by the platform.':'Births are weighted by region. Data from World Bank WDI and regional statistics.'}</p>
      <nav>${btn('archive','Past Lives')}${life?btn('home',screen==='end'?'Home':'Save & exit'):''}</nav>`)
    if(panel==='journal') return section('Chronicle',`<div class="list log">${entries(life.history)}</div>`)
    return section('Past Lives',`<h2>${archive.length} remembered</h2>
      <p>${stamps.length?'Milestones · '+esc(stamps.join(' · ')):labels[11]}</p>
      <div class="list">${archive.map(a=>`<div class="record"><b>${esc(a.name)} · ${esc(a.region)}</b><span>Age ${esc(a.age)} · ${esc(a.cause)}</span><em>${esc(a.title)}</em></div>`).join('')}</div>`)
  }
  function render(focus) {
    const view=panel||screen
    book.className=view
    book.innerHTML=panel?overlay():screen==='home'?`<section class="sky">${plate}</section><section class="cover">
      <div class="ornament">✦</div><h1><span>1/80:</span> Life Simulator</h1>
      <div class="ornament">◆</div>${primary('start',life?.mode==='life'?'Continue this life':'Live a Life')}<nav>${menu()}</nav></section>`:
      screen==='spin'?`<section class="sky">${plate}<h2>${labels[7]}</h2></section>`:passport()+story()
    api.setGameplay(!panel && (screen==='spin'||screen==='life'))
    if (focus) book.querySelector('[data-go="'+focus+'"]')?.focus({preventScroll:true})
  }
  function animate() {
    previous=performance.now()
    function tick(now) {
      if(api.blocked()||screen!=='spin') return
      elapsed+=Math.max(0,Math.min(50,now-previous))
      previous=now
      const p=Math.min(1,elapsed/1350)
      book.querySelector('.atlas').style.transform=`rotate(${720*(1-(1-p)**3)}deg)`
      if (p<1) frame=requestAnimationFrame(tick)
      else { screen='life'; previous=null; render(); startStage(); cue('fate') }
    }
    frame=requestAnimationFrame(tick)
  }
  const world=()=>life.cn?'china':'world'
  const startStage=()=>api.levelStarted(world(),stage()+1)
  async function showAd(type,id) {
    busy=book.inert=true
    try { return await api[type](id) }
    finally { busy=false; book.inert=api.paused() }
  }
  function birth(reward=false) {
    checkpoint=null
    rescued=false
    rerolled=reward
    life=E.newPerson({mode:regionMode?'china':'world'})
    life.mode='life'
    origin=life.city
    elapsed=0
    screen='spin'
    save(); render(); cue('spin')
    if(!api.paused()) animate()
  }
  async function advance(pick) {
    const before=stage()
    const prior=rescued?null:JSON.parse(JSON.stringify(life))
    if (life.pending) {
      if (!life.pending.choices[pick]) return
      E.choose(life,pick)
    }
    E.nextDecision(life)
    if (life.mode==='result') {
      screen='end'
      checkpoint=prior
      api.levelCompleted(world(),before+1)
      archive=[summary(),...archive].slice(0,50)
      const medal=life.age>=100?'Centenarian':life.age>=90?'Nine decades':life.grandchildren>=5?'Five grandchildren':null
      if (medal && !stamps.includes(medal)) {
        stamps.push(medal)
        api.achievement()
        cue('award')
      } else cue('ending')
    } else if(stage()!==before) {
      api.levelCompleted(world(),before+1)
      if(before===0 && !stamps.includes('Growing up')) {
        stamps.push('Growing up')
        api.achievement()
      }
      save()
      await showAd('interstitial','life_stage')
      startStage()
      cue('page')
    } else cue(life.pending?'fate':'page')
    save()
    render()
  }
  let lastAction=-Infinity
  async function act(id) {
    if(!id || busy || api.blocked() || screen==='spin') return
    const decision=id==='next'||id.startsWith('pick')
    if(decision && performance.now()-lastAction<130) return
    if(decision) lastAction=performance.now()
    started=true
    syncAudio(api.muted())
    notice=''
    if(decision && !panel && screen==='life') return advance(Number(id.slice(4)))
    if(id==='start' && !life) {
      if(archive.length) await showAd('interstitial','life_end')
      return birth()
    }
    if(id==='start') screen='life'
    if(id==='reroll' && screen==='life' && !rerolled && !life.age) {
      if(await showAd('reward','fate_reroll')) {
        api.levelFailed(world(),stage()+1)
        return birth(true)
      }
      notice='Video unavailable. Your birth has not changed.'
    }
    if(id==='restart' && screen==='end') {
      await showAd('interstitial','life_end')
      return birth()
    }
    if(id==='rescue' && checkpoint && !rescued && screen==='end') {
      if(await showAd('reward','second_chance')) {
        // Roll back the provisional ending once. Replaying a deterministic
        // fatal draw unchanged would waste the player's reward.
        life=checkpoint
        checkpoint=null
        rescued=true
        archive.shift()
        life.health=E.clamp(life.health+20)
        E.random(life)
        screen='life'
        notice='Second chance used. Your health has improved.'
        startStage()
      } else notice='Video incomplete. No changes made.'
    }
    if(id==='home') {
      if(life?.mode==='result') { life=null; checkpoint=null }
      panel=''; screen='home'
    }
    if(['archive','journal','settings'].includes(id)) panel=id
    if(id==='back') panel=''
    if(id==='music') music=!music
    if(id==='sound') sound=!sound
    if(id==='region') regionMode=!regionMode
    syncAudio(api.muted())
    save()
    render(panel==='settings'?id:null)
    cue('page')
  }
  book.addEventListener('click',ev=>act(ev.target.closest('button')?.dataset.go))
  document.addEventListener('keydown',e=>{
    if (e.ctrlKey||e.altKey||e.metaKey) return
    if ((e.key===' ' || e.key.startsWith('Arrow')) && screen==='life' && !panel || e.repeat && ['Enter',' '].includes(e.key)) e.preventDefault()
    if (e.repeat) return
    if (e.key==='Escape' && screen!=='spin') return act(panel?'back':'settings')
    if (panel || screen!=='life') return
    if (/^[1-4]$/.test(e.key)) act(book.querySelector('[data-go="pick'+(Number(e.key)-1)+'"]')?.dataset.go)
    if (e.key===' ' && !life.pending) act('next')
  })
  await Promise.all(['atlas.svg',...[0,1,2,3].map(i=>'stage-'+i+'.svg')].map(src=>{
    const img=new Image()
    img.src=src
    return img.decode().catch(()=>{})
  }))
  syncAudio(api.muted())
  render()
  requestAnimationFrame(()=>requestAnimationFrame(()=>{
    api.ready()
    if(screen==='life') startStage()
    document.documentElement.dataset.ready='true'
  }))
  // Some hosts change video support after initialization.
  let supported=api.canReward()
  setInterval(()=>{
    if(api.blocked() || busy || supported===api.canReward()) return
    supported=api.canReward()
    if(!panel && (screen==='end'||screen==='life'&&!life.age)) render()
  },500)
}
