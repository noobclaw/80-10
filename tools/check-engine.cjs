// Rule-layer check, no Cocos or generated data needed: `node tools/check-engine.cjs`
// It runs on its own three made-up areas (low / middle / high), not on Data.js.
const path=require('path');
const tiers=[{le:58,gap:3,u5:95,ppp:2500,gi:.42,urb:30,agr:60,eys:7,ter:6,tfr:5.2,uem:7,imm:62,clab:30,srb:1.03,dncd:38,dcom:52,dinj:10,conf:.35,mig:-3},{le:71,gap:5,u5:28,ppp:11000,gi:.40,urb:55,agr:25,eys:12,ter:32,tfr:2.4,uem:8,imm:88,clab:6,srb:1.05,dncd:74,dcom:14,dinj:12,conf:.03,mig:-1.5},{le:83,gap:5,u5:4,ppp:52000,gi:.31,urb:82,agr:3,eys:17,ter:78,tfr:1.5,uem:5,imm:96,clab:0,srb:1.05,dncd:89,dcom:6,dinj:5,conf:0,mig:2}];
const cnArea=(n,le,eys,urb)=>({...tiers[1],conf:0,id:'CN-'+n,ko:n,full:n+'省',cn:true,hukou:true,b:500000,pop:5000,le,eys,urb,incU:1.3,incR:.56,flavor:{child:['U:'+n+'的特色句子城。','R:'+n+'的特色句子乡。',n+'的特色句子一。'],teen:[n+'的特色句子二。'],adult:[n+'的特色句子三。'],elder:[n+'的特色句子四。']}});
const D={china:[cnArea('甲',80,15,85),cnArea('乙',76,12,50),{...cnArea('丙',85,15,100),hukou:false,region:'hk'}],countries:tiers.map((t,i)=>({id:'TEST'+i,ko:'测试地区'+(i+1),b:1000000,pop:10000,wh:6,...t})),cities:{},dataInfo:{kind:'test'}};
const Module=require('module'),realLoad=Module._load;Module._load=function(request,...rest){return request==='./Data.js'?D:realLoad.call(this,request,...rest);};
const E=require(path.join(__dirname,'../assets/scripts/Engine.js'));
const mem={};E.bindStorage({getItem:k=>(k in mem?mem[k]:null),setItem:(k,v)=>{mem[k]=String(v);}});
const fails=[];const ok=(cond,msg)=>{if(!cond)fails.push(msg);};
function live(opts){const s=E.newPerson({auto:true,...opts});s.mode='life';for(let i=0;i<400&&s.mode==='life';i++){E.nextDecision(s);if(s.pending)E.choose(s,0);}return s;}
const N=+process.env.LIVES||3000,report={lives:N,areas:{}};
for(const c of D.countries.slice(0,3)){
  let wars=0,refugees=0,moved=0,remarried=0,illCount=0,causes={},age=0,u5=0,inc=[0,0,0,0,0],cnt=[0,0,0,0,0],school=0,ids=new Set(),never=0,kids=0,big=0,unfinished=0;
  for(let i=0;i<N;i++){const s=live({seed:1000+i*7919,country:c.id});if(s.mode!=='result'){unfinished++;continue;}age+=s.age;if(s.age<=5)u5++;if(s.history.some(h=>h.text.startsWith('战火')))wars++;if(s.history.some(h=>h.text.includes('难民营')))refugees++;if(s.abroad!=null)moved++;if(s.flags.remarried)remarried++;illCount+=s.ills.length;causes[s.cause]=(causes[s.cause]||0)+1;ok(typeof s.cause==='string'&&s.cause.length>0,c.id+': life ended without a cause');school+=s.schoolYears;if(!s.schoolYears&&s.age>8)never++;kids+=s.kids.length;big+=s.history.filter(h=>h.big).length;s.decisions.forEach(d=>ids.add(d.replace(/\d+$/,'')));
    const peak=Math.max(s.income,0);if(s.age>30){/* income at death understates; use assets as lifetime proxy */inc[s.quintile-1]+=s.assets;cnt[s.quintile-1]++;}}
  const top=Object.entries(causes).sort((x,y)=>y[1]-x[1]).slice(0,6).map(x=>x[0]+' '+x[1]);const r={warsPerThousand:Math.round(wars/N*1000),refugeesPerThousand:Math.round(refugees/N*1000),movedAbroadPerThousand:Math.round(moved/N*1000),remarriedPerThousand:Math.round(remarried/N*1000),illsPerLife:+(illCount/N).toFixed(2),causeKinds:Object.keys(causes).length,topCauses:top,targetLife:c.le,meanAge:+(age/N).toFixed(1),u5Target:c.u5,u5PerThousand:+(u5/N*1000).toFixed(1),meanSchoolYears:+(school/N).toFixed(1),eys:c.eys,neverSchooled:never,kidsPerLife:+(kids/N).toFixed(2),tfr:c.tfr,decisionKinds:ids.size,bigEventsPerLife:+(big/N).toFixed(2),assetsByQuintile:inc.map((v,i)=>Math.round(v/Math.max(1,cnt[i])))};
  report.areas[c.id]=r;
  ok(!unfinished,c.id+': '+unfinished+' lives did not end');
  ok(r.causeKinds>=10,c.id+': only '+r.causeKinds+' causes of death');ok(Math.abs(r.meanAge-c.le)<=5,c.id+': mean age '+r.meanAge+' vs life expectancy '+c.le);
  ok(Math.abs(r.u5PerThousand-c.u5)<=Math.max(6,c.u5*.35),c.id+': under-5 deaths '+r.u5PerThousand+' vs '+c.u5);
  ok(r.assetsByQuintile[4]>r.assetsByQuintile[0],c.id+': richest quintile not ahead of poorest');
  ok(r.decisionKinds>=8,c.id+': only '+r.decisionKinds+' kinds of decision');
}
const a=report.areas,ids=Object.keys(a);
ok(a[ids[0]].meanAge+8<a[ids[2]].meanAge,'life length does not follow the area data');
ok(a[ids[0]].meanSchoolYears+3<a[ids[2]].meanSchoolYears,'schooling does not follow the area data');
ok(a[ids[0]].warsPerThousand>100&&a[ids[2]].warsPerThousand===0,'war does not follow the conflict level');ok(a[ids[0]].refugeesPerThousand>20,'nobody became a refugee');ok(a[ids[0]].movedAbroadPerThousand>a[ids[2]].movedAbroadPerThousand&&a[ids[2]].movedAbroadPerThousand===0,'moving abroad does not follow net migration');ok(ids.some(i=>a[i].remarriedPerThousand>10),'nobody found a partner again');
// ---- China mode ----
{const cn={n:0,ages:{},hukou:{},left:0,follow:0,rural:0,war:0,zk:0,gaokao:0,vocThenGaokao:0,wedding:0,foreignFlavor:0,flavorSeen:{},noHukouEvents:0};
for(let i=0;i<4000;i++){const s=live({seed:5000+i*104729,mode:'china'});ok(s.mode==='result','china life '+i+' did not end');cn.n++;const b=s.born||s.country,name=b.slice(3);(cn.ages[b]=cn.ages[b]||[]).push(s.age);cn.hukou[String(s.hukou)]=(cn.hukou[String(s.hukou)]||0)+1;
 const texts=s.history.map(h=>h.text);if(s.flags.cnKid==='left')cn.left++;if(s.flags.cnKid==='follow')cn.follow++;if(s.hukou==='农村')cn.rural++;if(texts.some(t=>t.startsWith('战火')))cn.war++;
 if(s.flags.zk)cn.zk++;if(s.decisions.includes('after'))cn.gaokao++;if(s.flags.vocational&&s.decisions.includes('after'))cn.vocThenGaokao++;if(s.decisions.includes('wedding'))cn.wedding++;
 for(const t of texts){const m=/^(.)的特色句子/.exec(t);if(m){cn.flavorSeen[m[1]]=(cn.flavorSeen[m[1]]||0)+1;if(m[1]!==name)cn.foreignFlavor++;}}
 if(texts.some(t=>/特色句子城/.test(t))&&s.hukou==='农村'&&!s.flags.cnKid)cn.wrongSide=(cn.wrongSide||0)+1;if(texts.some(t=>/[UR]:/.test(t)))cn.rawTag=(cn.rawTag||0)+1;if(b==='CN-丙'&&texts.some(t=>t.startsWith('文凭试')))cn.hkExam=(cn.hkExam||0)+1;
 if(b==='CN-丙'&&(s.hukou||s.flags.zk||s.flags.cnKid||s.decisions.includes('wedding')||s.decisions.includes('goout')||texts.some(t=>/城乡居民养老金|中考|高考/.test(t))))cn.noHukouEvents++;}
const mean=k=>+(cn.ages[k].reduce((x,y)=>x+y,0)/cn.ages[k].length).toFixed(1);
report.china={lives:cn.n,meanAge:{甲:mean('CN-甲'),乙:mean('CN-乙'),丙:mean('CN-丙')},hukou:cn.hukou,leftBehindOfRural:+(cn.left/cn.rural).toFixed(3),followedOfRural:+(cn.follow/cn.rural).toFixed(3),zhongkao:cn.zk,gaokao:cn.gaokao,wedding:cn.wedding,flavorSeen:cn.flavorSeen};
ok(Math.abs(mean('CN-甲')-80)<=4&&Math.abs(mean('CN-乙')-76)<=4&&Math.abs(mean('CN-丙')-85)<=4,'china: life length does not follow the province data');
ok(cn.war===0,'china: war happened');ok(cn.vocThenGaokao===0,'china: vocational students sat the gaokao');ok(cn.foreignFlavor===0,'china: a province line appeared in another province');
ok(Object.keys(cn.flavorSeen).length===3,'china: some province never showed its own lines');ok(cn.noHukouEvents===0,'china: hukou-system events fired where there is no hukou');
ok(!cn.wrongSide,'china: a town-only line reached a village child');ok(!cn.rawTag,'china: a U:/R: tag leaked into the text');ok(cn.hkExam>50,'china: the regional exam text never appeared');
ok(cn.left>0&&cn.follow>0&&cn.zk>500&&cn.gaokao>300&&cn.wedding>500,'china: an event family never fired');}
// biography, share code and replay
{let made=0,same=0,bad=0,manual=0;const hist=s=>JSON.stringify(s.history.map(h=>h.age+h.text));
for(let i=0;i<300;i++){const cn=i%3===0;let s;
 if(i%2){s=live({seed:9000+i*7919,mode:cn?'china':'world'});}
 else{s=E.newPerson({seed:9000+i*7919,mode:cn?'china':'world'});s.mode='life';s.speed=16;let k=i;for(let j=0;j<300000&&s.mode==='life';j++){E.advance(s,1000);if(s.pending){k=(k*31+7)%97;E.choose(s,k%s.pending.choices.length);}}manual++;}
 ok(s.mode==='result','share: life '+i+' did not end');
 const b=E.biography(s),code=E.lifeCode(s);made++;
 ok(b.lines.length>=3&&b.lines.length<=6,'biography: '+b.lines.length+' lines');ok(!/undefined|NaN|null/.test(JSON.stringify([b.title,b.lines,b.compare,b.paragraphs])),'biography: broken text in life '+i);
 ok(/^[A-Za-z0-9_-]+$/.test(code)&&code.length<1500,'share code: bad shape or too long ('+code.length+')');
 const r=E.replay(code);if(r&&r.age===s.age&&r.cause===s.cause&&hist(r)===hist(s))same++;
 const cut=code.slice(0,-6)+'AAAAAA',r2=E.replay(cut);if(r2&&hist(r2)!==hist(s)&&r2.age!==s.age)bad++;}
ok(same===made,'replay: only '+same+' of '+made+' lives came back identical');ok(manual>100,'replay: manual lives not covered');
ok(E.replay('')===null&&E.replay('abc')===null&&E.replay(E.lifeCode(live({seed:1})).replace(/^.{8}/,'W251bGwsMQ'))===null,'replay: accepted a broken code');
report.share={lives:made,identical:same,manual};}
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
