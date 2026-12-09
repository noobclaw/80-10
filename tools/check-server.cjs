// 起一台临时服务，走一遍提交、列表、读取、献花、改码拒收、未完成拒收、重启后数据还在。
const fs=require('fs'),os=require('os'),path=require('path'),{spawn}=require('child_process');
const root=path.resolve(__dirname,'..'),dir=fs.mkdtempSync(path.join(os.tmpdir(),'life-')),port=18000+Math.floor(Math.random()*2000);
const E=require(path.join(root,'assets/scripts/Engine.js'));E.bindStorage({getItem:()=>null,setItem:()=>{}});
const fails=[],ok=(c,m)=>{if(!c)fails.push(m);};const base=`http://127.0.0.1:${port}`;
const start=()=>new Promise((res,rej)=>{const p=spawn(process.execPath,[path.join(root,'server/index.cjs')],{env:{...process.env,PORT:port,DATA_DIR:dir},stdio:['ignore','pipe','inherit']});p.stdout.on('data',d=>{if(String(d).includes('life server'))res(p);});p.on('exit',c=>rej(new Error('server exited '+c)));});
const j=async(m,u,b)=>{const r=await fetch(base+u,{method:m,headers:{'content-type':'application/json'},body:b?JSON.stringify(b):undefined});return [r.status,await r.json().catch(()=>null)];};
const live=o=>{const s=E.newPerson({auto:true,...o});s.mode='life';for(let i=0;i<400&&s.mode==='life';i++){E.nextDecision(s);if(s.pending)E.choose(s,0);}return s;};
(async()=>{let p=await start();
 const ids=[];for(let i=0;i<8;i++){const s=live({seed:700+i*13,mode:i%2?'china':'world'});const [st,b]=await j('POST','/lives',{code:E.lifeCode(s)});ok(st===201&&b.id,'submit '+i+' → '+st);ids.push(b&&b.id);}
 const s0=live({seed:700});let [st,b]=await j('POST','/lives',{code:E.lifeCode(s0)});ok(st===200&&b.known&&b.id===ids[0],'duplicate not recognised');
 const code=E.lifeCode(s0);[st]=await j('POST','/lives',{code:code.slice(0,-8)+'AAAAAAAA'});ok(st===422||st===400,'tampered code accepted: '+st);
 const young=E.newPerson({seed:5});young.mode='life';for(let i=0;i<3;i++){E.nextDecision(young);if(young.pending)E.choose(young,0);}if(young.mode==='life'){[st]=await j('POST','/lives',{code:E.lifeCode(young)});ok(st===422,'unfinished life accepted: '+st);}
 [st]=await j('POST','/lives',{code:'<script>alert(1)</script>'});ok(st===400,'junk accepted');
 [st,b]=await j('GET','/lives?limit=5');ok(st===200&&b.list.length===5&&b.next,'list');ok(b.list.every(x=>x.name&&x.bornName&&x.age>=0&&!('code'in x)),'list entries malformed');
 const [,b2]=await j('GET','/lives?limit=5&before='+b.next);ok(b2.list.length===3&&!b2.list.some(x=>b.list.some(y=>y.id===x.id)),'paging');
 const [,bc]=await j('GET','/lives?game=china');ok(bc.list.length===4&&bc.list.every(x=>x.game==='china'),'filter by game');
 [st,b]=await j('GET','/lives/'+ids[3]);ok(st===200&&b.code,'get one');const r=E.replay(b.code);ok(r&&r.age===b.age&&r.name===b.name,'served code does not replay to the same life');
 [st,b]=await j('POST','/lives/'+ids[3]+'/flower');ok(st===200&&b.flowers===1,'flower');[st,b]=await j('POST','/lives/'+ids[3]+'/flower');ok(b.flowers===1,'same visitor counted twice');
 [st,b]=await j('GET','/lives/random');ok(st===200&&b.code&&ids.includes(b.id),'random life');[st]=await j('GET','/lives/random?tag=old');ok(st===409,'random with a stale tag');
 [st,b]=await j('POST','/now',{id:'abc123xyz'});ok(st===200&&b.online===1&&b.recent.length&&b.recent[0].kind==='ended','now');[st,b]=await j('POST','/now',{id:'abc123xyz',born:'<b>x</b>'});ok(!b.recent.some(e=>/</.test(e.place)),'made-up place accepted');const place=E.places()[3];[st,b]=await j('POST','/now',{id:'def456uvw',born:place});ok(b.online===1&&b.recent[0].kind==='born'&&b.recent[0].place===place,'birth event');
 [,b]=await j('GET','/lives?limit=1');ok(b.list[0].headline&&b.list[0].card&&b.list[0].card.people.length,'list entries carry headline and card scene');
 { // 安全复查的回归：自由文字、越界家境、同一段人生换写法、伪造地址、超长路径
  const dec=c=>JSON.parse(Buffer.from(c.replace(/-/g,'+').replace(/_/g,'/'),'base64').toString('utf8')),enc=v=>Buffer.from(JSON.stringify(v),'utf8').toString('base64').replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
  const good=E.lifeCode(live({seed:9911})),v=dec(good);
  for(const [name,mut] of [['text in year',x=>{x[4]='加V信 abc'}],['array in year',x=>{x[4]=['a']}],['quintile 9',x=>{x[6]=9}],['quintile text',x=>{x[6]='<b>'}],['seed string',x=>{x[1]=String(x[1])}],['extra element',x=>{x.push('payload')}],['focus __proto__',x=>{x[9]=[[0,'__proto__']]}]].filter(e=>e[1])){const w=JSON.parse(JSON.stringify(v));mut(w);const [c]=await j('POST','/lives',{code:enc(w)});ok(c===422||c===400,'forged code accepted: '+name+' → '+c);}
  const [c1,b1]=await j('POST','/lives',{code:good});const spaced=Buffer.from(JSON.stringify(v,null,1),'utf8').toString('base64').replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');const [c2,b2]=await j('POST','/lives',{code:spaced});ok(c1===201&&c2===200&&b2.known&&b2.id===b1.id,'same life stored twice under another spelling');
  const r1=await fetch(base+'/health',{headers:{'x-real-ip':'x'.repeat(5000)}});ok(r1.status===200,'huge X-Real-IP broke a request');
  const t0=Date.now();const r2=await fetch(base+'/a'+'/'.repeat(15000)+'a').catch(()=>({status:0}));ok(r2.status===414||r2.status===0||r2.status===431,'very long path not rejected: '+r2.status);ok(Date.now()-t0<150,'long path took '+(Date.now()-t0)+' ms');
  const r3=await j('GET','//lives');ok(r3[0]===200,'//lives → '+r3[0]);const r4=await j('GET','/life-api/lives/random');ok(r4[0]===200,'/life-api/lives/random → '+r4[0]); }
 [st,b]=await j('GET','/stats');ok(st===200&&b.lives===9&&b.today===9,'stats');ok(b.top.length&&b.top.every(x=>x.name&&x.n>0&&x.meanAge>=0&&x.realLe>30&&x.realShare>0)&&b.top.reduce((n,x)=>n+x.n,0)<=9,'stats table rows');[st]=await j('GET','/lives/zzzzzzzz');ok(st===404,'missing id');
 p.kill();await new Promise(r=>setTimeout(r,300));p=await start();[st,b]=await j('GET','/lives/'+ids[3]);ok(st===200&&b.flowers===1,'data lost after restart');[st,b]=await j('GET','/health');ok(b.lives===9,'count after restart');
 let limitedAt=0;for(let i=0;i<60&&!limitedAt;i++){const [c]=await j('POST','/lives',{code:'x'.repeat(30)});if(c===429)limitedAt=i;}ok(limitedAt>0,'submit rate limit never triggered');
 p.kill();fs.rmSync(dir,{recursive:true,force:true});console.log(JSON.stringify({fails},null,1));process.exit(fails.length?1:0);})().catch(e=>{console.error(e);process.exit(1);});
