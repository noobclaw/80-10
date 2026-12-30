import * as E from '../core/Engine.js'
import D from '../core/Data.js'
import { attrs, trait, odds } from '../book.js'
import { page, panel, ink, red, teal, soft, cream, line } from '../paper.js'
import { mapLayer } from '../art.js'

const totals=[D.countries,D.china].map(list=>list.reduce((sum,c)=>sum+c.b,0))

// A major life event may pause the book without offering any choices.
// Leave every queued decision (including those in the same year) to the player.
function nextChoice(store,index){
  const s=store.person
  store.advance(index)
  while(s.mode==='life' && !s.pending)store.advance()
}

// A newborn can die before the first question. Check that short stretch on
// a copy, so a discarded start never earns a second draw or a memorial.
function openLife(store){
  const born=store.person
  for(let attempt=0;attempt<16;attempt++){
    const candidate=attempt===0?born:E.newPerson({
      mode:born.game,country:born.country,quintile:born.quintile,duration:born.duration,
      seed:(born.seed0+attempt*2654435761)>>>0
    })
    const probe=JSON.parse(JSON.stringify(candidate))
    probe.mode='life'
    while(probe.mode==='life' && !probe.pending)E.nextDecision(probe)
    if(!probe.pending)continue
    if(candidate!==born){
      store.person=candidate
      store.origin={city:candidate.city,urban:candidate.urban}
    }
    nextChoice(store)
    return
  }
  // If every probe failed, leave the original birth card and redraw available.
}

function atlas(ui,box,s,pulse){
  const china=ui.store.mode==='china'
  const width=Math.min((box.width-18)/(s?1.13:1),box.height*1.8)
  mapLayer(ui.g,ui.media,china?D.china:D.countries,china,s?E.birthArea(s).id:null,
    {x:box.cx-width/2,y:box.cy-width/3.6,width},pulse)
}

function cover(ui,top,enter,draw){
  const {g,band,hit,button,pair,store,text}=ui
  const china=store.mode==='china'
  const gap=Math.min(28,Math.max(12,(enter.y-top-722)/7))
  const roll=hit(enter.y-gap-48,416,96)
  const toggle=hit(roll.y-gap-45,510,90)
  const info=band(toggle.y-gap-140,140,578)
  const title=band(top,115,620)
  text('80亿分之10',title.cx-23,top+50,title.width-74,98,88,ink,true,1,32)
  line(g,title.cx-142,top+102,title.cx+112,top+100,red,4)
  g.save()
  g.translate(title.cx+Math.min(243,title.width/2-26),top+43)
  g.rotate(.09)
  panel(g,-22,-38,44,76,'',red,5,3)
  text('人',0,-16,37,34,28,red,true)
  text('生',0,16,37,34,28,red,true)
  g.restore()
  atlas(ui,band(top+125,info.y-top-140,632),null,ui.flash*1000)
  panel(g,info.x,info.y,info.width,140,'#fff7e8','#ddc59f')
  text('这一世，你会降生在哪里？',info.cx,info.y+42,info.width-12,65,33,ink,true)
  text(china?'34 个省级行政区 · 按出生人数抽取':'177 个国家和地区 · 按出生人数抽取',
    info.cx,info.y+101,info.width-12,70,28,soft,false,2)
  pair(toggle,['全球 80 亿',()=>{store.mode='world'},china?'pill':'on'],
              ['中国省市',()=>{store.mode='china'},china?'on':'pill'])
  button(roll,'随机投胎试一次',draw,'gold')
  button(enter,'翻开手账 · 开启人生',()=> 'enter-detail','seal')
}

function identity(ui,b,s,previous){
  const {g,text,store,flash}=ui
  const {x,y,width,cx}=b,c=E.birthArea(s)
  const rare=c.b<totals[s.cn?1:0]*.005
  const tag=rare?'稀有开局':s.quintile>=4?'优渥家境':s.quintile<=2?'硬核逆袭':'平凡开局'
  const stamp=Math.min(146,width*.32)
  panel(g,x,y,width,b.height,'#fff9ed','#d4b58a',16)
  panel(g,x+16,y+16,stamp,50,'#fbe8ce',red,6)
  text(tag,x+16+stamp/2,y+41,stamp-8,44,30,red,true,1,18)
  text(c.ko+' · '+store.origin.city,cx+stamp/2+6,y+41,width-stamp-52,58,36,ink,true,2,16)
  text((s.cn?'全国':'全球')+'出生占比 '+odds(c.id)+'  ·  天赋 '+trait(s),
    cx,y+96,width-24,42,28,teal,true,1,16)
  line(g,x+16,y+126,x+width-16,y+126,'#ddc6a0')
  const col=(width-16)/4
  attrs.forEach(([key,name,color],i)=>{
    const left=x+8+col*i,value=s[key]
    const shown=previous?value+(previous[i]-value)*(flash/.36)**2:value
    text(name+' '+Math.round(value),left+col/2,y+158,col-4,40,28,ink,true,1,15)
    panel(g,left+8,y+184,col-16,13,'#e9deca','',6)
    if(shown>0)panel(g,left+8,y+184,(col-16)*shown/100,13,color,'',6)
  })
}

function eventCard(ui,b,s,note){
  const {g,text,flash}=ui
  const {x,y,width,cx,height}=b,d=s.pending
  const end=s.mode==='result'
  const title=end?'一生落笔':d?d.title.replace(/^\d+岁，/,''):E.phase(s)
  const last=s.history.find(h=>h.age===s.age && h.big) || s.history[0]
  const body=end?E.summary(s).headline:d?d.body.replace(/。（.*）$/,'。'):last.text.split('。')[0]
  panel(g,x,y,width,height,'#e6ede3','#9db2a1',16)
  const result=end?s.name+'  ·  '+s.cause:note || '家境第 '+s.quintile+' 档  ·  '+s.name
  text(result,cx,y+32+flash*10,width-24,48,28,teal,true,1,14)
  line(g,x+22,y+61,x+width-22,y+61,'#bdcdbd')
  text(s.age+' 岁  ·  '+title,cx,y+96,width-24,58,39,red,true,1,18)
  text(body,cx,y+121+(height-133)/2,width-32,height-133,31,ink,false,3,14)
}

function review(s,d,index,age,historySize,previous){
  const choice=d.choices[index]
  // The first log is the choice itself. Its action may also record an outcome.
  const outcome=s.history[s.history.length-historySize-2]
  if(outcome && outcome.age===age)return age+' 岁 · '+outcome.text.split('。')[0]
  const changes=attrs.map(([key,name],i)=>({name,n:Math.round(s[key])-Math.round(previous[i])}))
  const best=changes.sort((a,b)=>Math.abs(b.n)-Math.abs(a.n))[0]
  const years=s.age-age
  const period=years?years+' 年间':''
  return '选了「'+choice.label+'」'+(best.n?'  '+period+best.name+(best.n>0?' +':' ')+best.n:'')
}

export function createScene(){
  let previous=null,note='',pulseTime=0
  const scene=page(ui=>{
    const {safe,store,band,hit,button,text}=ui
    const s=store.person?.game===store.mode?store.person:null
    const top=safe.top+8,enter=hit(safe.bottom-90,548,108)
    function draw(){
      previous=null
      note=''
      pulseTime=1.8
      store.draw()
      openLife(store)
      return 'spin'
    }
    if(!s)return cover(ui,top,enter,draw)

    const end=s.mode==='result',d=s.pending
    const gap=Math.max(10,Math.min(20,(enter.y-top-720)/12))
    const choices=hit(enter.y-gap-56,548,112)
    const eventHeight=Math.min(236,Math.max(208,(enter.y-top)*.24))
    const card=band(choices.y-gap-eventHeight,eventHeight,548)
    const info=band(card.y-gap-216,216,548)
    const head=hit(top+47,624,94)
    const side=Math.max(88,Math.min(184,(head.width-100)/2))
    button({...head,width:side,cx:head.x+side/2},s.cn?'换到全球':'换到中国',()=>{
      store.mode=s.cn?'world':'china'
      return draw()
    },'pill')
    text('命运签',head.cx,head.cy,head.width-side*2-16,68,48,red,true,1,24)
    button({...head,x:head.x+head.width-side,width:side,cx:head.x+head.width-side/2},
      '重抽一世',draw,'pill')
    const pulse=520*(1-Math.cos(pulseTime*2*Math.PI/.9))
    atlas(ui,band(head.y+head.height+16,info.y-head.y-head.height-26,516),s,pulse)
    identity(ui,info,s,previous)
    eventCard(ui,card,s,note)

    function choose(index){
      if(s.pending!==d || store.person!==s)return
      previous=attrs.map(([key])=>s[key])
      const age=s.age,historySize=s.history.length
      nextChoice(store,index)
      note=review(s,d,index,age,historySize,previous)
      pulseTime=.9
      return s.mode==='result'?'ending':'fate'
    }
    if(d){
      // Keep the original indices and the complete list for the detail page.
      const half=(choices.width-14)/2
      const options=d.choices.slice(0,2)
      const longest=Math.max(...options.map(o=>o.label.length))
      const single=Math.min(35,Math.floor((half-26)/longest))
      options.forEach((o,i)=>{
        const x=choices.x+(half+14)*i,cx=x+half/2
        button({...choices,x,cx,width:half},'',()=>choose(i),i?'plain':'gold')
        const wrap=single<28 && o.label.length*28>half-26
        const width=wrap?Math.min(half-24,Math.ceil(o.label.length/2)*35+2):half-24
        text(o.label,cx,choices.cy-2,width,96,wrap?35:Math.max(28,single),i?teal:'#7f301b',true,wrap?2:1,16)
      })
    }else if(end)button(choices,'再投一世',draw,'gold')
    else button(choices,'翻到下一次抉择',()=>{
      nextChoice(store)
      return store.person.mode==='result'?'ending':'fate'
    },'gold')

    button(enter,'',()=> 'enter-detail','seal')
    const seal=enter.width>=410?72:0
    text(end?'翻开手账 · 回顾这一生':'翻开手账 · 续写这一生',enter.cx+seal/2,
      enter.cy-21,enter.width-seal-32,49,36,cream,true,1,18)
    text('（已活 '+s.age+' 岁）',enter.cx+seal/2,enter.cy+22,enter.width-seal-32,38,28,cream)
  })
  // Use the existing frame loop and let it sleep again after two pulses.
  const update=scene.update
  scene.update=dt=>{
    pulseTime=Math.max(0,pulseTime-dt)
    const active=update(dt)
    if(!active)previous=null
    return active || pulseTime>0
  }
  return scene
}
