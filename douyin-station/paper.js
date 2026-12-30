import * as Hant from './core/Hant.js'
export const ink='#3A312A',red='#BD4227',teal='#326969',soft='#756253',cream='#fffaf0'
export function panel(g,x,y,w,h,fill,edge='',radius=12,lw=2) {
  g.beginPath()
  g.roundRect(x,y,w,h,radius)
  if(fill){g.fillStyle=fill;g.fill()}
  if(edge){g.strokeStyle=edge;g.lineWidth=lw;g.stroke()}
}
export function dot(g,x,y,r,fill){
  g.fillStyle=fill;g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fill()
}
export function line(g,x,y,X,Y,color='#cfb590',width=2){
  g.beginPath();g.moveTo(x,y);g.lineTo(X,Y);g.strokeStyle=color;g.lineWidth=width;g.stroke()
}
function paper(g,w,h){
  g.fillStyle='#F7EFE1';g.fillRect(0,0,w,h)
  for(let i=-h;i<w;i+=14)line(g,i,0,i+h*.22,h,'rgba(153,98,42,.049)',1)
  for(let i=1;i<5200;i++){
    g.fillStyle=i%2?'rgba(135,85,35,.08)':'rgba(255,255,255,.54)'
    g.fillRect(i*137.7%w,i*i*31.13%h,i%4+1,1)
  }
  for(const x of [19,w-19])line(g,x,0,x,h,'#e1c9a4',1.5)
  for(let y=22;y<h;y+=58){
    dot(g,15,y,5,'#bd9974');dot(g,15,y+1,3,'#986f54')
    line(g,0,y+2,15,y,'#974026',4)
  }
  for(let i=0;i<7;i++)line(g,w-104+i*12,0,w-104+i*12,68-Math.abs(i-3)*-8,i%2?'#c94a29':'#b94124',12)
}

const contains=(b,p)=>p.x>=b.x && p.x<=b.x+b.width && p.y>=b.y && p.y<=b.y+b.height
export function page(draw,enter){
  let app,press,hits=[],sheet,media,flash=0
  function cancelPress(){press=null}
  function onLayout(){
    press=null
    sheet.invalidate();media.invalidate();media.key=null;media.china=null;app.invalidate()
  }
  return {
    mount(a){
      app=a;sheet=a.sheet;media=a.media
      enter?.(a.store)
      onLayout()
    },
    unmount(){press=null},
    cancelPress,onLayout,
    update(dt){flash=Math.max(0,flash-dt);return flash>0},
    onPointer(type,p,e){
      if(type==='pointerdown'){
        if(press){press=null;return}
        const hit=hits.find(b=>contains(b,p))
        if(hit)press={hit,id:e.pointerId,p,t:performance.now()}
        return
      }
      if(!press)return
      if(type==='pointercancel'||press.id!==e.pointerId||Math.hypot(p.x-press.p.x,p.y-press.p.y)>15){
        press=null;app.invalidate();return
      }
      if(type!=='pointerup')return
      const {t,hit}=press
      press=null
      if(performance.now()-t>420||!contains(hit,p))return
      flash=.36
      app.vibrate()
      const result=hit.action()
      app.cue(result==='enter-detail'?'page':result||'page')
      app.invalidate()
      return result
    },
    render(g){
      const {canvas,store,safe}=app
      const sc=Math.min(canvas.width/720,canvas.height/1560)
      const w=canvas.width/sc,h=canvas.height/sc
      const factor=Math.min(1,2048/Math.max(w,h))
      sheet.resize(w*factor,h*factor,1)
      if(sheet.dirty)sheet.render(g,(bg)=>{
        bg.save();bg.scale(factor,factor);paper(bg,w,h);bg.restore()
      })
      g.setTransform(1,0,0,1,0,0)
      g.drawImage(sheet.canvas,0,0,canvas.width,canvas.height)
      app.applyDesignTransform(g)
      hits=[]
      function text(str,x,y,width,height,size=28,color=ink,bold=false,lines=1,min=28){
        let label=String(str).replace(/<[^>]*>/g,'')
        if(store.record.hant)label=Hant.convert(label)
        g.fillStyle=color
        return app.drawFittedText(g,label,x,y,width,height,{fontSize:size,minFontSize:min,
          fontWeight:bold?'bold':'',fontFamily:app.font,maxLines:lines,lineHeight:1.16})
      }
      function band(top,height,max=600){
        const b=app.centeredBand(top-6,top+height+6)
        const width=Math.min(max,b.width-16)
        return {x:b.cx-width/2,y:top,width,height,cx:b.cx,cy:top+height/2}
      }
      function hit(cy,width,height=94){
        return app.placeCenteredHitbox({preferredY:cy,width,height,hardMinWidth:88,avoidGap:10})
      }
      function button(b,label,action,kind='plain',hint=''){
        const {x,y,cx,cy,width,height}=b
        const down=press && press.hit.x===x && press.hit.y===y
        const primary=kind==='red'||kind==='seal', selected=kind==='on'
        const edge=primary?'#942f1a':selected?teal:'#c7a77e'
        const fill=primary?'#C94A29':selected?teal:kind==='gold'?'#f5d394':cream
        const radius=['on','pill'].includes(kind)?height/2:15
        g.save()
        g.translate(0,down?4:0)
        if(!down)panel(g,x,y+5,width,height-5,edge,'',radius)
        panel(g,x,y,width,height-5,fill,edge,radius)
        if(primary)panel(g,x+7,y+7,width-14,height-19,'','#e7aa70',10,1.5)
        let gap=0
        if(kind==='seal' && width>=410){
          gap=72
          dot(g,x+49,cy-2,31,'#9a301e');dot(g,x+49,cy-3,26,'#efaa6b')
          dot(g,x+49,cy-3,23,'#b33720')
          for(let i=0;i<5;i++)line(g,x+36+i*6,cy+9,x+36+i*6,cy-9-Math.abs(i-2)*2,'#ffdd9d',3)
        }
        const color=primary||selected?cream:kind==='gold'?'#7f301b':ink
        text(label,cx+gap/2,cy-(hint?20:2),width-20-gap,hint?48:height-8,36,color,true,hint?1:2,36)
        if(hint)text(hint,cx,cy+23,width-20,38,28,soft)
        g.restore()
        hits.push({...b,action})
      }
      function pair(b,left,right){
        const half=(b.width-14)/2
        for(const [i,args] of [left,right].entries()){
          const x=b.x+i*(half+14)
          button({...b,x,width:half,cx:x+half/2},...args)
        }
      }
      draw({app,g,store,safe,media,band,hit,text,button,pair,flash})
    }
  }
}
