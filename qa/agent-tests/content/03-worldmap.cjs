// Does the dot-matrix world map include Taiwan / Hainan? Prints an ASCII crop of East Asia.
const path=require('path');const pts=require(path.join(__dirname,'..','..','..','assets/resources/world-points.json'));
let minx=9,maxx=-9,miny=9,maxy=-9;for(const [a,b] of pts){minx=Math.min(minx,a);maxx=Math.max(maxx,a);miny=Math.min(miny,b);maxy=Math.max(maxy,b);}
console.log('points',pts.length,'x',minx,maxx,'y',miny,maxy);
const xs=[...new Set(pts.map(p=>p[0]))].sort((a,b)=>a-b),ys=[...new Set(pts.map(p=>p[1]))].sort((a,b)=>a-b);
console.log('distinct x',xs.length,'step',(xs[1]-xs[0]).toFixed(5),'distinct y',ys.length,'step',(ys[1]-ys[0]).toFixed(5));
const set=new Set(pts.map(p=>p[0].toFixed(4)+','+p[1].toFixed(4)));
// full ASCII map
const W=xs.length,H=ys.length;const grid=ys.map(y=>xs.map(x=>set.has(x.toFixed(4)+','+y.toFixed(4))?'#':' ').join(''));
const x0=+process.argv[2]||0,x1=+process.argv[3]||W;for(const row of grid)console.log(row.slice(x0,x1));
