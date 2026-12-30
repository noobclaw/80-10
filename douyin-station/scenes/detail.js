import * as E from '../core/Engine.js'
import D from '../core/Data.js'
import national from '../core/national.json'
import {trait,attrs,score,places,odds} from '../book.js'
import {page,panel,line,ink,red,teal,soft,cream} from '../paper.js'
import {heat,illustration} from '../art.js'

const average=D.countries.reduce((n,v)=>n+v.b*v.le,0)/D.countries.reduce((n,v)=>n+v.b,0)
const lookup=id=>places.find(p=>p.id===id).ko
function fallback(m,mem,s){
  if(m.age<6)return `${m.bornName}的风轻轻念过你的名字。那双小鞋里，藏着一家人盼过的春天。`
  const item=mem.things[0].name, place=m.moved?'从'+m.bornName+'到'+m.moved:'从'+m.bornName+'出发'
  const thought=m.age<18?'书页还留着你翻过的折角':s.relations>=75?'你记挂过的人，也会记得你':s.knowledge>=75?'好奇心陪你走到了最后一页':
    mem.colour.name==='暖橙'?'你把寻常的日子过出了甜味':'一路风雨，你也曾为自己点灯'
  return `${place}，${m.age}年的光阴收进了${item}里。${thought}。`
}

// Keep the log navigable even for long entries or a life with over a hundred years.
function pages(g,font,entries,width,capacity){
  g.font='28px '+font
  const lines=[]
  for(const entry of entries){
    let row=''
    for(const ch of entry){
      if(row && g.measureText(row+ch).width>width){lines.push(row);row=''}
      row+=ch
    }
    if(row)lines.push(row)
  }
  const out=[]
  while(lines.length)out.push(lines.splice(0,capacity))
  return out.length?out:[['还没有记录']]
}

export function createScene(){
  let leaf='',index=0
  function turn(name){leaf=name;index=0}
  return page(ui=>{
    const {g,safe,store,media,band,hit,button,pair,text,app}=ui
    const s=store.person,r=store.record,c=E.birthArea(s)
    const top=safe.top+16, bottom=safe.bottom-66, span=bottom-top
    const last=bottom-52
    const isEnd=s.mode==='result'
    function label(str,y,h,size=30,color=ink,bold=false,n=1,min=28){
      const b=band(y-h/2,h)
      return text(str,b.cx,y,b.width-16,h,size,color,bold,n,min)
    }
    function heading(str){
      const b=band(top,84)
      text(str,b.cx,top+33,b.width,72,47,ink,true,1,36)
      line(g,b.x,top+78,b.x+b.width,top+78,ink,3)
      line(g,b.x,top+85,b.x+b.width,top+85,'#b99560',1)
    }
    function picture(y,h){
      const b=band(y,h,Math.min(600,h*3.45))
      panel(g,b.x-5,y-5,b.width+10,h+10,cream,'#d7b886',5)
      illustration(g,media,isEnd?E.summary(s).card:E.sceneModel(s),s.seed0,b)
    }
    function stats(y){
      const b=band(y,106)
      panel(g,b.x,y,b.width,106,cream,'#dfcaa8')
      const w=(b.width-12)/4
      attrs.forEach(([key,name,color],i)=>{
        const x=b.x+6+w*i
        text(name+' '+Math.round(s[key]),x+w/2,y+38,w,43,28,ink,true)
        panel(g,x+8,y+70,w-16,11,'#e4d8c4','',5)
        panel(g,x+8,y+70,(w-16)*s[key]/100,11,color,'',5)
      })
    }
    function advance(i){
      store.advance(i)
      return s.mode==='result'?'ending':s.pending?'fate':'page'
    }
    if(leaf){
      const archive=leaf==='archive', atlas=leaf==='atlas', peers=leaf==='peers'
      heading(archive?'历世手账':atlas?'出生地图鉴':peers?'同刻出生者':'人生纪事')
      const rows=archive?r.recent.map((v,i)=>(i+1)+'  '+v.name+' · '+lookup(v.born)+' · '+v.age+' 岁 · '+v.score+' 分\n'+v.headline+'。'+v.cause+'。'):
        atlas?r.unlocked.map(id=>lookup(id)+'  ·  '+(D.china.some(p=>p.id===id)?'中国':'全球')+'  ·  出生占比 '+odds(id)):
        peers?s.peers.map(v=>v.name+' · '+v.country+' · '+v.note):
        s.history.map(v=>v.age+' 岁  '+v.text)
      label(archive?'最高寿命 '+r.age+' 岁   ·   最高评分 '+r.best:atlas?'累计投胎 '+r.count+' 次  ·  已解锁 '+r.unlocked.length+' 地':
        peers?'同年出生，命运各异':s.name+' · '+s.age+' 岁',top+136,66,32,teal,true)
      const base=last-(archive||(!isEnd&&!peers&&!atlas)?230:118)
      const b=band(top+190,base-297-top)
      const sets=pages(g,app.font,rows.flatMap(row=>row.split('\n')),b.width-38,Math.max(1,Math.floor(b.height/47)))
      index=Math.min(index,sets.length-1)
      sets[index].forEach((v,i)=>{
        const y=b.y+24+i*47
        text(v,b.cx,y,b.width,42,28,ink)
        line(g,b.x,y+22,b.x+b.width,y+22,'#d8c6a8',1)
      })
      if(sets.length>1)label((index+1)+' / '+sets.length,base-78,40,28,soft)
      if(sets.length>1)pair(hit(base,530),['上一页',()=>{index=(index+sets.length-1)%sets.length}],
        ['下一页',()=>{index=(index+1)%sets.length}])
      if(archive)button(hit(last-115,530),'查看出生地图鉴',()=>turn('atlas'))
      if(leaf==='log'&&!isEnd)button(hit(last-115,530),'同刻出生者',()=>turn('peers'))
      button(hit(last,530,102),atlas?'返回历世手账':peers?'返回人生纪事':'回到这一生',
        ()=>turn(atlas?'archive':peers?'log':''),'red')
      return
    }
    if(s.mode==='birth'){
      heading('出生登记卡')
      const h=Math.min(234,Math.max(101,span-1040))
      picture(top+111,h)
      const y=top+111+h
      label(s.name,y+57,88,44,ink,true,2,36)
      label(s.history[0].text,y+198,184,30,soft,false,6)
      const le=c.le?c.le.toFixed(1)+' 岁':'暂无'
      const rows=[['初始天赋',trait(s)],['家庭收入五分位','第 '+s.quintile+' 档'],
        ['当地预期寿命',le],[s.cn?'全国平均 · 2020':'全球出生加权均值',(s.cn?national:average).toFixed(1)+' 岁']]
      const space=(last-305-y-288)/4
      rows.forEach(([name,value],i)=>{
        const cy=y+305+space*i,b=band(cy-24,48)
        text(name,b.cx-b.width*.21,cy,b.width*.56,46,28,soft)
        text(value,b.cx+b.width*.29,cy,b.width*.4,46,30,teal,true)
        line(g,b.x,cy+25,b.x+b.width,cy+25,'#dac6a6',1)
      })
      stats(last-305)
      pair(hit(last-131,552),[r.hant?'简体中文':'繁體中文',()=>store.language()],['历世手账',()=>{turn('archive');return 'award'}])
      button(hit(last,564,104),'开始这一生',()=>advance(),'red')
      return
    }
    if(isEnd){
      const m=E.summary(s),mem=E.memorial(s)
      heading('人生档案 · '+s.age+' 岁')
      const h=Math.min(202,Math.max(95,span-1060))
      picture(top+109,h)
      const y=top+109+h
      label(s.name+'  ·  '+score(s)+' 分',y+50,86,37,ink,true,2,36)
      label(m.bornName+' · '+s.cause+' · '+mem.colour.name+'人生',y+132,76,30,teal,true,2)
      const b=band(y+180,234)
      heat(g,s,b.x+6,y+180,195)
      text('百年幸福格',b.cx+103,y+204,b.width-214,50,36,red,true,1,36)
      text('一格一年 · 越暖越幸福',b.cx+103,y+269,b.width-214,74,28,soft,false,2)
      text(m.headline,b.cx+103,y+353,b.width-210,114,28,ink,true,4)
      stats(y+421)
      label(fallback(m,mem,s),y+536+(last-185-y-536)/2,last-185-y-536,30,ink,false,5)
      pair(hit(last-121,550),['人生纪事',()=>turn('log')],['历世手账',()=>{turn('archive');return 'award'}])
      button(hit(last,562,104),'再投一世',()=>{store.draw();return 'spin'},'red')
      return
    }
    const d=s.pending,choices=d?.choices||[]
    const count=Math.max(1,choices.length)
    const stride=Math.min(126,Math.max(101,(span-790)/count))
    const first=last-(count-1)*stride
    const compact=count===4 || first-top<913
    const h=Math.min(216,Math.max(118,first-top-(compact?622:773)))
    heading(s.age+' 岁  ·  '+E.phase(s))
    picture(top+110,h)
    const y=top+110+h
    if(!compact)label(s.name+' · '+s.job,y+42,76,30,ink,true,2)
    const statY=y+(compact?18:88)
    stats(statY)
    const fs=E.focuses(s)
    const nextFocus=()=>{
      s.focus=fs[(fs.indexOf(s.focus)+1)%fs.length]
      E.save(s)
    }
    if(fs.length){
      pair(hit(statY+168,565),['人生纪事',()=>turn('log')],[E.focusLabels[s.focus],nextFocus,'on'])
      if(!compact)label('重心可切换 · '+E.focusHints[s.focus],y+354,76,28,teal,false,2)
    }else{
      button(hit(statY+168,440),'人生纪事',()=>turn('log'))
    }
    const start=statY+(fs.length&&!compact?309:236)
    const card=band(start,first-66-start)
    panel(g,card.x,start,card.width,card.height,'#fff9ee','#dbbd93')
    label(d?d.title:'这一年',start+40,60,38,red,true,1,36)
    const body=d?d.body:(s.history.find(v=>v.big&&v.age===s.age)||s.history[0]).text
    label(body,start+74+(card.height-84)/2,card.height-84,30,ink,false,6)
    if(d){
      choices.forEach((choice,i)=>{
        const b=hit(first+i*stride,564,Math.min(108,stride-10))
        button(b,choice.label,()=>advance(i),'plain',choice.hint||'')
      })
    }else button(hit(last,564,104),'翻到下一页',()=>advance(),'red')
  },store=>{if(!store.person||store.mode!==store.person.game)store.draw()})
}
