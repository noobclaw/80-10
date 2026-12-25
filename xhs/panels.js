const {labels,skin,tiers,describe}=require('./gifts')
const games=[
  ['收纳日子·治愈整理','50 关治愈收纳','叶'],
  ['暴走割草机·解压割草','3D 满屏解压割草','草'],
  ['80亿分之10·人生模拟','随机投胎，写下一生','生'],
  ['线索网格·每日推理','零瞎猜逻辑破案','谜'],
  ['炼金魔药轮盘','暗夜酒馆心理博弈','药'],
  ['拉霸召唤军团','横屏滚轮微调肉鸽','军'],
  ['超级变色龙躲猫猫','涂鸦鸦游戏 · 横屏3D单机捉迷藏','绘'],
  ['阿拉伯市集·大亨','横屏手绘异域经营','市']]
const names=['命运重掷礼','人生加速礼','传记典藏大礼包']
function aim(c){
  const ring=document.getElementById('ring')
  if(!ring)return
  const x=c?c.left+c.width/4:innerWidth-73,y=c?c.top+c.height/2:43
  const size=c?Math.max(38,c.height+10):42
  ring.style.cssText='left:'+x+'px;top:'+y+'px;width:'+size+'px;height:'+size+'px'
  ring.textContent=c?'':'···'
  const arrow=document.getElementById('arc'), h=Math.max(52,Math.min(159,innerHeight*.23-27))
  const w=Math.max(70,Math.min(185,x-24))
  arrow.style.cssText='left:'+(x-w+8)+'px;top:'+(y+size/2+3)+'px;width:'+w+'px;height:'+h+'px'
  const box=document.getElementById('sheet')
  const gap=Math.max(0,arrow.getBoundingClientRect().bottom-document.getElementById('shade').getBoundingClientRect().top)
  box.style.setProperty('--gap',gap+'px')
}
function panels(btn,dialog,host){
  const stock=host.gifts.stock
  function follow(prize){
    const {claimed,counts}=stock()
    const action=claimed?'见面礼已领取':'我已点右上角关注 · 领见面礼<small>（单号限领 1 次）</small>'
    dialog('follow','关注作者',`<div id="ring" aria-hidden="true"></div>
    <svg id="arc" viewBox="0 0 186 160" preserveAspectRatio="none" aria-hidden="true">
      <path d="M12 151 Q147 153 165 19 M127 49 L166 11 L179 63" stroke="#fff3c8" stroke-width="17"/>
      <path d="M12 151 Q147 153 165 19 M127 49 L166 11 L179 63" stroke="#ff832e" stroke-width="10"/>
    </svg>
    <div class="letter"><div class="caption">ONE LIFE　✦　作者来信</div>
    <h2>点右上角 <b>···</b> 就能关注</h2>
    ${prize?'<div class="thanks" role="status"><strong>🎉 感谢关注！<span>'+prize+' 已到账</span></strong>去主页简介还能领 5 组隐藏福利码～</div>':
      '<p>点作者头像进主页，简介里还有 5 组隐藏福利码。</p>'}
    <div class="perks">
      <div><strong><span>✨</span> 新作首发</strong><small>第一时间玩到</small></div>
      <div><strong><span>🎟️</span> 主页放兑换码</strong><small>不定时发福利码</small></div>
      <div><strong><span>🎁</span> 关注就送</strong><small>重掷券×3+黄金祝福</small></div>
    </div>
    ${claimed?'<div class="balance">我的行囊　·　重掷券 ×'+counts[0]+'　黄金祝福 ×'+counts[1]+'</div>':''}
    ${btn('welcome',action,'primary')}
    <div class="followLinks">${btn('redeem','输入主页兑换码','link')} · ${btn('later','稍后关注','link')}</div></div>`,true)
    aim(host.capsule())
  }
  function more(){
    dialog('games','更多游戏',`<div class="books">${games.map(([title,desc,mark],i)=>
      '<div class="book"><span>'+mark+'</span><div><strong>'+title+'</strong>'+(i===2?'<b>当前在玩</b>':'')+'<small>'+desc+'</small></div></div>').join('')}</div>
      <p>点右上角 ··· 再点作者头像，进主页玩全部 8 款。</p>
      <div class="actions">${btn('follow','查看关注指引','dark')+btn('redeem','输入兑换码')}</div>`)
  }
  function inventory(){
    const a=stock()
    return '<div class="stock"><div class="caption">我的行囊</div>'+labels.map((t,i)=>
      '<div class="row">'+t+'<b>× '+a.counts[i]+'</b></div>').join('')+
      '<div class="row">'+skin+'<strong>'+(a.gold?'永久解锁':'未解锁')+'</strong></div></div>'
  }
  function redeem(prize){
    dialog('redeem','福利兑换码',`<p>点右上角 ··· 进入作者主页，简介和置顶笔记会不定时更新福利码。</p>
      ${prize?'<div class="receipt" role="status"><strong>✦　兑换成功　✦</strong><div>'+prize+'</div></div>':''}
      <input id="code" aria-label="福利兑换码" placeholder="输入作者主页获取的兑换码" maxlength="24" autocomplete="off" autocorrect="off" spellcheck="false">
      ${btn('claim','立即兑换','primary')+inventory()}<small>每组限领一次。道具可在出生登记卡使用。</small>`)
  }
  function sharing(result){
    const n=stock().today
    dialog('sharing','今日分享 '+n+'/3',`<p>晒人生、发笔记或分享小工具，收到成功确认后自动领礼。每天零点重置，不分享也能免费玩。</p>
    ${tiers.map((a,i)=>'<div class="tier '+(n===i?'now':'')+'"><strong>'+(i+1)+'/3　'+names[i]+'</strong><b>'+(n>i?'已领取':n===i?'下一份':'')+'</b><small>'+describe(a)+'</small></div>').join('')}
    ${n<3?btn('share',n?'再分享继续送':'分享送东西','primary'):btn('close','今日已领齐','dark')}
    ${n<3&&result?btn('note','发笔记晒人生','link'):''}
    ${inventory()}`)
  }
  return {follow,more,redeem,sharing,aim:()=>aim(host.capsule())}
}
module.exports=panels
