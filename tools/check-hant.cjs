// 繁体对照表的检查：表是否生成、常见的一简对多繁有没有转对、转换后长度不变、没有漏转的常用简体字。
const H=require('../assets/scripts/Hant.js');const fails=[];const ok=(c,m)=>{if(!c)fails.push(m);};
if(!H.ready()){console.log(JSON.stringify({ready:false,note:'对照表还没生成：python tools/make-hant.py'}));process.exit(0);}
for(const [s,t] of [['以后','以後'],['头发','頭髮'],['出发','出發'],['这里','這裡'],['公里','公里'],['一只猫','一隻貓'],['只有','只有'],['干净','乾淨'],['干活','幹活'],['面条','麵條'],['见面','見面'],['历史','歷史'],['日历','日曆'],['复习','複習'],['恢复','恢復'],['中国','中國'],['80亿分之一','80億分之一']])ok(H.convert(s)===t,s+' → '+H.convert(s)+'（应为 '+t+'）');
const E=require('../assets/scripts/Engine.js');E.bindStorage({getItem:()=>null,setItem:()=>{}});const left=new Map();
for(let i=0;i<60;i++){const s=E.newPerson({auto:true,seed:300+i,mode:i%2?'china':'world'});s.mode='life';for(let k=0;k<400&&s.mode==='life';k++){E.nextDecision(s);if(s.pending)E.choose(s,0);}for(const h of s.history){const t=H.convert(h.text);ok(t.length===h.text.length,'长度变了：'+h.text);for(const ch of t)if('这个们来时会对说过还没见岁国学业习经历养给让从为与间关开门问题东车书买卖钱边远进运动电话语读写乡亲爱岁华'.includes(ch))left.set(ch,(left.get(ch)||0)+1);}}
ok(left.size===0,'转换后仍有简体字：'+[...left.keys()].join(''));
console.log(JSON.stringify({ready:true,fails},null,1));process.exit(fails.length?1:0);
