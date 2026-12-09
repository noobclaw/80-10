// 60 lives (30 China mode, 30 world mode), varied regions and wealth. Dumps every life and runs automatic checks.
const fs=require('fs'),path=require('path');const {E,Data,run}=require('./lib.cjs');
const out=path.join(__dirname,'out');fs.mkdirSync(out,{recursive:true});
const cn=Data.china.map(c=>c.id);
const chinaPlan=['CN-河南','CN-广东','CN-台湾','CN-香港','CN-澳门','CN-西藏','CN-新疆','CN-北京','CN-上海','CN-贵州','CN-四川','CN-黑龙江','CN-宁夏','CN-内蒙古','CN-山东','CN-湖北','CN-天津','CN-海南','CN-云南','CN-甘肃','CN-青海','CN-广西','CN-福建','CN-浙江','CN-山西','CN-陕西','CN-江西','CN-安徽','CN-吉林','CN-重庆'];
const worldPlan=['IND','NGA','USA','JPN','UKR','ISR','SDN','SYR','COD','BRA','DEU','CHN','PAK','ETH','AFG','RUS','KOR','FRA','SOM','MMR','PSE','XKX','MEX','IDN','EGY','LBN','YEM','GBR','BFA','NER'];
const plan=[...chinaPlan.map((c,i)=>({seed:1000+i*37,mode:'china',country:c,quintile:1+i%5})),...worldPlan.map((c,i)=>({seed:5000+i*53,mode:'world',country:c,quintile:1+(i*2)%5}))];
const issues=[];const flag=(o,kind,l)=>issues.push({seed:o.seed,mode:o.mode,country:o.country,kind,age:l?l.hAge:'',text:l?l.text:''});
let dump='';
for(const o of plan){
  const {s,lines}=run(o);const bio=E.biography(s),mem=E.memorial(s),sum=E.summary(s);
  dump+=`\n===== seed ${o.seed} | ${o.mode} | ${o.country} | q${o.quintile} | ${s.name} ${s.sex} | died ${s.age} ${s.cause}\n`;
  for(const l of lines)dump+=`${String(l.hAge).padStart(3)} ${l.big?'*':' '} ${l.text}   [${l.job}${l.inSchool?'/学':''}${l.partner?'/伴':''}/k${l.alive}${l.mGone!=null?'/母亡':''}${l.fGone!=null?'/父亡':''}${l.war?'/战':''}${l.refugee?'/难':''}${l.abroad?'/外':''}]\n`;
  dump+=`BIO: ${bio.title} | ${bio.lines.join(' ')} ${bio.compare}\nHEAD: ${sum.headline} | edu ${sum.edu} | jobs ${sum.jobs.join('、')}\nPARA: ${bio.paragraphs.map(p=>p.title+'：'+p.text).join(' / ')}\nTHINGS: ${mem.things.map(t=>t.name+'｜'+t.note).join('；')} | 颜色 ${mem.colour.name}：${mem.colour.note}\nLAST: ${mem.last.map(h=>h.text).join(' ')}\n`;
  // ---- automatic checks ----
  const seen=new Map();
  for(const l of lines){
    const t=l.text.replace(/（[^）]*）$/,'');
    if(seen.has(t)&&!/^\d+岁，停一停|你失业了|这一年你还是没找到|你找到了工作|另一份工作|新工作不如|你换了工作|第\d+个孩子|你得了|遇见一个人|又遇见/.test(t))flag(o,'同一生重复',l);seen.set(t,1);
    const orphan=l.mGone!=null&&l.fGone!=null;
    if(orphan&&/爸妈|父母也有|家里人轮流守着|给家里打了个电话|给家里写了一封信|大人吵架/.test(t))flag(o,'父母双亡后仍出现父母',l);
    if(!l.kids&&/孩子问了|孩子们回来|讲给孩子们|带着孩子|孙辈|过年孩子们/.test(t))flag(o,'无子女却出现子女/孙辈',l);
    if(l.kids&&!l.gk&&/孙辈/.test(t)&&!/当上了祖辈|第\d+个孙辈/.test(t))flag(o,'无孙辈却出现孙辈',l);
    if(!l.partner&&/和伴侣为|老伴/.test(t))flag(o,'无伴侣却出现伴侣/老伴',l);
    if(!l.jobKind&&l.hAge>=20&&/加班|同事|工作换了个新搭档|工作上的一件小事|工作的城市/.test(t)&&!/老同事/.test(t))flag(o,'无工作却出现工作日常('+l.job+')',l);
    if(!l.inSchool&&l.hAge<20&&/晚自习|月考|同桌|体育课|运动会|奖状|放学|同学/.test(t))flag(o,'不在学却出现校园日常('+l.job+')',l);
    if(o.mode==='china'&&s.sex==='男'&&/八百米/.test(t))flag(o,'男生测八百米(应为一千米)',l);
    if((l.war||l.refugee)&&/睡到了自然醒|穿上了新衣服|长假|喜酒|抢了一样东西|新电视/.test(t))flag(o,'战乱/难民营中的轻松日常',l);
    if(/在城里上学/.test(t)&&l.hAge<6)flag(o,'未到学龄却“在城里上学”',l);
    if(/商量婚事/.test(t)&&(s.sex==='男'?l.hAge<22:l.hAge<20))flag(o,'低于法定婚龄商量婚事',l);
    if(/孩子出生了/.test(t)&&l.hAge<20)flag(o,'20岁前生育',l);
    if(/老乡叫你一起出去|进了外省的一家工厂|出去打工/.test(t)&&l.hAge<16)flag(o,'未满16岁外出务工',l);
    if(o.mode==='china'&&/离开了学校|回家帮忙/.test(t)&&l.sy<9)flag(o,'中国模式未读完九年义务教育即离校(上了'+l.sy+'年)',l);
    if(/干活时受伤/.test(t)&&!l.jobKind)flag(o,'无工作却“干活时受伤”('+l.job+')',l);
    if(/请假回去照顾/.test(t)&&!l.jobKind)flag(o,'无工作却“请假”('+l.job+')',l);
    if(/回到地里/.test(t)&&l.urban)flag(o,'城里人“回到地里”',l);
    if(o.mode==='china'&&/疟疾/.test(t)&&!l.abroad)flag(o,'中国模式出现疟疾',l);
    if(/国籍|国外|别国|出国/.test(t))flag(o,'国籍/出国措辞（人工看目的地）',l);
  }
  if(/一边当务农|大半辈子务农|一个(最穷|偏穷|中等|偏宽裕|最宽裕)/.test(sum.headline+bio.lines.join('')))flag(o,'生平/一句话人生语病',{hAge:s.age,text:sum.headline+' ｜ '+bio.lines[0]});
  if(mem.things.some(t=>/和(车祸受伤|摔伤|干活时受伤)相处过/.test(t.note)))flag(o,'遗物语病',{hAge:s.age,text:mem.things.map(t=>t.note).filter(n=>/相处过/.test(n)).join()});
}
fs.writeFileSync(path.join(out,'sixty-lives.txt'),dump);
fs.writeFileSync(path.join(out,'sixty-issues.json'),JSON.stringify(issues,null,1));
const by={};for(const i of issues)(by[i.kind.replace(/\(.*\)/,'')]=by[i.kind.replace(/\(.*\)/,'')]||[]).push(i);
for(const [k,v] of Object.entries(by)){console.log(`\n## ${k} ×${v.length}`);for(const i of v.slice(0,6))console.log(`  seed ${i.seed} ${i.country} ${i.age}岁 [${i.kind}] ${i.text}`);}
console.log('\nlives',plan.length,'lines',dump.split('\n').length);
