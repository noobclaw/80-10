// Inspect actual API responses as well as optionalFailed (which may miss API errors).
const fs=require('fs'),path=require('path'),D=require('../assets/scripts/Data.js'),base=path.resolve(__dirname,'..');
const responses=Object.fromEntries(Object.entries(D.dataInfo.assumptions.optionalSeries).map(([field,code])=>{const r=JSON.parse(fs.readFileSync(path.join(base,'data-cache',code+'.json'),'utf8'));return[code,{field,metadata:r[0],records:r[1]?.length??0,returnedValues:r[1]?.filter(x=>x.value!=null).length??0,includedAreasWithIndicatorYear:D.countries.filter(c=>D.dataInfo.indicatorYears[c.id]?.[field]).length}]}));
const samples=['CHN','IND','NGA','JPN','USA','SYR','AFG','BRA','PAK','ETH'].map(id=>({id,years:D.dataInfo.indicatorYears[id],eysIsFallback:!D.dataInfo.indicatorYears[id].eys}));
const conflicts=D.countries.filter(c=>c.conf>0).sort((a,b)=>b.conf-a.conf).slice(0,15).map(c=>({id:c.id,name:c.ko,conf:c.conf,battleYear:D.dataInfo.indicatorYears[c.id].btl??null,refugeeYear:D.dataInfo.indicatorYears[c.id].refo??null}));
fs.writeFileSync(path.join(__dirname,'evidence/data-audit.json'),JSON.stringify({responses,samples,conflicts},null,2));
