import * as E from './core/Engine.js'
import D from './core/Data.js'
import { createCloudProgress } from './cloud-progress.js'

export const attrs = [['health','健康','#64865c'],['happiness','幸福','#c48a2c'],
  ['knowledge','学识','#537f81'],['relations','人脉','#c94a29']]
export const trait = s => ({warm:'重感情', driven:'有冲劲', curious:'爱琢磨', lively:'坐不住'})[s.temper]
export const score = s => Math.round(attrs.reduce((sum,[key])=>sum+s[key],0)/4)
export const places = D.countries.concat(D.china)
const shares = new Map()
for(const list of [D.countries,D.china]){
  const total=list.reduce((n,v)=>n+v.b,0)
  for(const c of list){
    const pct=100*c.b/total
    shares.set(c.id,pct<.01?'不足 0.01%':pct.toFixed(2)+'%')
  }
}
export const odds=id=>shares.get(id)
const ids = new Set(places.map(p=>p.id))
const valid = (v,max=Number.MAX_SAFE_INTEGER) => Number.isSafeInteger(v) && v>=0 && v<=max
function validate(r) {
  if (r?.version!==1 || !valid(r.count) || !valid(r.age,115) || !valid(r.best,100) ||
      typeof r.hant!=='boolean' || !Array.isArray(r.unlocked) || !r.unlocked.every(id=>ids.has(id)) ||
      !Array.isArray(r.recent) || r.recent.length>10 || !r.recent.every(v=>v && ids.has(v.born) &&
        valid(v.age,115) && valid(v.score,100) && [v.name,v.headline,v.cause].every(t=>typeof t==='string' && t.length<100))) {
    throw new Error('无法识别人生成就，保留云端原档')
  }
}

export function createBook(refresh) {
  // The rule engine still issues its normal save callbacks. Only summaries cross sessions.
  E.bindStorage({getItem:()=>null, setItem:()=>{}})
  const record = {version:1,count:0,age:0,best:0,unlocked:[],recent:[],hant:false}
  let changedLanguage=false, timer
  const cloud=createCloudProgress(()=>record, r=>{
    validate(r)
    record.count+=r.count
    record.age=Math.max(r.age,record.age)
    record.best=Math.max(r.best,record.best)
    record.recent=record.recent.concat(r.recent).slice(0,10)
    record.unlocked=[...new Set([...r.unlocked,...record.unlocked])]
    if (!changedLanguage) record.hant=r.hant
    refresh()
  })
  function changed() {
    clearTimeout(timer)
    timer=setTimeout(cloud.changed,3000)
  }
  const book={
    mode:'world', person:null, origin:null, record, start:cloud.start,
    language(){ changedLanguage=true;record.hant=!record.hant;changed() },
    draw(){
      const s=E.newPerson({mode:book.mode,duration:3})
      book.person=s
      book.origin={city:s.city,urban:s.urban}
      record.count++
      if(!record.unlocked.includes(s.country))record.unlocked.push(s.country)
      changed()
    },
    advance(choice){
      const s=book.person
      if(!s || s.mode==='result')return
      if(s.mode==='birth')s.mode='life'
      if(s.pending){
        const before=s.history.length
        E.choose(s,choice)
        // Do not fast-forward past a major event caused by this choice.
        if(s.history.slice(0,s.history.length-before).some(h=>h.big))return
      }
      if(!s.pending && s.mode==='life') E.nextDecision(s)
      if(s.mode==='result'){
        const m=E.summary(s), points=score(s)
        record.age=Math.max(s.age,record.age)
        record.best=Math.max(points,record.best)
        record.recent.unshift({name:s.name,born:m.born,age:s.age,score:points,headline:m.headline,cause:s.cause})
        record.recent.length=Math.min(10,record.recent.length)
        changed()
      }
    }
  }
  return book
}
