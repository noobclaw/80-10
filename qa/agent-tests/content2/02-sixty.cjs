// Round 2: 60 full lives (30 China regions, 30 countries) -> out/sixty-lives.txt ; distinct non-daily templates -> out/templates.txt
const fs=require('fs'),path=require('path');const {E,Data,run,root}=require('../content/lib.cjs');
const src=fs.readFileSync(path.join(root,'assets/scripts/Engine.js'),'utf8').split('\n');
const known=new Set();for(const i of [...Array(7).keys()].map(k=>k+133).concat([...Array(6).keys()].map(k=>k+410)))for(const m of (src[i]||'').matchAll(/'([^']{6,})'/g))known.add(m[1]);
for(const r of Data.china)for(const k in r.flavor)for(const l of r.flavor[k])known.add(l.replace(/^[UR]:/,''));
const skip=new Set(['CN-天津','CN-吉林','CN-江西','CN-青海']);const cn=Data.china.filter(r=>!skip.has(r.id)).map(r=>r.id);
const world='IND NGA PAK IDN USA BRA BGD ETH COD PHL EGY VNM JPN RUS MEX TUR IRN DEU GBR FRA ISR PSE UKR KOR PRK MNG XKX SAU ZAF AUS'.split(' ');
const out=[],tpl={},heads=[];let k=0;
for(const [mode,list,base,step] of [['china',cn,3000,41],['world',world,6000,59]])for(const id of list){
  if(!Data.china.concat(Data.countries).find(c=>c.id===id)){heads.push('!! 无此地区 '+id);continue;}
  const seed=base+(k++)*step;const {s,lines}=run({seed,mode,country:id,quintile:1+k%5,theme:k%7});
  const bio=E.biography(s),sum=E.summary(s),mem=E.memorial(s);
  out.push(`\n######## ${mode} ${id} seed ${seed} | ${s.name} ${s.sex} 享年${s.age}`);for(const l of lines)out.push(`${String(l.hAge).padStart(3)}岁 ${l.big?'★':' '} ${l.text}`);
  out.push('生平: '+JSON.stringify(bio));out.push('摘要: '+JSON.stringify(sum));out.push('卡片: '+JSON.stringify(mem));
  heads.push(`${id} #${seed} ${s.name} ${s.sex}${s.age} | ${JSON.stringify(bio).slice(0,330)} | ${JSON.stringify(mem).slice(0,150)}`);
  for(const l of lines){const t=l.text.replace(/（[^）]*）$/,'');if(known.has(t))continue;const n=t.replace(/\d+/g,'N');tpl[n]=tpl[n]||[0,id+'#'+seed+' '+l.hAge+'岁'];tpl[n][0]++;}
}
fs.writeFileSync(path.join(__dirname,'out/sixty-lives.txt'),out.join('\n'));
fs.writeFileSync(path.join(__dirname,'out/templates.txt'),Object.entries(tpl).sort((a,b)=>a[0]<b[0]?-1:1).map(([t,[c,e]])=>`${c}× ${t}   <${e}>`).join('\n'));
console.log(heads.join('\n'));console.log('lives',k,'lines',out.length,'templates',Object.keys(tpl).length);
// names not covered
const src2=src.join('\n');const ids=new Set((src2.match(/const NAME_IDS = \{[\s\S]*?\};/)[0].match(/[A-Z]{3}/g)));
console.log('未列入 NAME_IDS、落到英语名的地区:',Data.countries.filter(c=>!ids.has(c.id)).map(c=>c.id+c.ko).join(' '));
console.log(src[123].slice(0,900));
// specific seeds
for(const [mode,seed,theme,a0,a1] of [['china',47707,(47707-40000)/7%7,10,17],['china',40196,(196/7)%7,17,21],['china',40763,(763/7)%7,18,21]]){const {s,lines}=run({seed,mode,theme});console.log('--',mode,seed,s.sex,E.birthArea(s).ko);for(const l of lines)if(l.hAge>=a0&&l.hAge<=a1)console.log('  ',l.hAge,l.text.slice(0,90),'|sy',l.sy,l.job,'p',l.partner,'k',l.kids);}
for(const seed of [43633,48288]){const {s}=run({seed,mode:'china',theme:((seed-40000)/7)%7});console.log(seed,JSON.stringify(E.summary(s)).slice(0,400));}
// sanity: are the conditional lines still produced at all?
let c={kid:0,old:0,ot:0,sch:0,n:0};for(let i=0;i<600;i++){const {lines}=run({seed:90000+i,mode:i%2?'china':'world',theme:i%7});c.n++;const j=lines.map(l=>l.text).join('|');if(/孩子们回来看你|孩子问了/.test(j))c.kid++;if(/老伴/.test(j))c.old++;if(/加班|同事/.test(j))c.ot++;if(/晚自习|月考/.test(j))c.sch++;}console.log('对照(句子仍会出现的人生数/600):',JSON.stringify(c));
// Taiwan non-birth mainland wording
const hits={};for(let i=0;i<300;i++){const seed=70000+i*11;const {lines}=run({seed,mode:'china',country:'CN-台湾',theme:i%7});for(const l of lines.slice(1)){if(l.abroad)continue;const t=l.text;if(/春运|国庆|晚会|购物节|高考|中考|户口|全国|城乡居民|医保|公务员|留守|外省|年夜饭|广场上|随多少礼|晚自习|月考|国家|国籍|出国|上坟|拜年|村|统测|学测|当兵|兵/.test(t)){const key=t.replace(/\d+/g,'N').slice(0,60);hits[key]=(hits[key]||0)+1;}}}
console.log('台湾(除首句):',JSON.stringify(Object.entries(hits).sort((a,b)=>b[1]-a[1]).slice(0,25)));
