const E=require('./Engine.js'), D=require('./Data.js'), Hant=require('./Hant.js')
const Art=require('./art.js'), readHost=require('./xhs-host.js'), national=require('./national.json')
const $=id=>document.getElementById(id), root=$('app'), sheet=$('sheet'), shade=$('shade')
const esc=v=>String(v).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;')
const btn=(key,text,cls='')=>`<button type="button" data-key="${key}" class="${cls}">${text}</button>`
const row=(a,b)=>`<div class="row"><span>${a}</span><strong>${b}</strong></div>`
const tags=['这一生值了','开局地狱难度','下辈子换个地方','平淡就是福']
const attributes=[['health','健康'],['happiness','幸福'],['knowledge','学识'],['relations','人脉']]
const score=s=>Math.round(attributes.reduce((n,[k])=>n+s[k],0)/4)
const tr=v=>prefs.hant?Hant.convert(v):v
const regions=()=>mode==='china'?D.china:D.countries
let host,prefs={},mode='world',page='home',s,tab=0,modal='',fromArchive=false
let atlas,frame,last=0,lastMap=0,toastTimer,tag='',verse='',ai=false,challenge,returnFocus
let board='longevity',period='all',rankToken=0,historyLimit=12
const {day,labels,skin}=require('./gifts')
let sound,panels,busy=false,shownDay=day(),autoShown=false
const stock=()=>host.gifts.stock()
const poster=state=>Art.poster(state,verse,tag,tr,stock().gold)
const icon=path=>'<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+path+'"/></svg>'
const social=()=>'<div class="social">'+btn('pk',icon('M3 7Q3 3 7 3H17Q21 3 21 7V14Q21 18 17 18H11L6 22V18Q3 18 3 14Z M7 9H17M7 13H14')+'评论区晒人生','comment')+btn('note',icon('M12 4H4V21H20V12M9 15L10 11L19 2L22 5L13 14Z')+'分享笔记','note')+'</div>'
function prediction(){
  // Stable for one local day. Never start, overwrite or archive a life for a poster.
  const seed=Math.imul(Number(day().replace(/-/g,'')),2654435761)>>>0
  return E.newPerson({mode,seed,duration:3})
}
const shareButton=()=>btn('sharing','今日分享 '+stock().today+'/3　›','shareCount')
function toolbar(){
  const home=page==='home'
  return '<header class="bar">'+(home?btn('settings','设置','link'):back())+
    btn('games','更多游戏','shelf')+
    btn('mute',prefs.mute?'音乐关':'♫ 音乐开','link')+
    btn('quiet',prefs.quiet?'音效关':'音效开','link')+'</header>'
}
function checkDay(){
  if(day()===shownDay)return
  shownDay=day()
  document.querySelectorAll('.shareCount').forEach(el=>el.textContent=tr('今日分享 '+stock().today+'/3　›'))
  if(modal==='sharing')panels.sharing(page==='result')
}
function extras(){
  return '<nav class="extras">'+shareButton()+btn('follow','关注作者','link')+btn('redeem','兑换码','link')+'</nav>'
}
function birthItems(){
  const counts=stock().counts,g=s.opt.gifts||0
  return '<div class="line traits">初始天赋 · '+({warm:'重感情',driven:'有冲劲',curious:'爱琢磨',lively:'坐不住'}[s.temper])+
    btn('redeem','我的行囊 ›','link')+'</div>'+
    (counts.some(Boolean)||g?'<div class="items">'+['重掷','祝福','探索'].map((name,i)=>
    btn('item-'+i,name+(i&&(g&i)?' ✓':' ×'+counts[i]),i&&(g&i)?'on':'')).join('')+'</div>':'')
}
function item(i){
  const n=stock().counts[i],g=s.opt.gifts||0
  if(i&&(g&i))return toast('本次人生已经使用')
  if(!n)return toast('行囊中暂无'+labels[i])
  const note=['按原出生权重重新抽取出生地与初始天赋，保留已用祝福和探索卡。','本次人生初始健康、幸福、学识各增加 8 点。','活到 8 岁时，解锁「来自星空的信」专属抉择。'][i]
  dialog('item',labels[i],'<p>'+note+'</p>'+btn('use-'+i,'使用 1 张 · 持有 '+n,'primary'))
}
async function use(i){
  if(page!=='birth'||modal!=='item'||i<0||i>2)return
  const g=s.opt.gifts||0
  if(i&&(g&i))return
  busy=true
  try{
    if(!await host.gifts.spend(i))return
    s=E.newPerson({mode,seed:i?s.seed0:undefined,duration:3,gifts:g|i})
    E.save(s);open('birth');sound.cue(i?'award':'spin')
    toast(i?'已使用'+labels[i]:'新的出生登记卡已写好')
  }finally{busy=false}
}
async function distribute(action){
  const state=page==='home'?(action==='share'?null:prediction()):s
  const canvas=state?($('poster')?$('poster').firstChild:poster(state)):null
  const outcome=await host.send(action,canvas,state)
  if(outcome==='preview'){
    dialog('preview','人生战报','<div id="poster"></div><p>暂时无法保存，可截图留念。</p>')
    $('poster').appendChild(canvas)
    return
  }
  if(outcome!==true)return
  const prize=await host.gifts.share()
  if(!prize)return
  sound.cue('award')
  if(page==='home'||page==='result')render()
  if(modal==='sharing')panels.sharing(page==='result')
  toast('已领取 · '+prize+(stock().today===3?'。今日分享福利已领满，明天继续':''))
}
function toast(message){
  clearTimeout(toastTimer);$('toast').textContent=tr(message);$('toast').hidden=false
  toastTimer=setTimeout(()=>{$('toast').hidden=true},2400)
}
function translate(node){
  if(!prefs.hant)return
  const it=document.createTreeWalker(node,NodeFilter.SHOW_TEXT)
  while(it.nextNode())it.currentNode.nodeValue=tr(it.currentNode.nodeValue)
}
let claiming=false,awaySince=null
function leaveGuide(){
  if(awaySince===null)awaySince=Date.now()
}
function returnToGuide(){
  const start=awaySince
  awaySince=null
  if(start!==null&&Date.now()-start>=1200)claimWelcome(true)
}
function guideVisibility(){
  if(document.hidden||document.visibilityState==='hidden')leaveGuide()
  else returnToGuide()
}
function watchGuide(open){
  awaySince=null
  const method=open?'addEventListener':'removeEventListener'
  window[method]('blur',leaveGuide)
  window[method]('focus',returnToGuide)
  document[method]('visibilitychange',guideVisibility)
}
async function claimWelcome(automatic){
  if(modal!=='follow'||claiming||stock().claimed)return
  claiming=true
  watchGuide(false)
  sheet.querySelector('[data-key=welcome]').disabled=true
  try{
    const prize=await host.gifts.claimFollow()
    if(!prize)return
    sound.cue('award')
    if(page==='birth')render()
    if(modal==='follow')panels.follow(prize)
    if(automatic)toast('已自动到账关注见面礼：重抽 +3、金色祝福 +1！')
    else if(modal!=='follow')toast('感谢关注！'+prize+' 已到账')
  }finally{
    claiming=false
    if(modal==='follow'&&!stock().claimed){
      sheet.querySelector('[data-key=welcome]').disabled=false
      watchGuide(true)
    }
  }
}
function close(){
  if(modal==='follow')watchGuide(false)
  modal='';shade.hidden=true;sheet.innerHTML='';root.removeAttribute('aria-hidden')
  if(returnFocus && returnFocus.isConnected) returnFocus.focus()
  returnFocus=null
}
function dialog(key,title,html,locked=false){
  if(modal==='follow')watchGuide(false)
  if (!modal) returnFocus=document.activeElement
  sheet.style.removeProperty('--gap')
  modal=key;shade.hidden=false;shade.className=key;root.setAttribute('aria-hidden','true')
  sheet.setAttribute('aria-label',tr(title))
  sheet.innerHTML=`<header><h2>${title}</h2>${locked?'':btn('close','关闭','link')}</header>${html}`
  translate(sheet);sheet.scrollTop=0
  if(key==='follow'){
    const disabled=stock().claimed||claiming
    sheet.querySelector('[data-key=welcome]').disabled=disabled
    if(!disabled)watchGuide(true)
  }
  const first=sheet.querySelector('button:not(:disabled)')
  if(first)first.focus({preventScroll:true})
}
function open(key){
  if(key!=='home'||page!=='home')$('toast').hidden=true
  close(); page=key;tab=0;historyLimit=12;root.scrollTop=0
  host.keep(key==='life'&&!document.hidden)
  render()
}
function render(){
  atlas=null
  root.className=page
  root.innerHTML=({home,birth,life,result})[page]()
  root.querySelector('.wrap').insertAdjacentHTML('afterbegin',toolbar())
  translate(root)
  draw()
  if (page==='life' && s.pending){decision();sound.cue('fate')}
}
function draw(){
  if ($('atlas')) {
    atlas=Art.atlas($('atlas'),regions(),mode==='china')
    atlas(0)
  }
  if ($('scene')) Art.scene($('scene'),s,page==='birth'?133:125)
  if ($('grid')) Art.grid($('grid'),s)
}
const back=()=>btn('home','‹ 首页','link')
function home(){
  const active=E.load(), ongoing=active&&active.mode!=='result'
  const china=mode==='china', list=regions().slice().sort((a,b)=>b.b-a.b)
  const total=list.reduce((n,c)=>n+c.b,0)
  return `<div class="wrap">

    <div class="spread">
    <section class="cover"><h1>80<span>亿分之</span>10<i>人生</i></h1>
    <p class="subtitle">如果此刻随机投胎，你会落在这个星球的哪里？</p>
    <div class="plate"><div class="caption">出生概率图 <em>✦</em> ${china?'中国':'世界'}</div>
    <canvas id="atlas" aria-label="出生概率点阵地图"></canvas>
    <div class="legend"><b>●</b> 出生热点　·　${list.slice(0,3).map(c=>c.ko+' '+(c.b*100/total).toFixed(1)+'%').join('　')}</div></div>
    </section>
    <section class="launch">
    <div class="seg">${btn('world','世界 177 国',china?'':'on')}${btn('china','中国 34 省',china?'on':'')}</div>
    ${ongoing?`<p class="continuing">${esc(active.name)} · ${E.area(active).ko} · ${active.age} 岁</p>`:''}
    ${btn(ongoing?'resume':'new',ongoing?'继续这一生':'此刻降生','primary big')}
    ${social()}
    ${ongoing?btn('restart','重开一世','link'):''}
    ${extras()}<div class="links">${btn('odds','出生概率榜')+btn('archive','人生珍藏馆')+(host.rank.available()?btn('rank','排行榜'):'')}</div>
    <footer>${host.has('rewardAuthor',9533)?btn('reward','♡ 赞赏作者','link'):''}<small>按出生人数抽取 · 模拟人生仅供体验</small></footer>
    </section></div></div>`
}
function birth(){
  const c=E.birthArea(s), china=s.cn
  const average=china?national:D.countries.reduce((n,v)=>n+v.b*v.le,0)/D.countries.reduce((n,v)=>n+v.b,0)
  return `<div class="wrap">
   <article class="certificate"><div class="spread"><section>
   <h2>出生登记卡 <i>初生</i></h2>
   <canvas id="scene"></canvas>
   <h3>${esc(s.name)}<small>NO. ${s.seed0}</small></h3><p>${esc(s.history[0].text)}</p></section>
   <section>${row('出生年份',s.year+' 年')+row('性别',s.sex)+row(china?'省级行政区':'国家或地区',c.full||c.ko)+row('出生地',(s.urban?'城镇':'乡村')+(s.urban&&s.city!=='城里'?' · '+esc(s.city):''))}
   ${row('家庭收入五分位',`<b>${'●'.repeat(s.quintile)}${'○'.repeat(5-s.quintile)}</b>　第 ${s.quintile} 档`)}
   ${row('当地预期寿命',c.le?c.le.toFixed(1)+' 岁':'暂无数据')+row(china?'全国平均 · 2020':'177 国出生加权均值',average.toFixed(1)+' 岁')}
   ${birthItems()}${btn('begin','开始这一生','primary')}</section></div></article></div>`
}
function life(){
  const fs=E.focuses(s)
  const money=n=>Math.round(n).toLocaleString()
  return `<div class="wrap"><div class="spread"><section>
   <header><strong><b id="age">${s.age}</b> 岁　${s.year+s.age} 年</strong></header>
   <nav class="controls">${btn('pause',s.paused?'播放':'暂停')+[1,2,4].map(n=>btn('speed-'+n,n+'×',s.speed===n?'on':'')).join('')+btn('next','下一抉择','primary')}</nav>
   <div class="track"><div id="year"></div></div>
   <canvas id="scene"></canvas>
   <div class="line"><strong>${esc(s.name)} · ${esc(s.job)}</strong><span>${E.area(s).ko} · ${esc(s.city)}</span></div>
   <div class="stats">${attributes.map(([key,name])=>`<div>${name} <strong>${Math.round(s[key])}</strong><div class="track"><div style="width:${E.clamp(s[key])}%"></div></div></div>`).join('')}</div>
   <div class="line money"><span>资产 ${money(s.assets)}</span><span>年收入 ${money(s.income)} 国际元</span></div>
   </section><section>
   <div class="line"><strong>年度重心</strong><span>${fs.length?E.focusHints[s.focus]:'童年 · 尚无可选重心'}</span></div>
   <div class="focus">${fs.map(k=>btn('focus-'+k,E.focusLabels[k],k===s.focus?'on':'')).join('')}</div>
   <nav class="tabs">${['人生大事记','家人与同刻出生者','百年人生地图'].map((n,i)=>btn('tab-'+i,n,tab===i?'selected':'')).join('')}</nav>
   <article id="notes">${notes()}</article></section></div></div>`
}
function notes(){
  if(tab===2)return `<canvas id="grid"></canvas><p class="center">一格一年，记录前百年的幸福<br>青灰 · 低　暖金 · 中　朱红 · 高</p>`
  if(tab===1)return row('母亲',s.motherGone?'已故':s.mother+s.age+' 岁')+row('父亲',s.fatherGone?'已故':s.father+s.age+' 岁')+
    row('兄弟姐妹',s.siblings+' 人')+row('伴侣',s.partner?'相伴中':'无')+row('孩子 / 孙辈',s.children+' / '+s.grandchildren)+
    '<h3>同刻出生者</h3>'+s.peers.map(p=>row(esc(p.name)+' · '+esc(p.country),esc(p.note))).join('')
  return s.history.slice(0,historyLimit).map(h=>`<div class="event"><b>${h.age} 岁</b><span>${esc(h.text)}</span></div>`).join('')+
    (s.history.length>historyLimit?btn('more','更早的记录','link'):'')
}
function decision(){
  const d=s.pending
  dialog('decision',esc(d.title),`<p>${esc(d.body)}</p>${d.choices.map((o,i)=>btn('choose-'+i,esc(o.label)+(o.hint?'<small>'+esc(o.hint)+'</small>':''),'choice')).join('')}`,true)
}
function fallback(m,mem){
  if(m.age<6)return `${m.bornName}的风轻轻念过你的名字。那双小鞋里，藏着一家人盼过的春天。`
  const item=mem.things[0].name, place=m.moved?'从'+m.bornName+'到'+m.moved:'从'+m.bornName+'出发'
  const thought=m.age<18?'书页还留着你翻过的折角':s.relations>=75?'你记挂过的人，也会记得你':s.knowledge>=75?'好奇心陪你走到了最后一页':
    mem.colour.name==='暖橙'?'你把寻常的日子过出了甜味':'一路风雨，你也曾为自己点灯'
  return `${place}，${m.age}年的光阴收进了${item}里。${thought}。`
}
function result(){
  const m=E.summary(s), mem=E.memorial(s),diff=m.le?(m.age-m.le).toFixed(1):null
  return `<div class="wrap"><header><small>人生终章　·　${s.year} — ${s.year+s.age}</small>${btn('archive','珍藏馆','link')}</header>
  <div class="spread"><section class="endcard">
   <canvas id="scene"></canvas>
   <div class="line"><h2>${esc(s.name)}</h2><span>享年 <b id="age">${s.age}</b> 岁</span></div>
   <div class="summary"><canvas id="grid"></canvas><div>
     <strong>${m.bornName} · ${esc(s.cause)}</strong>
     <p>${diff?'当地预期 '+m.le+' 岁（'+(diff>0?'+':'')+diff+' 年）':'当地预期寿命暂无数据'}</p>
     <p>${esc(m.headline)}</p>圆满分 ${score(s)}　·　${btn('story','生平高光 ›','link')}
   </div></div>
   <small>百年人生地图 · 一格一年，颜色越暖越幸福</small>
  </section><section>
   ${social()}
   <article class="verse"><b id="by">${ai?'AI 人生判词':'人生判词'}</b><p id="verse">${esc(verse)}</p></article>
   <div class="line"><strong>贴一枚感言签</strong>${btn('preview','预览纪念卡 ›','link')}</div>
   <div class="tags">${tags.map((t,i)=>btn('tag-'+i,t,tag===t?'selected':'')).join('')}</div>
   <div class="actions">${btn('save','保存纪念卡')+btn('again','再来一世','dark')}</div>
   ${extras()}<small class="hint">作者主页还有更多免下载小游戏，点右上角可关注追更</small>
  </section></div></div>`
}
function finish(archived=false){
  fromArchive=archived
  const m=E.summary(s),mem=E.memorial(s),current=s
  verse=s.epitaph||fallback(m,mem);ai=!!s.epitaph;tag=s.sticker||''
  open('result')
  if (archived) return
  sound.cue('ending')
  if(!autoShown&&!stock().seen){
    autoShown=true;panels.follow();host.gifts.seen()
  }
  host.retention()
  host.storage.sync(true)
  host.rank.submit(s.age,score(s))
  host.verse(`为虚构人物写两句克制、温暖、具体的中文墓志铭，每句不超22字，以句号结尾，不加标题或引号。${m.bornName}出生，享年${m.age}岁。${m.headline}。${mem.colour.note}。留下${mem.things.map(t=>t.name).join('、')}。`).then(text=>{
    if(!text || s!==current || page!=='result' || fromArchive)return
    ai=true;verse=s.epitaph=text;E.save(s)
    $('by').textContent=tr('AI 人生判词');$('verse').textContent=tr(text)
    if(modal==='preview')preview()
  })
}
function preview(){
  dialog('preview',stock().gold?skin:'人生纪念卡','<div id="poster"></div>'+btn('save','保存纪念卡','primary'))
  $('poster').appendChild(poster(s))
}
function story(){
  const bio=E.biography(s),mem=E.memorial(s)
  dialog('story','生平高光','<p>'+esc(bio.lines.join(''))+'</p>'+mem.things.map(t=>row(t.name,t.note)).join('')+
    bio.paragraphs.map(p=>`<h3>${p.title}</h3><p>${esc(p.text)}</p>`).join(''))
}
function odds(p=0){
  const list=regions().slice().sort((a,b)=>b.b-a.b),total=list.reduce((n,v)=>n+v.b,0)
  dialog('odds','出生概率榜',`<p>${mode==='china'?'中国 34 省级行政区':'世界 177 个国家和地区'} · 按出生人数加权</p>`+
    list.slice(p*12,p*12+12).map((c,i)=>row((p*12+i+1)+'　'+c.ko,(c.b*100/total).toFixed(3)+'%')).join('')+
    pager('odds',p,list.length,12)+`<small>${mode==='china'?D.chinaInfo.note:D.dataInfo.attribution}</small>`)
}
function pager(key,p,n,size){
  return `<div class="line">${p?btn(key+'-'+(p-1),'上一页','link'):'<span></span>'}<small>${p+1} / ${Math.ceil(n/size)}</small>${(p+1)*size<n?btn(key+'-'+(p+1),'下一页','link'):''}</div>`
}
let records=[]
function archive(p=0){
  if (!p)records=E.loadArchive()
  dialog('archive','人生珍藏馆',records.length?records.slice(p*6,p*6+6).map((a,i)=>btn('record-'+(p*6+i),
    `<strong>${esc(a.name)} · ${a.age} 岁</strong><small>${E.birthArea(a).ko}　${esc(E.summary(a).headline)}</small>`,'choice')).join('')+
    pager('archive',p,records.length,6):'<p>走完第一段人生后，再来这里翻阅。</p>')
}
async function ranks(){
  const token=++rankToken
  dialog('rank','排行榜',`<div class="seg">${btn('long','最长寿榜',board==='longevity'?'on':'')+btn('score','圆满分榜',board==='life_score'?'on':'')}</div>
    <div class="tabs">${['总榜','月榜','周榜','日榜'].map((a,i)=>btn('period-'+i,a,period===periods[i]?'selected':'')).join('')}</div>
    <div id="rankList">正在取回榜单…</div><small>圆满分为终局四项属性的平均值，四舍五入。</small>`)
  try {
    const data=await host.rank.list(board,period)
    if(token!==rankToken||modal!=='rank')return
    $('rankList').innerHTML=row('我的名次',esc(data.mine))+(data.rows.length?data.rows.map(r=>row(esc(r.rank)+'　'+esc(r.nickname),esc(r.score))).join(''):'<p>本期还没有人上榜</p>')
    translate($('rankList'))
  } catch(e){
    if(token!==rankToken||modal!=='rank')return
    if(!host.rank.available()){close();render();toast('排行榜暂未开放');return}
    $('rankList').innerHTML=tr('<p>榜单暂时不可用，请稍后再试。</p>')+btn('rank','重试')
  }
}
const periods=['all','month','week','day']
function settings(){
  dialog('settings','手账设置',
    btn('buzz','触感反馈 · '+(prefs.noBuzz?'关':'开'),'choice')+
    btn('lang',prefs.hant?'切换为简体中文':'切換為繁體中文','choice')+
    '<p>数据取自世界银行 WDI 和各地公开统计。模拟结果仅供体验。音乐与音效可在顶部单独开关。</p>')
}
function start(seed,gifts){
  s=E.newPerson({mode,seed,duration:3,gifts})
  E.save(s);open('birth')
}
function restart(replay=false){
  const active=E.load()
  if(active && active.mode!=='result'){
    dialog('restart','重开一世？','<p>开始新的人生会替换当前进度，已珍藏的记录不受影响。</p>'+btn(replay?'accept':'new','确认重开','primary'))
  } else if(replay)accept()
  else start()
}
function accept(){mode=challenge.mode;start(challenge.seed,challenge.gifts);challenge=null}
function changed(){
  if(s.mode==='result')return finish()
  if(s.halt){s.halt=false;s.paused=true;E.save(s)}
  render()
}
async function click(key){
  const [action,str]=key.split('-'),i=Number(str)||0
  switch(action){
    case 'home': if(page==='life')E.save(s);open('home');break
    case 'world':case 'china':mode=action;prefs.mode=mode;host.storage.preferences(prefs);render();break
    case 'games':panels.more();break
    case 'follow':panels.follow();break
    case 'welcome':await claimWelcome(false);break
    case 'later':close();break
    case 'redeem':panels.redeem();break
    case 'claim':{
      busy=true
      try{
        const prize=await host.gifts.redeem($('code').value)
        if(prize){sound.cue('award');render();panels.redeem(prize)}
      }finally{busy=false}
      break
    }
    case 'item':item(i);break
    case 'use':await use(i);break
    case 'sharing':panels.sharing(page==='result');break
    case 'share':case 'note':case 'pk':case 'save':distribute(action);break
    case 'mute':case 'quiet':
      prefs[action]=!prefs[action];host.storage.preferences(prefs);sound.sync();render()
      if(action==='quiet'&&!prefs.quiet)sound.cue('page')
      break
    case 'settings':settings();break
    case 'buzz':case 'lang':{
      const k={buzz:'noBuzz',lang:'hant'}[action]
      prefs[k]=!prefs[k];host.storage.preferences(prefs);render();settings();break
    }
    case 'new':start();break
    case 'restart':case 'again':restart();break
    case 'challenge':restart(true);break
    case 'accept':accept();break
    case 'resume':s=E.load();mode=s.game;open(s.mode);break
    case 'begin':s.mode='life';E.save(s);open('life');break
    case 'pause':s.paused=!s.paused;E.save(s);render();break
    case 'speed':s.speed=i;E.save(s);render();break
    case 'next':E.nextDecision(s);changed();break
    case 'focus':s.focus=str;E.save(s);render();break
    case 'tab':tab=i;render();break
    case 'more':historyLimit+=12;render();break
    case 'choose':close();E.choose(s,i);changed();break
    case 'story':story();break
    case 'preview':preview();break
    case 'tag':tag=tag===tags[i]?'':tags[i];if(!fromArchive){s.sticker=tag;E.save(s)}render();break
    case 'reward':host.reward();break
    case 'close':close();break
    case 'archive':archive(i);break
    case 'record':s=records[i];mode=s.game;finish(true);break
    case 'odds':odds(i);break
    case 'long':case 'score':board=action==='long'?'longevity':'life_score';ranks();break
    case 'period':period=periods[i];ranks();break
    case 'rank':ranks();break
  }
}
function tick(t){
  if(document.hidden)return
  if(atlas && t-lastMap>65 && !matchMedia('(prefers-reduced-motion: reduce)').matches) {atlas(t);lastMap=t}
  if(page==='life'&&!modal&&!s.paused){
    const age=s.age
    E.advance(s,last?Math.min(200,t-last):0)
    if(s.age!==age)changed()
    if($('year'))$('year').style.width=(100*s.part)+'%'
  }
  last=t;frame=requestAnimationFrame(tick)
}
async function init(){
  host=await readHost(toast)
  const layout=host.insets()
  prefs=await host.storage.init()
  await layout
  panels=require('./panels')(btn,dialog,host)
  sound=require('./sound')(prefs)
  setInterval(checkDay,1000)
  mode=prefs.mode==='china'?'china':'world'
  challenge=host.snapshot
  open('home')
  document.addEventListener('click',e=>{
    const b=e.target.closest('button')
    if(busy||!b || (modal&&!sheet.contains(b)))return
    const key=b.dataset.key
    $('toast').hidden=true
    if(!prefs.noBuzz)host.buzz()
    if(!['mute','quiet','use-0','use-1','use-2'].includes(key))sound.cue(['new','again','accept','challenge'].includes(key)?'spin':'page')
    click(key)
  })
  document.addEventListener('keydown',e=>{
    if(!modal||busy)return
    if(e.key==='Enter'&&e.target===$('code')){e.preventDefault();click('claim')}
    if(e.key==='Escape'&&modal!=='decision')close()
    if(e.key==='Tab'){
      const a=sheet.querySelectorAll('button,input'),first=a[0],end=a[a.length-1]
      if(document.activeElement===(e.shiftKey?first:end)){e.preventDefault();(e.shiftKey?end:first).focus()}
    }
  })
  window.addEventListener('resize',()=>{host.insets().then(()=>{draw();panels.aim()});draw()})
  document.addEventListener('visibilitychange',()=>{
    cancelAnimationFrame(frame);last=0;checkDay()
    if(page==='life'){host.keep(!document.hidden);if(document.hidden)E.save(s)}
    if(!document.hidden)frame=requestAnimationFrame(tick)
  })
  window.addEventListener('pagehide',()=>{host.keep(false)})
  if(challenge)dialog('challenge','来自评论区的人生',`<p>${challenge.age?'TA 走过了 '+challenge.age+' 年。':'这是一张今日出生预测。'}你会怎样选？</p>`+btn('challenge','复现 TA 的同命运起点','primary')+btn('close','直接开玩','link'))
  window.render_game_to_text=()=>JSON.stringify({page,mode,modal,inventory:stock(),age:s&&s.age,focus:s&&s.focus,paused:s&&s.paused,decision:s&&s.pending&&s.pending.title})
  host.storage.sync()
  frame=requestAnimationFrame(tick)
}
init()
