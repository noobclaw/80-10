// Random-play audit of the rule layer: `python3 tools/generate_data.py --demo && node tools/fuzz-engine.cjs`
const path=require('path');const root=path.resolve(__dirname,'..');
const E=require(root+'/assets/scripts/Engine.js');const D=require(root+'/assets/scripts/Data.js');
let mem={};E.bindStorage({getItem:k=>(k in mem?mem[k]:null),setItem:(k,v)=>{mem[k]=String(v);}});
let seed=12345;const rnd=()=>{seed=(seed*1103515245+12345)&0x7fffffff;return seed/0x7fffffff;};
const bad={},scenes={};const note=(k,s)=>{bad[k]=bad[k]||[];if(bad[k].length<3)bad[k].push(s);};
let maxState=0,maxArchive=0,lives=0,decisions=0;
for(const mode of ['world','china'])for(let i=0;i<2500;i++){
  const s0=E.newPerson({seed:900000+i*31+(mode==='china'?7:0),mode});let s=s0;s.mode='life';s.auto=rnd()<.2;lives++;
  for(let step=0;step<600&&s.mode==='life';step++){
    if(rnd()<.5)E.nextDecision(s);else{s.speed=[1,4,16][Math.floor(rnd()*3)];E.advance(s,rnd()*20000);}
    if(s.pending){decisions++;const n=s.pending.choices.length;if(!n)note('emptyChoices',s.pending.id);
      for(const o of s.pending.choices)if(!o.label||/undefined|NaN/.test(o.label+o.hint))note('badOption',s.pending.id);
      if(/undefined|NaN/.test(s.pending.title+s.pending.body))note('badDecisionText',s.pending.id+':'+s.pending.body);
      E.choose(s,Math.floor(rnd()*n));}
    const fs=E.focuses(s);if(fs.length&&rnd()<.3)s.focus=fs[Math.floor(rnd()*fs.length)];
    if(rnd()<.03){E.save(s);const r=E.load();if(!r)note('loadFailed',s.id);else s=r;}
    for(const k of ['health','happiness','knowledge','relations'])if(!(s[k]>=0&&s[k]<=100))note('range:'+k,s[k]);
    for(const k of ['assets','income','age','part'])if(!Number.isFinite(s[k]))note('nonfinite:'+k,String(s[k]));
    if(s.income<0)note('negIncome',s.income);if(s.children!==s.kids.filter(k=>k.alive).length)note('childrenCount',s.children);
    if(s.retired&&s.jobKind)note('retiredWithJob',s.jobKind);if(s.inSchool&&s.jobKind)note('schoolWithJob',s.jobKind+' '+s.job);
    if(s.age<15&&s.jobKind)note('childJob',s.age+' '+s.jobKind);if(s.partner&&s.age<18)note('childPartner',s.age);
    if(!E.area(s)||!E.area(s).id)note('noArea',s.country);
    {const m=E.sceneModel(s);scenes[m.place+'/'+m.home]=(scenes[m.place+'/'+m.home]||0)+1;if(!m.place||!m.home||!m.people.length||m.people.some(p=>!(p.age>=0)))note('sceneModel',JSON.stringify(m).slice(0,160));}
    if(s.cn&&!s.abroad&&!String(s.country).startsWith('CN-'))note('cnCountry',s.country);
  }
  if(s.mode!=='result'){note('unfinished',mode+' '+s.age+' pending:'+(s.pending&&s.pending.id));continue;}
  for(const h of s.history){if(typeof h.text!=='string'||/undefined|NaN|null|\[object|[UR]:/.test(h.text))note('badText',h.text);if(h.age>s.age)note('futureAge',h.text);}
  const t=s.history.map(h=>h.text);
  if(t.filter(x=>/你的母亲去世了/.test(x)).length>1)note('motherTwice',s.id);
  if(t.some(x=>/住院了/.test(x))){const i=s.history.findIndex(h=>/母亲住院了/.test(h.text)),j=s.history.findIndex(h=>/你的母亲去世了/.test(h.text));if(i>=0&&j>=0&&s.history[i].age>s.history[j].age)note('careAfterDeath',s.id);}
  if(mode==='world'&&t.some(x=>/高考|中考|户口|春运/.test(x)))note('cnTextInWorld',t.find(x=>/高考|中考|户口|春运/.test(x)));
  const dup={};for(const x of t){if(/去世了|出生了|毕业了|升入/.test(x)&&!/孩子|孙辈|老朋友/.test(x)){dup[x]=(dup[x]||0)+1;if(dup[x]>1)note('dupMilestone',x);}}
  maxState=Math.max(maxState,JSON.stringify(s).length);
}
maxArchive=(mem[E.archiveKey]||'').length;
console.log(JSON.stringify({lives,decisions,maxStateBytes:maxState,scenePairs:Object.keys(scenes).length,places:[...new Set(Object.keys(scenes).map(k=>k.split('/')[0]))],homes:[...new Set(Object.keys(scenes).map(k=>k.split('/')[1]))],archiveBytes:maxArchive,problems:bad},null,1));
// corrupted saves must not crash load()
for(const junk of ['','{','null','[]','{"version":2}','{"version":2,"country":"CHN","history":[],"health":-1}','{"version":2,"country":"XX","history":[],"health":5}']){mem[E.liveKey]=junk;try{const r=E.load();if(r&&junk!=='')console.log('accepted junk',junk);}catch(e){console.log('load threw on',junk,String(e));}}
mem[E.archiveKey]='{bad';try{E.loadArchive();}catch(e){console.log('archive threw');}
