// 把 Scene.paint 的结果转成 SVG 总览图，用来在没有引擎的环境里检查画面。
// 用法：node tools/scene-preview.cjs [输出.svg]   （rsvg-convert 可再转成 PNG）
const fs=require('fs'),path=require('path');const S=require('../assets/scripts/Scene.js');
const svgOf=(sc,ox,oy,k)=>sc.ops.map(o=>{const f=`fill="${o.fill}"`+(o.a<1?` fill-opacity="${o.a}"`:'');
 if(o.t==='r')return `<rect x="${ox+o.x*k}" y="${oy+o.y*k}" width="${o.w*k}" height="${o.h*k}"${o.r?` rx="${o.r*k}"`:''} ${f}/>`;
 if(o.t==='c')return `<circle cx="${ox+o.x*k}" cy="${oy+o.y*k}" r="${o.r*k}" ${f}/>`;
 if(o.t==='e')return `<ellipse cx="${ox+o.x*k}" cy="${oy+o.y*k}" rx="${o.rx*k}" ry="${o.ry*k}" ${f}/>`;
 const pts=[];for(let i=0;i<o.pts.length;i+=2)pts.push((ox+o.pts[i]*k)+','+(oy+o.pts[i+1]*k));return `<polygon points="${pts.join(' ')}" ${f}/>`;}).join('');
const fam=(age,sex,extra=[])=>[{role:'me',age,sex},...extra];
const P=(a)=>[{role:'mother',age:a+26,sex:'女'},{role:'father',age:a+28,sex:'男'}];
const cases=[
 ['出生 · 乡下土屋',{stage:'baby',place:'home',home:'hut',land:'loess',people:fam(0,'女',P(0))}],
 ['童年 · 水乡',{stage:'kid',place:'home',home:'cottage',land:'water-town',people:fam(5,'男',P(5))}],
 ['留守 · 丘陵',{stage:'kid',place:'field',home:'cottage',land:'hills',people:[{role:'me',age:8,sex:'女'},{role:'grandparent',age:70,sex:'女'}]}],
 ['上学 · 北方平原',{stage:'school',place:'classroom',home:'cottage',land:'north-plain',people:fam(10,'男')}],
 ['大学 · 城市',{stage:'uni',place:'campus',home:'flat',land:'north-city',urban:true,people:fam(20,'女')}],
 ['进厂 · 南方城市',{stage:'adult',place:'factory',home:'dorm',land:'south-city',urban:true,people:fam(22,'男')}],
 ['宿舍',{stage:'adult',place:'home',home:'dorm',land:'south-city',urban:true,people:fam(24,'女')}],
 ['工地 · 山城',{stage:'adult',place:'site',home:'flat-small',land:'mountain-city',urban:true,people:fam(30,'男')}],
 ['写字楼 · 江城',{stage:'adult',place:'office',home:'flat',land:'river-city',urban:true,people:fam(34,'女',[{role:'partner',age:36,sex:'男'}])}],
 ['开店 · 海边',{stage:'adult',place:'shop',home:'house',land:'coast',people:fam(40,'女',[{role:'partner',age:41,sex:'男'},{role:'child',age:9},{role:'child',age:4}])}],
 ['手艺 · 喀斯特',{stage:'adult',place:'workshop',home:'cottage',land:'karst',people:fam(45,'男',[{role:'child',age:15}])}],
 ['务农 · 草原',{stage:'adult',place:'field',home:'cottage',land:'grassland',people:fam(38,'男',[{role:'partner',age:36,sex:'女'}])}],
 ['街上 · 热带',{stage:'kid',place:'street',home:'house',land:'tropical',people:fam(11,'女')}],
 ['拥挤的楼',{stage:'adult',place:'home',home:'crowded',land:'south-city',urban:true,mood:'low',people:fam(28,'男')}],
 ['买了房',{stage:'adult',place:'home',home:'flat-own',land:'north-city',urban:true,people:fam(36,'女',[{role:'partner',age:37,sex:'男'},{role:'child',age:3}])}],
 ['两层小楼 · 盆地',{stage:'adult',place:'home',home:'house',land:'basin',people:fam(50,'男',[{role:'partner',age:48,sex:'女'}])}],
 ['高原',{stage:'adult',place:'home',home:'cottage',land:'plateau',people:fam(27,'女')}],
 ['沙漠边',{stage:'adult',place:'home',home:'hut',land:'desert',people:fam(33,'男')}],
 ['东北',{stage:'school',place:'classroom',home:'cottage',land:'northeast',people:fam(14,'女')}],
 ['退休 · 公园',{stage:'elder',place:'park',home:'flat',land:'river-city',urban:true,people:fam(68,'男',[{role:'partner',age:66,sex:'女'}]),grandchildren:2}],
 ['晚年 · 院子',{stage:'elder',place:'yard',home:'cottage',land:'hills',frail:true,people:fam(82,'女')}],
 ['战乱',{stage:'adult',place:'war',home:'house',land:null,people:fam(25,'男',[{role:'child',age:5}])}],
 ['难民营',{stage:'adult',place:'home',home:'camp',land:null,people:fam(31,'女',[{role:'child',age:7},{role:'child',age:2}])}],
 ['世界 · 城市',{stage:'adult',place:'office',home:'flat',land:null,urban:true,people:fam(29,'女')}],
 ['世界 · 乡村',{stage:'kid',place:'home',home:'hut',land:null,people:fam(6,'男',P(6))}],
 ['告别',{stage:'elder',place:'memorial',home:'house',land:'hills',people:fam(79,'男')}],
];
const k=1.8,cw=360*k,H=115,ch=H*k,cols=3,gap=16,lab=26,rows=Math.ceil(cases.length/cols);
let out=`<svg xmlns="http://www.w3.org/2000/svg" width="${cols*(cw+gap)+gap}" height="${rows*(ch+lab+gap)+gap}"><rect width="100%" height="100%" fill="#EEF1F6"/>`;
cases.forEach(([name,m],i)=>{const x=gap+(i%cols)*(cw+gap),y=gap+Math.floor(i/cols)*(ch+lab+gap);const sc=S.paint({mood:'mid',...m},H,i*977+11);
 out+=`<clipPath id="c${i}"><rect x="${x}" y="${y}" width="${cw}" height="${ch}" rx="14"/></clipPath><g clip-path="url(#c${i})">${svgOf(sc,x,y,k)}</g><text x="${x+4}" y="${y+ch+19}" font-size="15" font-family="Noto Sans CJK SC, sans-serif" fill="#27304A">${name}</text>`;});
out+='</svg>';const file=process.argv[2]||path.join(__dirname,'..','art','evidence','scenes.svg');fs.writeFileSync(file,out);console.log(file,cases.length);
