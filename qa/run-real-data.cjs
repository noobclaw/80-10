// QA only: generated Data.js stays local. No rule mutation or substituted data.
const fs=require('fs'),path=require('path'),crypto=require('crypto');
const root=path.resolve(__dirname,'..'),D=require('../assets/scripts/Data.js'),E=require('../assets/scripts/Engine.js');
if(D.dataInfo.kind!=='worldbank')throw Error('World Bank data required');
E.bindStorage({getItem:()=>null,setItem:()=>{}});
const N=2000,rows=[];
function live(country,seed){const s=E.newPerson({country,seed,auto:true});s.mode='life';for(let i=0;i<400&&s.mode==='life';i++){E.nextDecision(s);if(s.pending)E.choose(s,0);}return s;}
for(const c of D.countries.slice(0,20)){
 const r={id:c.id,name:c.ko,lives:N,finished:0,ageSum:0,under5:0,through5:0,schoolSum:0,war:0,refugee:0,abroad:0,remarried:0,causes:{}};
 for(let i=0;i<N;i++){
  const s=live(c.id,1000+i*7919);if(s.mode!=='result')continue;r.finished++;r.ageSum+=s.age;r.under5+=s.age<5;r.through5+=s.age<=5;r.schoolSum+=s.schoolYears;
  r.war+=s.history.some(h=>h.text.startsWith('战火'));r.refugee+=s.history.some(h=>h.text.includes('难民营'));r.abroad+=s.abroad!=null;r.remarried+=!!s.flags.remarried;r.causes[s.cause]=(r.causes[s.cause]||0)+1;
 }
 const rate=k=>+(r[k]/N*100).toFixed(2);
 rows.push({id:c.id,name:c.ko,lives:N,finished:r.finished,meanAge:+(r.ageSum/N).toFixed(3),le:c.le,ageDelta:+(r.ageSum/N-c.le).toFixed(3),flagOver4:Math.abs(r.ageSum/N-c.le)>4,under5PerThousand:r.under5/N*1000,through5PerThousand:r.through5/N*1000,u5:c.u5,meanSchoolYears:+(r.schoolSum/N).toFixed(3),eys:c.eys,warPercent:rate('war'),refugeePercent:rate('refugee'),abroadPercent:rate('abroad'),remarriedPercent:rate('remarried'),topCauses:Object.entries(r.causes).sort((a,b)=>b[1]-a[1]).slice(0,5)});
 process.stderr.write(c.id+' complete\n');
}
const fields=['id','ko','le','u5','eys','conf','mig'];
const report={date:'2026-12-08',dataSHA256:crypto.createHash('sha256').update(fs.readFileSync(path.join(root,'assets/scripts/Data.js'))).digest('hex'),retrieved:D.dataInfo.retrieved,countryCount:D.countries.length,optionalSeries:D.dataInfo.assumptions.optionalSeries,optionalFailed:D.dataInfo.assumptions.optionalFailed,optionalCoverage:Object.fromEntries(Object.keys(D.dataInfo.assumptions.optionalSeries).map(k=>[k,{areasWithValue:D.countries.filter(c=>Number.isFinite(c[k])).length,areasWithRawIndicatorYear:D.countries.filter(c=>D.dataInfo.indicatorYears[c.id]?.[k]).length}])),untranslatedNames:D.dataInfo.assumptions.untranslatedNames,samples:['CHN','IND','NGA','JPN','USA','SYR','AFG','BRA','PAK','ETH'].map(id=>Object.fromEntries(fields.map(k=>[k,D.countries.find(c=>c.id===id)?.[k]??null]))),conflictTop15:D.countries.filter(c=>c.conf>0).sort((a,b)=>b.conf-a.conf).slice(0,15).map(c=>({id:c.id,name:c.ko,conf:c.conf})),method:{livesPerArea:N,seed:'1000 + i * 7919, i=0..1999',choice:'auto=true; same live() loop as check-engine.cjs',under5:'age < 5; through5 uses age <= 5 to match existing check and hazard indexing',storage:'discard writes; no accumulated archives',aggregation:'group by birth country; migrants remain in birth cohort; latest indicator years are mixed'},rows};
fs.mkdirSync(path.join(__dirname,'evidence'),{recursive:true});fs.writeFileSync(path.join(__dirname,'evidence/real-data.json'),JSON.stringify(report,null,2));
