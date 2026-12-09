// Print flavour lines grouped by region, from provinces.json; compare with Data.js china[].flavor.
const fs=require('fs'),path=require('path');
const root=path.join(__dirname,'..','..','..');
const pj=JSON.parse(fs.readFileSync(path.join(root,'data/china/provinces.json'),'utf8'));
const D=require(path.join(root,'assets/scripts/Data.js'));const data=D.default||D;
const byFull=new Map((data.china||[]).map(c=>[c.full,c]));
console.log('note:',pj.note,'\nflavorNote:',pj.flavorNote,'\nlandNote:',pj.landNote);
let diff=0;const stat=[];
for(const p of pj.provinces){const c=byFull.get(p.full);const fl=p.flavor||{};
 const n=Object.values(fl).reduce((a,v)=>a+v.length,0),chars=Object.values(fl).flat().join('').length;
 const tags=Object.values(fl).flat().reduce((a,l)=>{a[l.startsWith('U:')?'U':l.startsWith('R:')?'R':'-']++;return a},{U:0,R:0,'-':0});
 stat.push([p.full,n,chars,JSON.stringify(tags),c?c.id:'NOT IN Data.js']);
 console.log(`\n## ${p.full} (${c?c.id:'—'}) region=${p.region} land=${p.land} hukou=${c&&c.hukou} b=${c&&c.b}\n cities: ${(p.cities||[]).join('、')}`);
 for(const k of Object.keys(fl))for(const l of fl[k])console.log(`  [${k}] ${l}`);
 if(c&&JSON.stringify(c.flavor)!==JSON.stringify(fl)){diff++;console.log('  !! Data.js flavor differs:',JSON.stringify(c.flavor));}
}
console.log('\n# stats (region, lines, chars, U/R/any, id)');for(const s of stat)console.log(s.join(' | '));
console.log('Data.js china count',(data.china||[]).length,'json',pj.provinces.length,'flavor diffs',diff);
