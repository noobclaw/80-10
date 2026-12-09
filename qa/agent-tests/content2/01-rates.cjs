// Round 2: rates over N china + N world lives (default 1500 each), plus 300 lives each for HK / Macau / Taiwan.
const {E,Data,run}=require('../content/lib.cjs');
const N=+process.argv[2]||1500;const stat={},ex={},txt={};
const seenLife=new Set();
const once=(k,id,l,extra)=>{const key=k+'|'+id;if(seenLife.has(key))return;seenLife.add(key);stat[k]=(stat[k]||0)+1;(ex[k]=ex[k]||[]);if(ex[k].length<3)ex[k].push(`${id} ${l?l.hAge+'岁 '+l.text.slice(0,60):''} ${extra||''}`);};
const tally=(k,t)=>{txt[k]=txt[k]||{};const n=t.replace(/（[^）]*）$/,'').replace(/\d+/g,'N');txt[k][n]=(txt[k][n]||0)+1;};
const rep={china:[0,0,0],world:[0,0,0]};const tot={};
const CANC=/(肺癌|胃癌|肝癌|乳腺癌|前列腺癌)/;
function check(mode,seed,s,lines,tag){
  const id=`${tag||mode}#${seed}`;const b=E.birthArea(s),region=b.region,mainland=mode==='china'&&!region;
  const seen=new Set();let reps=0;const cancers=new Set();const ills=new Set();
  for(const l of lines){const t=l.text.replace(/（[^）]*）$/,'');const legal=s.sex==='男'?22:20;
    const isEvent=/停一停|失业|没找到|找到了工作|另一份工作|新工作不如|换了工作|个孩子|你得了|查出|遇见|要不要孩子|住院了|战火|难民营|回到了原来|仗终于|学校关了门|打仗以后|：/.test(t);
    if(seen.has(t)&&!isEvent){reps++;tally('重复句:'+mode,t);}seen.add(t);
    const m=t.match(CANC);if(m&&/查出|得了|确诊/.test(t))cancers.add(m[1]);
    if(mode==='china'&&!l.abroad){
      if(l.hAge<16&&/成为|打工|进厂|厂里|务农|种地|挣到了钱|挣钱|找到了工作|上班|干活/.test(t)){once('CN <16岁 工作/打工/挣钱措辞',id,l);tally('CN<16工作句',t);}
      if(l.hAge<16&&l.jobKind)once('CN <16岁 状态已有工作(jobKind)',id,l,'['+l.job+']');
      if(!region&&l.hAge<legal&&/婚|成家|过日子|对象|嫁|娶/.test(t)){once('CN大陆 未到法定婚龄出现婚恋成家措辞',id,l,s.sex);tally('CN婚龄前句',t);}
      if(!region&&l.hAge<legal&&l.partner)once('CN大陆 未到法定婚龄状态已有伴侣',id,l,s.sex);
      if(!region&&l.hAge<legal&&/孩子出生|当了(爸|妈)|生了/.test(t))once('CN大陆 未到法定婚龄生育',id,l,s.sex);
      if(mainland&&l.hAge<16&&!l.inSchool&&l.hAge>=7&&l.sy<9)once('CN大陆 16岁前不在学且未满九年',id,l,'sy='+l.sy+' '+l.job);
      if(mainland&&/离开了学校|供不起|回家帮忙|没有送你|学业停/.test(t)&&l.sy<9){once('CN大陆 未满九年离校句',id,l,'sy='+l.sy);tally('CN未满九年离校句',t);}
      if(/疟疾/.test(t))once('CN 疟疾',id,l);
      if(/战火|难民|征去当兵/.test(t))once('CN 战乱',id,l);
    }
    if(mode==='world'&&l.hAge<18&&/婚|成家|嫁|娶/.test(t)){once('世界 18岁前婚事措辞',id,l,s.sex+' '+b.ko);tally('世界<18婚句',t);}
    if(mode==='world'&&l.hAge<15&&/成为|打工|挣钱|干活|找到了工作/.test(t)){once('世界 15岁前工作措辞',id,l,b.ko);tally('世界<15工作句',t);}
    const orphan=l.mGone!=null&&l.fGone!=null;
    if(orphan&&/给家里|爸妈|父母|家里人轮流|年夜饭/.test(t)&&!/去世/.test(t)){once('父母双亡后仍出现父母/家里',id,l);tally('父母矛盾',t);}
    if(!l.kids&&/孩子问|孩子们|带着孩子|孙辈|晚辈/.test(t)){once('无子女却出现子女/孙辈',id,l);tally('子女矛盾',t);}
    if(l.kids&&!l.gk&&/孙辈/.test(t)&&!/第一个孙辈|有了/.test(t)){once('无孙辈却出现孙辈',id,l);tally('孙辈矛盾',t);}
    if(!l.partner&&/伴侣|老伴|爱人/.test(t)&&!/去世|遇见|分开|离|没有/.test(t)){once('无伴侣却出现伴侣/老伴',id,l);tally('伴侣矛盾',t);}
    if(!l.inSchool&&l.hAge<23&&/晚自习|月考|同桌|体育课|运动会|奖状|放学|卷子|考试没考好|班会|学校操场|上学|班里/.test(t)&&!/离开|没有送|关了门|学业/.test(t)){once('不在学却出现校园句',id,l,'['+l.job+']');tally('校园矛盾',t);}
    if((!l.jobKind||l.jobKind==='farm')&&l.hAge>=16&&/加班|同事|搭档|工作的城市|下班|上班的地方|工作上/.test(t)&&!/老同事/.test(t)){once('无工作/务农/退休却出现上班句',id,l,'['+l.job+']');tally('上班矛盾',t);}
    if((l.war||l.refugee)&&!isEvent&&/自然醒|新衣服|长假|喜酒|老家|修好了家里|新邻居|新电视|搬了一次家|种下一棵|放了几天假/.test(t)){once('战乱/难民营里的平常句',id,l);tally('战乱矛盾',t);}
    if(/在城里上学/.test(t)&&l.hAge<6)once('未到学龄在城里上学',id,l);
    if(/请假/.test(t)&&!l.jobKind){once('无工作却请假',id,l,'['+l.job+']');}
    if(/回到地里/.test(t)&&l.urban)once('城里人回到地里',id,l,l.city);
    if(/干活时受|干活时受伤/.test(t)&&!l.jobKind)once('无工作却干活受伤',id,l,'['+l.job+']');
    if(/先改善作息/.test(t))once('仍有 先改善作息',id,l);
    if(/抑郁/.test(t)&&l.hAge<18)once('未成年抑郁症',id,l);
    if(/有人能带你去/.test(t))once('仍有 有人能带你去',id,l);
    if(/[가-힯]|[A-Za-z]{3,}/.test(t))once('正文含韩文/拉丁字母',id,l);
    if(/：[^。]{1,20}。$/.test(t)&&!/停一停/.test(t))tally('抉择记录格式(T17)',t);
  }
  if(cancers.size>=2)once('一生两种以上癌症',id,null,[...cancers].join('、'));
  if(/[A-Za-z가-힯぀-ヿ]/.test(s.name))once('名字含外文字母',id,null,s.name);
  const bio=JSON.stringify([E.biography(s),E.summary(s),E.memorial(s)]);
  for(const [k,re] of Object.entries({'生平:当务农':/当务农|务农的人生/,'生平:最穷的':/最穷的/,'生平:相处过(伤)':/和(摔伤|车祸受伤|干活时受伤)相处/,'生平:大半辈子':/大半辈子/}))if(re.test(bio)){if(k!=='生平:大半辈子'||s.age<40)once(k,id,null,bio.match(re)[0]+' 享年'+s.age);}
  if(rep[mode]){rep[mode][0]+=reps;rep[mode][1]+=reps>0?1:0;rep[mode][2]++;}
  return bio;
}
for(const mode of ['china','world'])for(let i=0;i<N;i++){const seed=40000+i*7+(mode==='china'?0:1);const {s,lines}=run({seed,mode,theme:i%7});check(mode,seed,s,lines);}
console.log('== 主样本 china',N,'world',N);
for(const k of Object.keys(stat).sort((a,b)=>stat[b]-stat[a])){console.log(`${k}: ${stat[k]}`);for(const e of ex[k])console.log('    '+e);}
for(const m of ['china','world'])console.log(`重复日常句 ${m}: 平均每生 ${(rep[m][0]/rep[m][2]).toFixed(2)} 句，${(100*rep[m][1]/rep[m][2]).toFixed(1)}% 的人生出现`);
for(const k of Object.keys(txt)){const top=Object.entries(txt[k]).sort((a,b)=>b[1]-a[1]).slice(0,k.startsWith('抉择')?6:8);console.log('--',k,'(不同句',Object.keys(txt[k]).length,')');for(const [t,n] of top)console.log('    '+n+'× '+t.slice(0,80));}
// ---- HK / Macau / Taiwan
const ML=/春运|国庆|晚会|购物节|高考|中考|户口|老家|乡村|务农|种地|地里|全国|世界银行|城乡居民|医保|公务员|留守|外省|进城|年夜饭|广场上|随多少礼|晚自习|月考|国家|国籍|出国|省|特别行政区|上坟|拜年|暖气|农村|村/;
for(const r of ['香港','澳门','台湾']){const hits={};let rural=0,farm=0,stats=0,n=300,bios={};
  for(let i=0;i<n;i++){const seed=70000+i*11;const {s,lines}=run({seed,mode:'china',country:'CN-'+r,theme:i%7});
    if(!s.urban||/乡村/.test(lines[0].text))rural++;
    let f=false,st=false;
    for(const l of lines){if(l.abroad)continue;const t=l.text;if(/务农|种地|地里/.test(t))f=true;if(/全国|世界银行/.test(t))st=true;const m=t.match(ML);if(m){const key=t.replace(/\d+/g,'N').slice(0,70);hits[key]=hits[key]||[0,seed,l.hAge];hits[key][0]++;}}
    if(f)farm++;if(st)stats++;
    const bio=JSON.stringify([E.biography(s),E.summary(s),E.memorial(s)]);const bm=bio.match(/[^"，。]{0,14}(乡村|务农|种地|锄头|国家|全国|省)[^"，。]{0,10}/);if(bm)bios[bm[0]]=(bios[bm[0]]||0)+1;
    if(i===0)console.log(`\n== ${r} 首句: ${lines[0].text}`);
  }
  console.log(`${r} 300段: 乡村出生 ${rural}，出现务农/种地 ${farm}，出现全国/世界银行统计 ${stats}`);
  for(const [t,[c,sd,a]] of Object.entries(hits).sort((a,b)=>b[1][0]-a[1][0]).slice(0,22))console.log(`   ${c}× [seed ${sd} ${a}岁] ${t}`);
  console.log('   生平/卡片命中:',JSON.stringify(Object.entries(bios).slice(0,6)));
}
