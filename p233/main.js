import * as auth from './p233-sdk'
import * as ads from './p233-ad'
import * as publisher from './p233-publisher'
import { stock, change, prefs, savePrefs, gameStorage } from './p233-storage'
import { ranks, submit } from './p233-rank'
import { share } from './p233-share'
const E = require('./Engine.js'),
  D = require('./Data.js'),
  Hant = require('./Hant.js')
const Art = require('./art.js'),
  national = require('./national.json')
const $ = (id) => document.getElementById(id),
  root = $('app'),
  sheet = $('sheet'),
  shade = $('shade')
const esc = (v) =>
  String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const btn = (key, text, cls = '') => `<button type="button" data-key="${key}" class="${cls}">${text}</button>`
const row = (a, b) => `<div class="row"><span>${a}</span><strong>${b}</strong></div>`
const tags = ['这一生值了', '开局地狱难度', '下辈子换个地方', '平淡就是福']
const attributes = [
  ['health', '健康'],
  ['happiness', '幸福'],
  ['knowledge', '学识'],
  ['relations', '人脉'],
]
const score = (s) => Math.round(attributes.reduce((n, [k]) => n + s[k], 0) / 4)
const tr = (v) => (prefs.hant ? Hant.convert(v) : v)
const regions = () => (mode === 'china' ? D.china : D.countries)
let mode = prefs.mode === 'china' ? 'china' : 'world',
  page = 'home',
  s,
  tab = 0,
  modal = '',
  fromArchive = false
function probabilities() {
  const list = regions()
  const total = list.reduce((sum, c) => sum + c.b, 0)
  return list.slice().sort((a, b) => b.b - a.b).map(({ ko, b }) => ({
    name: ko, weight: b, percent: ((b * 100) / total).toFixed(3) + '%',
  }))
}
let animateOdds,
  frame,
  last = 0,
  lastGlow = 0,
  toastTimer,
  tag = '',
  verse = '',
  returnFocus,
  historyLimit = 12,
  rankToken = 0
const labels = ['命运重掷券', '黄金起点祝福卡', '星空探索卡']
const skin = '烫金手账人生档案'
const poster = (state) => Art.poster(state, verse, tag, tr, stock().videos >= 3)
const sound = require('./sound')(prefs, () => auth.restricted || ads.watching())
const social = () => '<div class="social">' + btn('rank', '🏆 排行榜') + btn('share', '📤 分享战报') + '</div>'
function toolbar() {
  const { name, avatar } = auth.profile
  const badge =
    (avatar ? '<img alt="" referrerpolicy="no-referrer" src="' + esc(avatar) + '">' : '<b>旅</b>') +
    '<span>' +
    esc(name || '旅人') +
    '</span>'
  return (
    '<header class="bar">' +
    btn('sync', badge, 'identity') +
    (page === 'home' ? btn('settings', '设置', 'link') : back()) +
    btn('mute', prefs.mute ? '音乐关' : '♫ 音乐开', 'link') +
    btn('quiet', prefs.quiet ? '音效关' : '音效开', 'link') +
    '</header>'
  )
}
function extras() {
  return (
    (auth.canOpenCreatorInfo() ? btn('creator', '创作者', 'link') : '') +
    (publisher.hasActivity() ? btn('activity', '🎁 发行人活动', 'link') : '')
  )
}
function videoButtons() {
  const w = stock(),
    remaining = ads.cap - ads.count()
  if (!ads.available()) return ''
  return (
    '<div class="videos">' +
    ads.placements
      .map((p, i) => btn('ad-' + i, '看激励视频 · ' + p[2] + '<small>' + p[3] + '</small>', 'video'))
      .join('') +
    '<small>' +
    (remaining ? '今日还可领取 ' + remaining + ' 次' : '今日奖励已领满') +
    ' · ' +
    (w.videos >= 3 ? '已解锁' + skin : '再看 ' + (3 - w.videos) + ' 次解锁' + skin) +
    '</small></div>'
  )
}
function bag() {
  const w = stock()
  dialog(
    'bag',
    '我的行囊',
    labels.map((v, i) => row(v, '× ' + w.counts[i])).join('') +
      '<p>在出生登记卡上点选道具。重掷会换一张登记卡，已用祝福和探索卡会保留。</p>' +
      videoButtons() +
      (w.videos >= 3 && !ads.available() ? '<p>已解锁' + skin + '</p>' : ''),
  )
}
function refreshItems() {
  if (page === 'birth') {
    $('inventory').innerHTML = birthItems()
    $('offers').innerHTML = videoButtons()
  }
  if (modal === 'bag') bag()
  refreshDisabled()
  sound.sync()
}
function birthItems() {
  const counts = stock().counts,
    g = s.opt.gifts || 0
  return (
    '<div class="line traits">初始天赋 · ' +
    { warm: '重感情', driven: '有冲劲', curious: '爱琢磨', lively: '坐不住' }[s.temper] +
    btn('bag', '我的行囊 ›', 'link') +
    '</div><div class="items">' +
    ['命运重掷券', '祝福卡', '探索卡']
      .map((name, i) => btn('item-' + i, name + (i && g & i ? ' ✓' : ' ×' + counts[i]), i && g & i ? 'on' : ''))
      .join('') +
    '</div>'
  )
}
function item(i) {
  const n = stock().counts[i],
    g = s.opt.gifts || 0
  if (i && g & i) return toast('本次人生已经使用')
  if (!n) return toast('行囊中暂无' + labels[i])
  const note = [
    '按原出生权重重新抽取出生地与初始天赋，保留已用祝福和探索卡。',
    '本次人生初始健康、幸福、学识各增加 8 点。',
    '活到 8 岁时，解锁「来自星空的信」专属抉择。',
  ][i]
  dialog('item', labels[i], '<p>' + note + '</p>' + btn('use-' + i, '使用 1 张 · 持有 ' + n, 'primary'))
}
function use(i) {
  if (page !== 'birth' || modal !== 'item' || i < 0 || i > 2) return
  const g = s.opt.gifts || 0
  if (i && g & i) return
  if (
    !change((w) => {
      if (!w.counts[i]) return false
      w.counts[i]--
      return true
    }, false)
  )
    return
  s = E.newPerson({ mode, seed: i ? s.seed0 : undefined, duration: 3, gifts: g | i })
  E.save(s)
  open('birth')
  sound.cue(i ? 'award' : 'spin')
  toast(i ? '已使用' + labels[i] : '新的出生登记卡已写好')
}
function toast(message) {
  clearTimeout(toastTimer)
  $('toast').textContent = tr(message)
  $('toast').hidden = false
  toastTimer = setTimeout(() => {
    $('toast').hidden = true
  }, 2400)
}
function translate(node) {
  if (!prefs.hant) return
  const it = document.createTreeWalker(node, NodeFilter.SHOW_TEXT)
  while (it.nextNode()) it.currentNode.nodeValue = tr(it.currentNode.nodeValue)
}
function close() {
  modal = ''
  shade.hidden = true
  sheet.innerHTML = ''
  root.removeAttribute('aria-hidden')
  if (returnFocus && returnFocus.isConnected) returnFocus.focus()
  returnFocus = null
}
function dialog(key, title, html, locked = false) {
  if (!modal) {
    returnFocus = document.activeElement
    returnFocus?.blur()
  }
  modal = key
  shade.hidden = false
  shade.className = key
  root.setAttribute('aria-hidden', 'true')
  sheet.setAttribute('aria-label', tr(title))
  sheet.innerHTML = `<header><h2>${title}</h2>${locked ? '' : btn('close', '关闭', 'link')}</header>${html}`
  translate(sheet)
  sheet.scrollTop = 0
  const first = sheet.querySelector('button:not(:disabled)')
  if (first) first.focus({ preventScroll: true })
}
function open(key) {
  if (key !== 'home' || page !== 'home') $('toast').hidden = true
  close()
  page = key
  tab = 0
  historyLimit = 12
  root.scrollTop = 0
  render()
}
function render() {
  animateOdds = null
  root.className = page
  root.innerHTML = { home, birth, life, result }[page]()
  root.querySelector('.wrap').insertAdjacentHTML('afterbegin', toolbar())
  translate(root)
  refreshDisabled()
  draw()
  if (page === 'life' && s.pending) {
    decision()
    sound.cue('fate')
  }
}
function draw() {
  if ($('distribution')) {
    animateOdds = Art.distribution($('distribution'), probabilities(), mode === 'china', tr)
    animateOdds(0)
  }
  if ($('scene')) Art.scene($('scene'), s, page === 'birth' ? 133 : 125)
  if ($('grid')) Art.grid($('grid'), s)
}
const back = () => btn('home', '‹ 首页', 'link')
function home() {
  const active = E.load(),
    ongoing = active && active.mode !== 'result'
  const china = mode === 'china'
  return `<div class="wrap">

    <div class="spread">
    <section class="cover"><h1>80<span>亿分之</span>10<i>手账</i></h1>
    <p class="subtitle">如果此刻随机投胎，你会落在这个星球的哪里？</p>
    <div class="plate"><div class="caption">出生概率分布 <em>✦</em> ${china ? '中国' : '世界'}</div>
    <canvas id="distribution" role="img" aria-label="${tr('出生概率分布可视化')}"></canvas></div>
    </section>
    <section class="launch">
    <div class="seg">${btn('world', '世界 · 177 地区', china ? '' : 'on')}${btn('china', '中国 · 34 省区', china ? 'on' : '')}</div>
    ${ongoing ? `<p class="continuing">${esc(active.name)} · ${E.area(active).ko} · ${active.age} 岁</p>` : ''}
    ${btn(ongoing ? 'resume' : 'new', ongoing ? '继续这一生' : '此刻降生', 'primary big')}
    ${social()}
    ${ongoing ? btn('restart', '重开一世', 'link') : ''}
    <div class="links">${btn('odds', '出生概率榜') + btn('bag', '我的行囊') + btn('archive', '人生珍藏馆')}</div>
    <nav id="extras">${extras()}</nav>
    <footer><small>按出生人数加权抽取 · 模拟人生仅供体验</small></footer>
    </section></div></div>`
}
function birth() {
  const c = E.birthArea(s),
    china = s.cn
  const average = china
    ? national
    : D.countries.reduce((n, v) => n + v.b * v.le, 0) / D.countries.reduce((n, v) => n + v.b, 0)
  return `<div class="wrap">
   <article class="certificate"><div class="spread"><section>
   <h2>出生登记卡 <i>初生</i></h2>
   <canvas id="scene"></canvas>
   <h3>${esc(s.name)}<small>编号 ${s.seed0}</small></h3><p>${esc(s.history[0].text)}</p></section>
   <section>${row('出生年份', s.year + ' 年') + row('性别', s.sex) + row(china ? '省级行政区' : '国家或地区', c.full || c.ko) + row('出生地', (s.urban ? '城镇' : '乡村') + (s.urban && s.city !== '城里' ? ' · ' + esc(s.city) : ''))}
   ${row('家庭收入五分位', `<b>${'●'.repeat(s.quintile)}${'○'.repeat(5 - s.quintile)}</b>　第 ${s.quintile} 档`)}
   ${row('当地预期寿命', c.le ? c.le.toFixed(1) + ' 岁' : '暂无数据') + row(china ? '全国平均 · 2020' : '177 国出生加权均值', average.toFixed(1) + ' 岁')}
   <div id="inventory">${birthItems()}</div>${btn('begin', '开始这一生', 'primary')}<div id="offers">${videoButtons()}</div></section></div></article></div>`
}
function life() {
  const fs = E.focuses(s)
  const money = (n) => Math.round(n).toLocaleString()
  return `<div class="wrap"><div class="spread"><section>
   <header><strong><b id="age">${s.age}</b> 岁　${s.year + s.age} 年</strong></header>
   <nav class="controls">${btn('pause', s.paused ? '播放' : '暂停') + [1, 2, 4].map((n) => btn('speed-' + n, n + '×', s.speed === n ? 'on' : '')).join('') + btn('next', '下一抉择', 'primary')}</nav>
   <div class="track"><div id="year"></div></div>
   <canvas id="scene"></canvas>
   <div class="line"><strong>${esc(s.name)} · ${esc(s.job)}</strong><span>${E.area(s).ko} · ${esc(s.city)}</span></div>
   <div class="stats">${attributes.map(([key, name]) => `<div>${name} <strong>${Math.round(s[key])}</strong><div class="track"><div style="width:${E.clamp(s[key])}%"></div></div></div>`).join('')}</div>
   <div class="line money"><span>资产 ${money(s.assets)}</span><span>年收入 ${money(s.income)} 国际元</span></div>
   </section><section>
   <div class="line"><strong>年度重心</strong><span>${fs.length ? E.focusHints[s.focus] : '童年 · 尚无可选重心'}</span></div>
   <div class="focus">${fs.map((k) => btn('focus-' + k, E.focusLabels[k], k === s.focus ? 'on' : '')).join('')}</div>
   <nav class="tabs">${['人生大事记', '亲友与同龄人', '百年人生格'].map((n, i) => btn('tab-' + i, n, tab === i ? 'selected' : '')).join('')}</nav>
   <article id="notes">${notes()}</article></section></div></div>`
}
function notes() {
  if (tab === 2)
    return `<canvas id="grid"></canvas><p class="center">一格一年，记录前百年的幸福<br>青灰 · 低　暖金 · 中　朱红 · 高</p>`
  if (tab === 1)
    return (
      row('母亲', s.motherGone ? '已故' : s.mother + s.age + ' 岁') +
      row('父亲', s.fatherGone ? '已故' : s.father + s.age + ' 岁') +
      row('兄弟姐妹', s.siblings + ' 人') +
      row('伴侣', s.partner ? '相伴中' : '无') +
      row('孩子 / 孙辈', s.children + ' / ' + s.grandchildren) +
      '<h3>同刻出生者</h3>' +
      s.peers.map((p) => row(esc(p.name) + ' · ' + esc(p.country), esc(p.note))).join('')
    )
  return (
    s.history
      .slice(0, historyLimit)
      .map((h) => `<div class="event"><b>${h.age} 岁</b><span>${esc(h.text)}</span></div>`)
      .join('') + (s.history.length > historyLimit ? btn('more', '更早的记录', 'link') : '')
  )
}
function decision() {
  const d = s.pending
  dialog(
    'decision',
    esc(d.title),
    `<p>${esc(d.body)}</p>${d.choices.map((o, i) => btn('choose-' + i, esc(o.label) + (o.hint ? '<small>' + esc(o.hint) + '</small>' : ''), 'choice')).join('')}`,
    true,
  )
}
function fallback(m, mem) {
  if (m.age < 6) return `${m.bornName}的风轻轻念过你的名字。那双小鞋里，藏着一家人盼过的春天。`
  const item = mem.things[0].name,
    place = m.moved ? '从' + m.bornName + '到' + m.moved : '从' + m.bornName + '出发'
  const thought =
    m.age < 18
      ? '书页还留着你翻过的折角'
      : s.relations >= 75
        ? '你记挂过的人，也会记得你'
        : s.knowledge >= 75
          ? '好奇心陪你走到了最后一页'
          : mem.colour.name === '暖橙'
            ? '你把寻常的日子过出了甜味'
            : '一路风雨，你也曾为自己点灯'
  return `${place}，${m.age}年的光阴收进了${item}里。${thought}。`
}
function result() {
  const m = E.summary(s),
    mem = E.memorial(s),
    diff = m.le ? (m.age - m.le).toFixed(1) : null
  return `<div class="wrap"><header><small>人生终章　·　${s.year} — ${s.year + s.age}</small>${btn('archive', '珍藏馆', 'link')}</header>
  <div class="spread"><section class="endcard">
   <canvas id="scene"></canvas>
   <div class="line"><h2>${esc(s.name)}</h2><span>享年 <b id="age">${s.age}</b> 岁</span></div>
   <div class="summary"><canvas id="grid"></canvas><div>
     <strong>${m.bornName} · ${esc(s.cause)}</strong>
     <p>${diff ? '当地预期 ' + m.le + ' 岁（' + (diff > 0 ? '+' : '') + diff + ' 年）' : '当地预期寿命暂无数据'}</p>
     <p>${esc(m.headline)}</p>圆满分 <b id="score">${score(s)}</b>　·　${btn('story', '生平高光 ›', 'link')}
   </div></div>
   <small>百年人生格 · 一格一年，颜色越暖越幸福</small>
  </section><section>
   ${social()}
   <article class="verse"><b>人生判词</b><p>${esc(verse)}</p></article>
   <div class="line"><strong>贴一枚感言签</strong></div>
   <div class="tags">${tags.map((t, i) => btn('tag-' + i, t, tag === t ? 'selected' : '')).join('')}</div>
   <div class="actions">${btn('preview', '预览纪念卡') + btn('again', '再来一世', 'dark')}</div>
  </section></div></div>`
}
function finish(archived = false) {
  fromArchive = archived
  verse = fallback(E.summary(s), E.memorial(s))
  tag = s.sticker || ''
  if (!archived) E.save(s)
  open('result')
  if (!archived) {
    sound.cue('ending')
    void submit(Math.round(score(s) * 100 + Math.min(99, s.age)))
  }
}
function preview() {
  dialog(
    'preview',
    stock().videos >= 3 ? skin : '人生纪念卡',
    '<div id="poster"></div><p class="center">截图留念，把这一生收进手账。</p>',
  )
  $('poster').appendChild(poster(s))
}
function story() {
  const bio = E.biography(s),
    mem = E.memorial(s)
  dialog(
    'story',
    '生平高光',
    '<p>' +
      esc(bio.lines.join('')) +
      '</p>' +
      mem.things.map((t) => row(t.name, t.note)).join('') +
      bio.paragraphs.map((p) => `<h3>${p.title}</h3><p>${esc(p.text)}</p>`).join(''),
  )
}
function odds(p = 0) {
  const list = probabilities()
  dialog(
    'odds',
    '出生概率榜',
    `<p>${mode === 'china' ? '中国 34 省级行政区' : '世界 177 个国家和地区'} · 按出生人数加权</p>` +
      list
        .slice(p * 12, p * 12 + 12)
        .map((c, i) => row(p * 12 + i + 1 + '　' + c.name, c.percent))
        .join('') +
      pager('odds', p, list.length, 12) +
      `<small>${mode === 'china' ? D.chinaInfo.note.split('，见 sources')[0] + '。' : D.dataInfo.attribution}</small>`,
  )
}
function pager(key, p, n, size) {
  return `<div class="line">${p ? btn(key + '-' + (p - 1), '上一页', 'link') : '<span></span>'}<small>${p + 1} / ${Math.ceil(n / size)}</small>${(p + 1) * size < n ? btn(key + '-' + (p + 1), '下一页', 'link') : ''}</div>`
}
let records = []
function archive(p = 0) {
  if (!p) records = E.loadArchive()
  dialog(
    'archive',
    '人生珍藏馆',
    records.length
      ? records
          .slice(p * 6, p * 6 + 6)
          .map((a, i) =>
            btn(
              'record-' + (p * 6 + i),
              `<strong>${esc(a.name)} · ${a.age} 岁</strong><small>${E.birthArea(a).ko}　${esc(E.summary(a).headline)}</small>`,
              'choice',
            ),
          )
          .join('') + pager('archive', p, records.length, 6)
      : '<p>走完第一段人生后，再来这里翻阅。</p>',
  )
}
async function board(scope) {
  const token = ++rankToken,
    current = () => token === rankToken && modal === 'rank' && !auth.restricted
  const panel = (body) =>
    dialog(
      'rank',
      '人生圆满榜',
      '<p>圆满分 × 100 + 享年，兼顾高圆满与长寿。享年最多计 99 岁，圆满分取四项属性的平均值并四舍五入。</p>' +
        body,
    )
  panel('<p>正在连接排行榜…</p>')
  const data = await ranks(scope, current)
  if (!current()) return
  if (!data) return panel('<p>排行榜暂不可用。' + auth.authHint() + '</p>')
  const detail = auth.config.leaderboardId && auth.sdk.getMyScore
    ? btn('standing', '我的成绩与附近排名', 'link')
    : ''
  if (data.official) return panel('<p>已打开官方榜单。</p>' + detail)
  const list = Array.isArray(data.items) ? data.items : []
  panel(
    '<div class="seg">' +
      btn('rank-1', '全服', scope !== 2 ? 'on' : '') +
      (auth.profile.friends ? btn('rank-2', '好友', scope === 2 ? 'on' : '') : '') +
      '</div>' +
      (list
        .map((v) =>
          row(esc(v.rank ?? '—') + '　' + esc(v.nickname || '旅人'), esc(v.displayScore ?? v.score ?? '—')),
        )
        .join('') || '<p>本期还没有人上榜。</p>') + detail,
  )
}
// Request these read-only details only after an explicit action in the signed-in board.
async function standing() {
  const { sdk, epoch, config: { leaderboardId } } = auth
  if (modal !== 'rank' || !leaderboardId || !auth.canRank()) return
  const token = ++rankToken
  const panel = (body) => dialog('standing', '我的人生圆满榜', body)
  const current = () => {
    if (token !== rankToken || modal !== 'standing') return false
    if (epoch === auth.epoch && !auth.restricted) return true
    panel('<p>请重新打开排行榜。</p>')
    return false
  }
  panel('<p>正在查询成绩…</p>')
  const query = async (request) => {
    if (!current() || !auth.canRank()) return
    try {
      return await auth.timed(request())
    } catch (e) {
      if (current()) auth.expired(e)
    }
  }
  const [config, mine, nearby, periods] = await Promise.all([
    query(() => sdk.getLeaderboardConfig(leaderboardId)),
    query(() => sdk.getMyScore({ leaderboardId, scope: 1, period: 1 })),
    query(() => sdk.getAroundRank({ leaderboardId, period: 1, aroundSize: 2 })),
    query(() => sdk.listLeaderboardPeriods(leaderboardId)),
  ])
  if (!current()) return
  const lastPeriod = Array.isArray(periods) && periods[0]?.periodId
  const previous = lastPeriod && await query(() =>
    sdk.getMyScore({ leaderboardId, scope: 1, period: 2, historyPeriodId: lastPeriod }),
  )
  if (!current()) return
  const value = (v) => esc(v?.displayScore ?? v?.score ?? '—')
  const neighbors = Array.isArray(nearby?.items) ? nearby.items : []
  panel(
    (config?.ruleDesc ? '<p>' + esc(config.ruleDesc) + '</p>' : '') +
    row('本期成绩', value(mine)) +
    row('全服排名', mine?.rankPending ? '计算中' : esc(mine?.rank ?? nearby?.myRank ?? '—')) +
    (previous ? row('历史成绩', value(previous)) : '') +
    '<h3>附近排名</h3>' +
    (neighbors.map(v => row(esc(v.rank ?? '—') + '　' + esc(v.nickname || '旅人'), value(v))).join('') ||
      '<p>暂无可显示的排名。</p>') + btn('rank', '返回排行榜', 'link'),
  )
}
function report() {
  const text =
    page === 'result'
      ? '我在《80亿分之10》随机投胎到' +
        E.birthArea(s).ko +
        '，活了' +
        s.age +
        '岁，圆满分' +
        score(s) +
        '！来测测你会降生在地球哪里～'
      : '《80亿分之10》按出生人数加权随机投胎，来看看你的下一世！'
  const origin = page
  void share(
    text,
    (value) => {
      if (origin === page && !modal)
        dialog('share', '分享战报', '<p id="copy">' + esc(value) + '</p>' + btn('copy', '复制战报', 'primary'))
    },
    toast,
  )
}
function settings() {
  dialog(
    'settings',
    '手账设置',
    btn('buzz', '触感反馈 · ' + (prefs.noBuzz ? '关' : '开'), 'choice') +
      btn('lang', prefs.hant ? '切换为简体中文' : '切換為繁體中文', 'choice') +
      '<p>数据取自世界银行 WDI 和各地公开统计。模拟结果仅供体验。音乐与音效可在顶部单独开关。</p>',
  )
}
function start(seed, gifts) {
  s = E.newPerson({ mode, seed, duration: 3, gifts })
  E.save(s)
  open('birth')
}
function restart() {
  const active = E.load()
  if (active && active.mode !== 'result') {
    dialog(
      'restart',
      '重开一世？',
      '<p>开始新的人生会替换当前进度，已珍藏的记录不受影响。</p>' + btn('new', '确认重开', 'primary'),
    )
  } else start()
}
function changed() {
  if (s.mode === 'result') return finish()
  if (s.halt) {
    s.halt = false
    s.paused = true
    E.save(s)
  }
  render()
}
async function click(key) {
  const [action, str] = key.split('-'),
    i = Number(str) || 0
  switch (action) {
    case 'home':
      if (page === 'life') E.save(s)
      open('home')
      break
    case 'world':
    case 'china':
      mode = action
      prefs.mode = mode
      savePrefs()
      render()
      break
    case 'bag':
      bag()
      refreshDisabled()
      break
    case 'ad':
      ads.watch(i, toast)
      break
    case 'sync': {
      dialog('account', '旅人账号', '<p>正在同步头像与昵称…</p>')
      await auth.login()
      if (modal === 'account' && !auth.restricted)
        dialog('account', esc(auth.profile.name || '旅人'), '<p>' + auth.authHint() + '</p>')
      break
    }
    case 'activity':
      void publisher.openActivity()
      break
    case 'creator':
      if (auth.canOpenCreatorInfo())
        try {
          await auth.sdk.openCreatorInfo()
        } catch {
          toast('暂时无法打开创作者主页')
        }
      break
    case 'standing':
      void standing()
      break
    case 'rank':
      void board(i)
      break
    case 'share':
      report()
      break
    case 'copy':
      try {
        await navigator.clipboard.writeText($('copy').textContent)
        toast('战报已复制')
      } catch {
        toast('请长按文案手动复制')
      }
      break
    case 'item':
      item(i)
      break
    case 'use':
      use(i)
      break
    case 'mute':
    case 'quiet':
      prefs[action] = !prefs[action]
      savePrefs()
      sound.sync()
      render()
      if (action === 'quiet' && !prefs.quiet) sound.cue('page')
      break
    case 'settings':
      settings()
      break
    case 'buzz':
    case 'lang': {
      const k = { buzz: 'noBuzz', lang: 'hant' }[action]
      prefs[k] = !prefs[k]
      savePrefs()
      render()
      settings()
      break
    }
    case 'new':
      start()
      break
    case 'restart':
    case 'again':
      restart()
      break
    case 'resume':
      s = E.load()
      mode = s.game
      open(s.mode)
      break
    case 'begin':
      s.mode = 'life'
      E.save(s)
      open('life')
      break
    case 'pause':
      s.paused = !s.paused
      E.save(s)
      render()
      break
    case 'speed':
      s.speed = i
      E.save(s)
      render()
      break
    case 'next':
      E.nextDecision(s)
      changed()
      break
    case 'focus':
      s.focus = str
      E.save(s)
      render()
      break
    case 'tab':
      tab = i
      render()
      break
    case 'more':
      historyLimit += 12
      render()
      break
    case 'choose':
      close()
      E.choose(s, i)
      changed()
      break
    case 'story':
      story()
      break
    case 'preview':
      preview()
      break
    case 'tag':
      tag = tag === tags[i] ? '' : tags[i]
      if (!fromArchive) {
        s.sticker = tag
        E.save(s)
      }
      render()
      break
    case 'close':
      close()
      break
    case 'archive':
      archive(i)
      break
    case 'record':
      s = records[i]
      mode = s.game
      finish(true)
      break
    case 'odds':
      odds(i)
      break
  }
}
function tick(t) {
  if (document.hidden) return
  if (animateOdds && !modal && t - lastGlow > 65 && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    animateOdds(t)
    lastGlow = t
  }
  if (!auth.restricted && page === 'life' && !modal && !s.paused) {
    const age = s.age
    E.advance(s, last ? Math.min(200, t - last) : 0)
    if (s.age !== age) changed()
    if ($('year')) $('year').style.width = 100 * s.part + '%'
  }
  last = t
  frame = requestAnimationFrame(tick)
}
function refreshDisabled() {
  if (!ads.available()) return
  const disabled = ads.watching() || ads.count() >= ads.cap
  document.querySelectorAll('.video').forEach((b) => (b.disabled = disabled))
}
function init() {
  E.bindStorage(gameStorage)
  window.addEventListener('playrestriction', () => {
    last = 0
    $('toast').hidden = true
    root.inert = shade.inert = auth.restricted
    sound.sync()
    if (!auth.restricted && modal === 'decision') decision()
  })
  const update = () => {
    const bar = root.querySelector('.bar')
    if (bar) bar.outerHTML = toolbar()
    if ($('extras')) $('extras').innerHTML = extras()
  }
  for (const type of ['session233', 'identity233', 'activity233']) window.addEventListener(type, update)
  window.addEventListener('ads233', refreshItems)
  window.addEventListener('storage', (e) => {
    if (e.key === 'one-life.233.wallet.v1') refreshItems()
  })
  window.addEventListener('reward233', (e) => {
    refreshItems()
    toast('命运重掷券 +' + e.detail)
  })
  publisher.initPublisher()
  auth.init233()
  open('home')
  ads.initAds()
  document.addEventListener('click', (e) => {
    const b = e.target.closest('button')
    if (!b || b.disabled || auth.restricted || ads.watching() || (modal && !sheet.contains(b))) return
    const key = b.dataset.key
    $('toast').hidden = true
    if (!prefs.noBuzz && navigator.vibrate) navigator.vibrate(8)
    if (!['mute', 'quiet'].includes(key)) sound.cue(['new', 'again'].includes(key) ? 'spin' : 'page')
    click(key).catch(() => toast('操作未完成，请稍后重试'))
  })
  document.addEventListener('keydown', (e) => {
    if (auth.restricted || ads.watching() || e.repeat) {
      e.preventDefault()
      return
    }
    if (!modal) return
    if (e.key === 'Escape' && modal !== 'decision') close()
    if (e.key === 'Tab') {
      const a = sheet.querySelectorAll('button:not(:disabled)'),
        first = a[0],
        end = a[a.length - 1]
      if (first && document.activeElement === (e.shiftKey ? first : end)) {
        e.preventDefault()
        ;(e.shiftKey ? end : first).focus()
      }
    }
  })
  window.addEventListener('resize', draw)
  document.addEventListener('visibilitychange', () => {
    cancelAnimationFrame(frame)
    last = 0
    if (page === 'life' && document.hidden) E.save(s)
    if (!document.hidden) frame = requestAnimationFrame(tick)
  })
  frame = requestAnimationFrame(tick)
  window.ready = true
}
init()
