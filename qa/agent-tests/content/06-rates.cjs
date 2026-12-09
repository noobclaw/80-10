// Frequencies over many lives (default 1500 per mode, drawn the way the game draws them, daily theme on) + one example seed per problem.
const {E,Data,run}=require('./lib.cjs');
const N=+process.argv[2]||1500;const stat={};const ex={};
const hit=(k,seed,mode,l,extra)=>{stat[k]=(stat[k]||0)+1;if(!ex[k]||ex[k].length<3)(ex[k]=ex[k]||[]).push(`seed ${seed} ${mode} ${l?l.hAge+'岁 '+l.text.slice(0,70):''}${extra?' '+extra:''}`);};
const lifeHit=new Set();const once=(k,seed,mode,l,extra)=>{const key=k+'|'+seed+mode;if(lifeHit.has(key))return;lifeHit.add(key);hit(k,seed,mode,l,extra);};
const tot={china:0,world:0};const dests={};const rep={china:[0,0],world:[0,0]};
for(const mode of ['china','world'])for(let i=0;i<N;i++){
  const seed=20000+i*7+(mode==='china'?0:1),theme=i%7;const {s,lines}=run({seed,mode,theme});tot[mode]++;
  const b=E.birthArea(s),region=b.region;const seen=new Set();let reps=0;
  if(region&&(lines[0].text.includes('乡村')))once('港澳台出生在“乡村”('+b.ko+')',seed,mode,lines[0]);
  let illAge={};
  for(const l of lines){const t=l.text.replace(/（[^）]*）$/,'');
    if(seen.has(t)&&!/停一停|失业|没找到|找到了工作|另一份工作|新工作不如|换了工作|个孩子|你得了|遇见|要不要孩子|住院了|战火|难民营|回到了原来|仗终于|学校关了门|打仗以后/.test(t))reps++;seen.add(t);
    const orphan=l.mGone!=null&&l.fGone!=null,anyGone=l.mGone!=null||l.fGone!=null;
    if(anyGone&&/^爸妈(去外地|带你去)/.test(t))once('父/母已去世后“爸妈去外地打工/带你进城”',seed,mode,l);
    if(orphan&&/给家里打了个电话|给家里写了一封信|父母也有|家里人轮流守着/.test(t))once('父母双亡后仍出现父母/家里',seed,mode,l);
    if(!l.kids&&/孩子问了|孩子们回来|讲给孩子们|带着孩子|孙辈跑来|天天和孙辈|过年孩子们/.test(t))once('无子女却出现子女/孙辈日常',seed,mode,l);
    if(!l.partner&&/和伴侣为|老伴/.test(t))once('无伴侣(或刚丧偶)却出现伴侣/老伴',seed,mode,l);
    if((!l.jobKind||l.jobKind==='farm')&&l.hAge>=20&&/加班|帮同事|新搭档|工作的城市/.test(t))once('无工作/务农却出现上班日常',seed,mode,l,'['+l.job+']');
    if(!l.inSchool&&l.hAge<20&&/晚自习|月考|同桌|体育课|运动会|奖状/.test(t))once('不在学却出现校园日常',seed,mode,l,'['+l.job+']');
    if((l.war||l.refugee)&&/自然醒|新衣服|长假|喜酒|回了一趟老家|修好了家里|新邻居|新电视|搬了一次家/.test(t))once('战乱/难民营里的平常日常',seed,mode,l);
    if(/在城里上学/.test(t)&&l.hAge<6)once('未到学龄“在城里上学”',seed,mode,l);
    if(/商量婚事/.test(t)&&(s.sex==='男'?l.hAge<22:l.hAge<20))once('中国模式低于法定婚龄(男22女20)商量婚事',seed,mode,l,s.sex);
    if(mode==='china'&&/孩子出生了/.test(t)&&(s.sex==='男'?l.hAge<22:l.hAge<20))once('中国模式低于法定婚龄生育',seed,mode,l,s.sex);
    if(mode==='china'&&!l.abroad&&l.hAge<16&&(/成为|开始务农|进了外省|出去打工。$/.test(t)))once('中国模式未满16岁工作/外出打工',seed,mode,l);
    if(mode==='china'&&!l.abroad&&!region&&/离开了学校|回家帮忙|没有送你去学校/.test(t)&&l.sy<9)once('中国模式(大陆)未满九年即离校',seed,mode,l,'上了'+l.sy+'年');
    if(/干活时受伤/.test(t)&&!l.jobKind)once('无工作却“干活时受伤”',seed,mode,l,'['+l.job+']');
    if(/请假回去照顾/.test(t)&&!l.jobKind)once('无工作却“请假回去照顾”',seed,mode,l,'['+l.job+']');
    if(/回到地里/.test(t)&&l.urban)once('城里人“回到地里”',seed,mode,l,l.city);
    if(mode==='china'&&/疟疾/.test(t)&&!l.abroad&&!/因疟疾/.test(t))once('中国模式得疟疾',seed,mode,l);
    if(region&&/春运|国庆长假|春节联欢晚会|双十一|老家和工作的城市|晚自习|高速/.test(t))once('港澳台居民出现内地专属日常('+b.ko+')',seed,mode,l);
    if(region&&/务农|回到地里/.test(t)&&region!=='tw')once('港澳居民务农('+b.ko+')',seed,mode,l);
    const m=/^(?:你得了|查出了)(.+?)[：。]/.exec(t);if(m)illAge[m[1]]=l.hAge;
    const mv=/^你(?:搬到了|被安置到了)(.+)。$/.exec(t);if(mv){dests[mode+':'+mv[1]]=(dests[mode+':'+mv[1]]||0)+1;}
    if(/你入了.+的国籍/.test(t))hit('入籍句',seed,mode,l);
    if(mode==='china'&&/有机会去国外/.test(t))once('中国模式出现“有机会去国外”',seed,mode,l);
    if(/你被征去当兵/.test(t))once('被征兵',seed,mode,l,E.area(s).ko);
    if(l.hAge===[19,24,16,33,41,52,9][theme]&&l.big&&E.themes[theme]){ if((l.refugee||l.war)&&/远门|长假|种下|写了一封信/.test(t))once('今日主题句与战乱/难民处境冲突',seed,mode,l); if(orphan&&/给家里写了一封信/.test(t))once('主题「家书」父母双亡仍写家书',seed,mode,l); if(!l.jobKind&&/放了一个长假/.test(t))once('主题「歇一歇」无工作却“放长假”',seed,mode,l,'['+l.job+']'); }
  }
  const cancers=s.ills.filter(i=>/癌/.test(i.name)).length;if(cancers>=2)once('一生患≥2种癌',seed,mode,null,s.ills.map(i=>i.name).join('、'));
  if(s.ills.length>=5)once('一生患满5种病',seed,mode,null,s.ills.map(i=>i.name).join('、'));
  if(/疟疾|肺炎|严重的肠道感染/.test(s.cause||'')){const on=s.ills.find(i=>i.name===s.cause);if(on&&s.age-on.since>=3)once('急性病起病≥3年后才“因它去世”',seed,mode,null,`${s.cause} ${on.since}岁得→${s.age}岁死`);}
  const sum=E.summary(s);
  if(s.flags.stable&&!sum.jobs.includes('公务员'))once('当过公务员但生平/工作列表里没有',seed,mode,null,'jobs='+sum.jobs.join('、')+' ｜ '+sum.headline);
  if(/一边当务农/.test(sum.headline))once('一句话人生“一边当务农”',seed,mode,null,sum.headline);
  if(/大半辈子/.test(sum.headline)&&s.age<40)once('不到40岁去世却“做了大半辈子”',seed,mode,null,s.age+'岁 '+sum.headline);
  if(sum.edu==='大学'&&s.schoolYears<12)once('学历“大学”但上学不足12年',seed,mode,null,'上了'+s.schoolYears+'年');
  rep[mode][0]+=reps;rep[mode][1]+=reps>0?1:0;
}
console.log('lives',tot);
for(const k of Object.keys(stat).sort((a,b)=>stat[b]-stat[a])){console.log(`\n${k}: ${stat[k]}`);for(const e of ex[k])console.log('   '+e);}
console.log('\n同一生内重复的日常句：china 平均每生',(rep.china[0]/tot.china).toFixed(1),'句，',(rep.china[1]/tot.china*100).toFixed(0)+'% 的人生出现；world 平均',(rep.world[0]/tot.world).toFixed(1),'句，',(rep.world[1]/tot.world*100).toFixed(0)+'%');
console.log('\n迁移目的地:',Object.entries(dests).sort((a,b)=>b[1]-a[1]).slice(0,25).map(e=>e.join('×')).join(' | '));
