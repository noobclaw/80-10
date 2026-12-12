'use strict';
// Free text lives only in this local key. Never attach it to an Engine state or lifeCode.
const KEY='one-life.thoughts';
function heat(v){return v<40?'#B5C7C4':v<66?'#E6C27A':'#D97248';}
function read(storage,id){try{const a=JSON.parse(storage.getItem(KEY)||'{}')[id];return Array.isArray(a)?a.filter(t=>t&&Number.isInteger(t.age)&&typeof t.text==='string').map(t=>({age:t.age,text:Array.from(t.text).slice(0,60).join('')})):[];}catch(e){return [];}}
function write(storage,id,age,text){try{let all=JSON.parse(storage.getItem(KEY)||'{}');if(!all||typeof all!=='object'||Array.isArray(all))all={};const a=read(storage,id);a.push({age,text:Array.from(text).slice(0,60).join('')});all[id]=a;storage.setItem(KEY,JSON.stringify(all));return true;}catch(e){return false;}}
function endingCanvas(s,bio,expected,notes,tr=x=>x){
 const c=document.createElement('canvas');c.width=750;const g=c.getContext('2d');if(!g)throw Error('Canvas unavailable');
 const font=(size=27)=>{g.font=size+'px Georgia, "Songti SC", "Noto Serif CJK SC", serif';};
 // Translate before wrapping. A line fragment cannot safely be translated twice.
 const lines=(text,width,size=27)=>{
  font(size);const result=[];
  for(const para of text.split('\n')){
   let line='';
   for(const word of para.match(/[A-Za-zÀ-ž0-9가-힣’.-]+[,!?)]?|.[，。！？、）]?/gu)||[]){
    if(line && g.measureText(line+word).width>width){result.push(line.trimEnd());line='';}
    for(const ch of word){
     if(line && g.measureText(line+ch).width>width){result.push(line);line='';}
     if(line||ch!==' ')line+=ch;
    }
   }
   result.push(line);
  }
  return result;
 };
 const summary=lines(tr(bio.lines.join('\n')+(bio.compare?'\n'+bio.compare:'')),590);
 const noteLines=notes.map(t=>lines(tr(t.age+'岁')+' · '+t.text,550,25));
 const yearsLine=lines(tr(s.year+' — '+(s.year+s.age)+' · '+(s.cause||'这一生走到了终点')),590,26);
 c.height=1030+yearsLine.length*38+summary.length*43+noteLines.reduce((n,a)=>n+a.length*38+52,0)+(notes.length?90:0);
 g.fillStyle='#F6F1E7';g.fillRect(0,0,750,c.height);
 // Deterministic paper fibres; never consume gameplay randomness.
 g.fillStyle='#EDE4D5';for(let i=0;i<1500;i++)g.fillRect((i*193)%750,(i*397)%c.height,1+(i%3),1);
 g.strokeStyle='#9D8365';g.lineWidth=2;g.strokeRect(30,30,690,c.height-60);g.lineWidth=1;g.strokeRect(39,39,672,c.height-78);
 const draw=(v,x,y,size=27,tint='#1F1C18',max=670-x)=>{font(size);g.fillStyle=tint;g.fillText(v,x,y,max);};
 const text=(v,...args)=>draw(tr(v),...args);
 text('一段人生，走到了最后',80,105,25,'#2F6D6A');text(s.name,80,185,58);
 let y=245;for(const line of yearsLine){draw(line,80,y,26,'#6E655A');y+=38;}
 y+=55;const axis=y,at=a=>80+590*Math.min(100,Math.max(0,a))/100;
 g.fillStyle='#DFD5C5';g.fillRect(80,axis,590,5);g.fillStyle='#1F1C18';g.fillRect(80,axis,at(s.age)-80,5);
 g.fillStyle='#C94A29';g.beginPath();g.arc(at(s.age),axis+2,8,0,Math.PI*2);g.fill();text(s.age+'岁 · 终',Math.min(485,Math.max(80,at(s.age)-40)),axis-25,25,'#C94A29');
 if(expected>0){g.fillStyle='#C48A2C';g.fillRect(at(expected),axis-12,2,35);text('预期 '+expected.toFixed(1)+'岁',Math.min(400,Math.max(80,at(expected)-50)),axis+70,22,'#986E2D');}
 for(const a of [0,50,100])text(String(a),at(a)-(a===100?20:8),axis+38,20,'#6E655A',44);
 y=axis+130;text('生平摘要',80,y,29);y+=50;for(const line of summary){draw(line,80,y);y+=43;}
 y+=55;text('每一年的幸福',80,y,29);y+=40;
 const years=s.years||[],bw=590/Math.max(40,years.length);years.forEach((v,i)=>{const h=8+130*Math.max(0,Math.min(100,v))/100;g.fillStyle=heat(v);g.fillRect(80+i*bw,y+145-h,Math.max(1,bw-1),h);});
 y+=185;text('一根柱子是一年 · 低 / 中 / 高',80,y,22,'#6E655A');y+=65;
 if(notes.length){text('此刻的想法',80,y,29);y+=30;noteLines.forEach(a=>{const h=a.length*38+30;g.fillStyle='#F0E2C3';g.fillRect(80,y,590,h);a.forEach((ln,i)=>draw(ln,100,y+35+i*38,25));y+=h+22;});}
 g.strokeStyle='#BCA88C';g.beginPath();g.moveTo(80,c.height-160);g.lineTo(670,c.height-160);g.stroke();text('80亿分之一',80,c.height-105,34);text('八十亿人里，有过这样一个人。',80,c.height-65,20,'#6E655A',505);
 g.fillStyle='#C94A29';g.fillRect(610,c.height-135,60,60);g.strokeStyle='#FFFDF8';g.strokeRect(614,c.height-131,52,52);text('一',621,c.height-90,38,'#FFFDF8');return c;
}
function exportEnding(s,bio,expected,notes,tr=x=>x){try{
 if(typeof document==='undefined')return {ok:false,message:'当前宿主不支持图片保存，请截图留念。'};
 const c=endingCanvas(s,bio,expected,notes,tr),url=c.toDataURL('image/png');const a=document.createElement('a');
 if('download' in a){a.download='one-life-ending-'+s.year+'-'+s.age+'.png';a.href=url;document.body.append(a);a.click();a.remove();return {ok:true};}
 const w=typeof window!=='undefined'&&window.open('','_blank');if(w){const img=w.document.createElement('img');img.src=url;img.alt=tr('结局长图，请长按或右键保存');img.style.width='100%';w.document.body.append(img);return {ok:false,message:'已打开结局长图预览，请长按或右键保存图片。'};}
 return {ok:false,message:'当前宿主无法下载或预览图片，请使用截图保存结局。'};
 }catch(e){return {ok:false,message:'当前宿主未能保存图片，请截图留念，或换浏览器重试。'};}}
module.exports={heat,read,write,endingCanvas,exportEnding};
