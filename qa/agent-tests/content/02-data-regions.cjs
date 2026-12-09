// How HK / Macau / Taiwan (and other name-sensitive areas) are represented in Data.js.
const path=require('path');const root=path.join(__dirname,'..','..','..');
const D=require(path.join(root,'assets/scripts/Data.js'));const data=D.default||D;
const strip=c=>{const o={...c};delete o.flavor;return o;};
console.log('countries',data.countries.length,'china',data.china.length);
console.log('dataInfo',JSON.stringify(data.dataInfo,null,1).slice(0,2500));
console.log('chinaInfo',JSON.stringify(data.chinaInfo,null,1).slice(0,6000));
for(const id of ['HKG','MAC','TWN','CHN','XKX','PSE','PRK','MNG'])console.log(id,JSON.stringify(data.countries.find(c=>c.id===id)));
for(const id of ['CN-香港','CN-澳门','CN-台湾','CN-河南'])console.log(id,JSON.stringify(strip(data.china.find(c=>c.id===id))));
console.log('china with conf:',data.china.filter(c=>c.conf).map(c=>c.id),'clab:',data.china.filter(c=>typeof c.clab==='number').map(c=>c.id+':'+c.clab).join(','));
console.log('china mig:',[...new Set(data.china.map(c=>c.mig))],'en:',[...new Set(data.china.map(c=>c.en))]);
console.log('countries with conf:',data.countries.filter(c=>c.conf).map(c=>c.ko+':'+c.conf).join(' '));
console.log('names with odd chars / untranslated:',data.countries.filter(c=>/[A-Za-z]/.test(c.ko)).map(c=>c.id+':'+c.ko).join(' | '));
console.log('cities keys CN-*:',Object.keys(data.cities).filter(k=>k.startsWith('CN-')).length, data.cities['CN-台湾'], data.cities['CN-香港'], data.cities['HKG'], data.cities['MAC']);
console.log('all country names:',data.countries.map(c=>c.ko).join('、'));
