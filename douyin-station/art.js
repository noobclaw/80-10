// Original illustration ops are bounded by a reusable, picture-sized surface.
import * as Scene from './core/Scene.js'
import * as Moments from './core/Moments.js'
import points from './core/points.json'
import locations from './core/BirthPoints.js'
import {dot, line} from './paper.js'
const cities={...locations,PSE:[.5977,.3228]} // representative point only
const paper='#F7EFE1',red='#C94A29',teal='#739C9D'
function paint(g,model,seed,w,h) {
  const k=w/Scene.WIDTH
  g.save()
  g.scale(k,k)
  g.lineJoin='round'; g.lineCap='round'
  for (const o of Scene.paint(model,h/k,seed).ops) {
    g.beginPath()
    if (o.t==='r') g.rect(o.x,o.y,o.w,o.h)
    else if (o.t==='c') g.arc(o.x,o.y,o.r,0,2*Math.PI)
    else {
      g.moveTo(o.pts[0],o.pts[1])
      for (let i=2;i<o.pts.length;i+=2) g.lineTo(o.pts[i],o.pts[i+1])
      if (o.close) g.closePath()
    }
    if (o.fill) { g.fillStyle=o.fill; g.fill() }
    if (o.stroke) { g.lineWidth=o.lw; g.strokeStyle=o.stroke; g.stroke() }
  }
  g.restore()
}
export function heat(g,s,x,y,w) {
  const step=w/10
  for(let i=0;i<100;i++){
    const v=(s.years||[])[i]
    g.fillStyle=v==null?'#E5D9C5':Moments.heat(v)
    g.fillRect(x+i%10*step,y+Math.floor(i/10)*step,step*.83,step*.83)
  }
}

export function illustration(g,cache,model,seed,b){
  const key=JSON.stringify([seed,model,b.width,b.height])
  cache.resize(b.width,b.height,2)
  if(cache.key!==key){
    refresh(cache,ctx=>paint(ctx,model,seed,b.width,b.height))
    cache.key=key
  }
  g.drawImage(cache.canvas,b.x,b.y,b.width,b.height)
}

function atlas(g,list,china){
  function dot(x,y,r,color) {
    g.fillStyle=color; g.beginPath(); g.arc(x,y,r,0,Math.PI*2); g.fill()
  }
  const project=([x,y])=>china?[185+(x-.787)*1880,100+(y-.315)*1090]:[2+x*356,17+y*182]
  g.strokeStyle='#E5D9C5'; g.lineWidth=.55
  g.beginPath()
  for (let i=0;i<9;i++) {g.moveTo(i*45,0);g.lineTo(i*45,200)}
  for (let i=0;i<5;i++) {g.moveTo(0,i*50);g.lineTo(360,i*50)}
  g.stroke()
  // The source has a solid, isolated scanline across the ocean.
  const cell=(x,y)=>Math.round(x*150)+256*Math.round(y/.015)
  const land=new Set(points.map(p=>cell(...p)))
  for (const p of points) {
    const id=cell(...p)
    if (!land.has(id+256) && !land.has(id-256)) continue
    const [x,y]=project(p)
    if (china) {
      if (x<0||x>360||y<0||y>200) continue
      for (let dx=0;dx<3;dx++) for (let dy=0;dy<3;dy++) dot(x+dx*4.2,y+dy*5.45,1.35,'#9DB4AC')
    } else dot(x,y,1.04,teal)
  }
  // The atlas shows representative places, not administrative boundaries.
  const sorted=list.filter(p=>cities[p.id]).sort((a,b)=>b.b-a.b)
  const pins=sorted.slice(0,china?34:26).map(p=>project(cities[p.id]).concat(1.5+2.9*Math.sqrt(p.b/sorted[0].b)))

  const draw=(target,id,t)=>{
    g=target
    pins.forEach(([x,y,r],i)=>{
      const pulse=(1+Math.sin(t*.0028+i*4))*.5
      dot(x,y,r+2+pulse*4,'rgba(201,74,41,.16)')
      dot(x,y,r+.8,paper); dot(x,y,r-.35+pulse*.5,red)
    })
    if(id){
      const [x,y]=project(cities[id])
      dot(x,y,14+t*.012,'rgba(190,57,21,.2)')
      dot(x,y,9,red);dot(x,y,6,'#fff0bb');dot(x,y,3,red)
      line(g,x,y-7,x,y-29,'#913319',1.6)
      dot(x,y-29,6,'#872b17');dot(x,y-30,5,red);dot(x-1.4,y-31,1.8,'#ffdda1')
    }
  }
  return draw
}
function refresh(cache,draw){
  const ctx=cache.ctx
  ctx.setTransform(cache.scaleX,0,0,cache.scaleY,0,0)
  draw(ctx)
}
export function mapLayer(g,cache,list,china,id,b,t){
  cache.resize(360,200,2)
  if(cache.china!==china){
    cache.china=china
    refresh(cache,ctx=>{
      ctx.clearRect(0,0,360,200)
      cache.pins=atlas(ctx,list,china)
    })
  }
  g.save()
  g.translate(b.x,b.y);g.scale(b.width/360,b.width/360)
  g.drawImage(cache.canvas,0,0,360,200)
  cache.pins(g,id,t)
  g.save();g.translate(23,164)
  for(let i=0;i<4;i++){
    g.beginPath();g.moveTo(0,-14);g.lineTo(3,0);g.lineTo(-3,0)
    g.fillStyle=i===0?red:'#a68c68';g.fill();g.rotate(Math.PI/2)
  }
  g.restore();g.restore()
}
