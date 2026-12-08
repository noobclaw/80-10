// Rule-layer check, no Cocos or generated data needed: `node tools/check-engine.cjs`
// It runs on its own three made-up areas (low / middle / high), not on Data.js.
const path=require('path');
const tiers=[{le:58,gap:3,u5:95,ppp:2500,gi:.42,urb:30,agr:60,eys:7,ter:6,tfr:5.2,uem:7,imm:62,clab:30,srb:1.03},{le:71,gap:5,u5:28,ppp:11000,gi:.40,urb:55,agr:25,eys:12,ter:32,tfr:2.4,uem:8,imm:88,clab:6,srb:1.05},{le:83,gap:5,u5:4,ppp:52000,gi:.31,urb:82,agr:3,eys:17,ter:78,tfr:1.5,uem:5,imm:96,clab:0,srb:1.05}];
const D={countries:tiers.map((t,i)=>({id:'TEST'+i,ko:'测试地区'+(i+1),b:1000000,pop:10000,wh:6,...t})),cities:{},dataInfo:{kind:'test'}};
const Module=require('module'),realLoad=Module._load;Module._load=function(request,...rest){return request==='./Data.js'?D:realLoad.call(this,request,...rest);};
const E=require(path.join(__dirname,'../assets/scripts/Engine.js'));
const mem={};E.bindStorage({getItem:k=>(k in mem?mem[k]:null),setItem:(k,v)=>{mem[k]=String(v);}});
const fails=[];const ok=(cond,msg)=>{if(!cond)fails.push(msg);};
function live(opts){const s=E.newPerson({auto:true,...opts});s.mode='life';for(let i=0;i<400&&s.mode==='life';i++){E.nextDecision(s);if(s.pending)E.choose(s,0);}return s;}
const N=+process.env.LIVES||3000,report={lives:N,areas:{}};
for(const c of D.countries.slice(0,3)){
  let age=0,u5=0,inc=[0,0,0,0,0],cnt=[0,0,0,0,0],school=0,ids=new Set(),never=0,kids=0,big=0,unfinished=0;
  for(let i=0;i<N;i++){const s=live({seed:1000+i*7919,country:c.id});if(s.mode!=='result'){unfinished++;continue;}age+=s.age;if(s.age<=5)u5++;school+=s.schoolYears;if(!s.schoolYears&&s.age>8)never++;kids+=s.kids.length;big+=s.history.filter(h=>h.big).length;s.decisions.forEach(d=>ids.add(d.replace(/\d+$/,'')));
    const peak=Math.max(s.income,0);if(s.age>30){/* income at death understates; use assets as lifetime proxy */inc[s.quintile-1]+=s.assets;cnt[s.quintile-1]++;}}
  const r={targetLife:c.le,meanAge:+(age/N).toFixed(1),u5Target:c.u5,u5PerThousand:+(u5/N*1000).toFixed(1),meanSchoolYears:+(school/N).toFixed(1),eys:c.eys,neverSchooled:never,kidsPerLife:+(kids/N).toFixed(2),tfr:c.tfr,decisionKinds:ids.size,bigEventsPerLife:+(big/N).toFixed(2),assetsByQuintile:inc.map((v,i)=>Math.round(v/Math.max(1,cnt[i])))};
  report.areas[c.id]=r;
  ok(!unfinished,c.id+': '+unfinished+' lives did not end');
  ok(Math.abs(r.meanAge-c.le)<=4,c.id+': mean age '+r.meanAge+' vs life expectancy '+c.le);
  ok(Math.abs(r.u5PerThousand-c.u5)<=Math.max(6,c.u5*.35),c.id+': under-5 deaths '+r.u5PerThousand+' vs '+c.u5);
  ok(r.assetsByQuintile[4]>r.assetsByQuintile[0],c.id+': richest quintile not ahead of poorest');
  ok(r.decisionKinds>=8,c.id+': only '+r.decisionKinds+' kinds of decision');
}
const a=report.areas,ids=Object.keys(a);
ok(a[ids[0]].meanAge+8<a[ids[2]].meanAge,'life length does not follow the area data');
ok(a[ids[0]].meanSchoolYears+3<a[ids[2]].meanSchoolYears,'schooling does not follow the area data');
// same seed, same life
const one=live({seed:42,country:ids[1]}),two=live({seed:42,country:ids[1]});
ok(one.age===two.age&&JSON.stringify(one.history.map(h=>h.text))===JSON.stringify(two.history.map(h=>h.text)),'same seed gave a different life');
// save and reload mid-life continues identically
const base=E.newPerson({seed:77,country:ids[1],auto:true});base.mode='life';for(let i=0;i<6;i++){E.nextDecision(base);if(base.pending)E.choose(base,0);}E.save(base);
const again=E.load();ok(again&&again.age===base.age&&again.seed===base.seed,'reload lost the life');
const fin=s=>{for(let i=0;i<400&&s.mode==='life';i++){E.nextDecision(s);if(s.pending)E.choose(s,0);}return s.age;};
ok(again&&fin(again)===fin(base),'reloaded life diverged');
// real-time stepping with a manual player: decisions block the clock until answered
const m=E.newPerson({seed:9,country:ids[2]});m.mode='life';m.speed=16;let asked=0;for(let i=0;i<200000&&m.mode==='life';i++){E.advance(m,1000);if(m.pending){const before=m.age;E.advance(m,5000);ok(m.age===before,'clock ran during a decision');asked++;E.choose(m,m.pending.choices.length-1);}}
ok(m.mode==='result','manual life did not end');ok(asked>=4,'manual life asked only '+asked+' decisions');
ok(m.history.every(h=>typeof h.text==='string'&&!/undefined|NaN/.test(h.text)),'broken text in the record');
ok([m.health,m.happiness,m.knowledge,m.relations,m.assets,m.income].every(Number.isFinite),'non-finite numbers in state');
report.fails=fails;console.log(JSON.stringify(report,null,1));process.exit(fails.length?1:0);
