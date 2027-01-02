const E = require('./engine-fantasy')
const { modes, distribution } = require('./data-fantasy')
const { storage, rewards, day, placements } = require('./tap-storage')
const art = require('./art')
const tap = window.tap || {}
const store = storage(tap),
  ads = require('./tap-ad').rewarded(tap, store)
const platform = require('./tap-sdk').sdk(tap, notice)
const shortcut = require('./tap-shortcut').shortcuts(tap, store, refresh, notice)
const $ = (s) => document.querySelector(s)
const main = $('main'),
  shade = $('#shade'),
  sheet = $('section'),
  toast = $('#toast')
let page = 'home',
  modal = '',
  recordId = 0,
  away = false,
  autoFrame,
  autoTimer,
  toastTimer,
  clockDay = day()
const sound = require('./sound')(
  {
    get mute() {
      return store.state.prefs.mute
    },
    get quiet() {
      return store.state.prefs.quiet
    },
  },
  () => away || ads.busy,
)
const wallet = () => store.state.wallet,
  live = () => store.state.live
const current = () => store.state.archive.find((r) => r.id === recordId)
function button(key, text, style = '', disabled = false) {
  return `<button data-key="${key}" class="${style}" ${disabled ? 'disabled' : ''}>${text}</button>`
}
function notice(text) {
  clearTimeout(toastTimer)
  toast.textContent = text
  toast.hidden = false
  toastTimer = setTimeout(() => (toast.hidden = true), 1950)
}
function save(edit) {
  if (store.update(edit)) return true
  notice('未能保存，请检查存储后重试')
  return false
}
function row(...items) {
  return '<div class="row">' + items.join('') + '</div>'
}
function refresh() {
  if (page === 'home' || page === 'birth') render()
  if (modal === 'checkin' || modal === 'bag') open(modal)
  if (modal === 'shortcut' && !shortcut.shortcutVisible()) close()
}
function home() {
  const m = store.state.mode,
    w = wallet(),
    resume = !!live()
  return `<div class="hero"><canvas id="cover"></canvas><div><h1>浮世手账</h1><span>重 开 人 生</span></div></div>
 <div class="switch">${modes.map((mode, i) => button('mode-' + i, mode.title + '<small> · ' + mode.list.length + ' ' + mode.unit + '</small>', i === m ? 'active' : '', resume)).join('')}</div>
 <article class="prob"><h3>出生概率前六名</h3>${art.chart(m)}<p>按架空邦域人丁权重抽取 · 纯属虚构</p></article>
 ${row(button('checkin', '🎁 七日签到', 'gift ' + (w.checkDay !== day() ? 'dot' : '')), shortcut.shortcutVisible() ? button('shortcut', '📱 加桌面领好礼', 'gift dot') : '')}
 ${button('start', resume ? '继续这一生' : '此刻启程', 'primary')}
 <nav>${[
   ['bag', '行囊'],
   ['odds', '概率榜'],
   ['archive', '珍藏馆'],
   ['share', '分享手账'],
 ]
   .map(([id, label], i) => button(id, '<b>' + ['❖', '≋', '✥', '➹'][i] + '</b>' + label))
   .join('')}</nav>`
}
function stats(s) {
  return `<div class="stats">${E.stats.map((k, i) => `<div>${E.labels[i]} <b>${s[k]}</b><span><i style="width:${Math.min(100, s[k])}%"></i></span></div>`).join('')}</div>`
}
const landscape = '<canvas id="scene" width="720" height="252"></canvas>'
function birth(s) {
  const w = wallet()
  return `<article class="birth"><h2>出生登记卡</h2>
 <div class="identity"><strong>${s.name}</strong>${s.sex} · 初生 <em>第 ${store.state.livesDone + 1} 卷</em></div>
 ${landscape}
 <h3>${s.region.name} · ${s.region.town}</h3>
 <p>${s.log[0].text}</p>${stats(s)}
 <div class="talent">✦ 天赋　<b>${s.talent}</b>　<small>${E.focuses[E.talents.indexOf(s.talent)]}时偶有额外收获</small></div></article>
 <div class="heading">开局赠礼 <small>可空手启程</small></div>
 ${['blessing', 'explore'].map((k, i) => button('gift-' + k, `<b>${['黄金起点祝福', '星空探索卡'][i]} × ${w[k]}</b><small>${i ? '八岁时收到星空来信' : '健康、幸福、学识各 +8'}</small><em>${s.gifts[k] ? '已选 ✓' : w[k] ? '选用' : '去行囊'}</em>`, 'item ' + (s.gifts[k] ? 'chosen' : ''))).join('')}
 ${row(button('reroll', '重掷券 × ' + w.reroll, 'plain'), button('begin', '写下第一年', 'primary'))}`
}
function grid(years) {
  return `<div class="heading">百年人生格 <small><i class="low"></i>低　<i class="middle"></i>中　<i class="high"></i>高</small></div><canvas id="grid" aria-label="每格一年的幸福"></canvas>
 <div class="axis"><span>每格一年 · 每行二十年</span><span>已写 ${years.length} 年</span></div>`
}
function life(s) {
  const last = s.log[s.log.length - 1]
  return `<div class="identity"><strong>${s.age} 岁</strong>${s.name} · ${s.job}<em>${s.region.town}</em></div>
 ${landscape}${stats(s)}
 <article class="annual"><div class="heading">年度重心<small>${E.focusHint[s.focus]}</small></div>
 ${row(...E.focuses.map((f, i) => button('focus-' + i, f, s.focus === i ? 'active' : '')))}
 <div class="entry"><b>${last.age}岁</b> ${last.text}</div>${grid(s.years)}</article>
 ${row(button('log', '年记'), button('year', '过一年'), button('skip', '下次抉择', 'primary'))}`
}
function result(r) {
  return `<article class="ending ${wallet().gold ? 'gold' : ''}">
 <h3>人生判词</h3><h2>${r.bio.verdict}</h2>${landscape}
 <div class="identity"><strong>${r.name}</strong>${r.job} · ${r.age} 岁 <em>第 ${r.id} 卷</em></div>
 <p>${r.bio.lines.join('')}</p>
 <div class="tally">幸福 ${r.bio.avg}　星币 ${r.coins}　<b>${r.double ? '双倍' : ''}星印 ${r.bio.points * (r.double ? 2 : 1)}</b></div>
 ${grid(r.years)}</article>
 ${row(button('log', '年记'), button('poster', '纪念海报'), button('restart', live() ? '继续这一生' : '重开人生', 'primary'))}
 ${ads.available && !r.double ? button('ad-4', '▷ 自愿看视频 · 手账双倍星印 · 重掷券 +1', 'link') : ''}`
}
function render() {
  const s = live(),
    r = current()
  $('header').innerHTML =
    (page === 'home' ? '<b>✦　浮世手账</b>' : button('home', '‹ 书封')) +
    button('settings', '♫ 声音') +
    (page === 'home' ? '' : button('bag', '行囊'))
  main.className = page
  main.innerHTML =
    page === 'home' ? home() : page === 'birth' ? birth(s) : page === 'life' ? life(s) : result(r)
  if (page === 'home') art.cover($('#cover'), store.state.mode)
  else {
    const end = page === 'result'
    art.scene($('#scene'), end ? r.scene : E.sceneModel(s), end ? r.seed : s.seed)
    if ($('#grid')) art.heatGrid($('#grid'), end ? r.years : s.years)
  }
}
function cancel() {
  cancelAnimationFrame(autoFrame)
  clearTimeout(autoTimer)
}
function close() {
  cancel()
  modal = ''
  shade.hidden = true
  sheet.innerHTML = ''
  $('#book').removeAttribute('inert')
}
function go(next) {
  close()
  page = next
  render()
  window.scrollTo(0, 0)
  if (page === 'life' && live().pending) open('choice')
}
function schedule() {
  if (
    shortcut.added ||
    away ||
    document.hidden ||
    ads.busy ||
    modal ||
    !shortcut.shortcutVisible() ||
    wallet().promptDay ||
    wallet().manualDay === day() ||
    !store.state.livesDone
  )
    return
  autoFrame = requestAnimationFrame(() => {
    autoTimer = setTimeout(() => {
      if (
        page === 'result' &&
        !away &&
        !document.hidden &&
        !modal &&
        !ads.busy &&
        shortcut.shortcutVisible() &&
        !wallet().promptDay &&
        wallet().manualDay !== day() &&
        save((s, w) => (w.promptDay = day()))
      )
        open('shortcut')
    }, 1100)
  })
}
function dialog(title, html) {
  shade.hidden = false
  shade.className = modal
  $('#book').setAttribute('inert', '')
  sheet.innerHTML = `<div class="subject"><h3 id="subject">${title}</h3>${modal === 'choice' ? '' : button('close', '×', 'close')}</div>${html}`
  sheet.scrollTop = 0
}
function open(which) {
  cancel()
  modal = which
  const w = wallet(),
    s = store.state,
    r = current()
  switch (which) {
    case 'settings':
      dialog(
        '声音设置',
        row(
          button('mute', '音乐 · ' + (s.prefs.mute ? '关' : '开')),
          button('quiet', '音效 · ' + (s.prefs.quiet ? '关' : '开')),
        ),
      )
      break
    case 'checkin': {
      const claimed = w.checkDay === day(),
        n = claimed ? w.streak : w.streak % 7
      dialog(
        '🎁 七日签到',
        rewards
          .map(
            (v, i) =>
              `<div class="daily ${i === n && !claimed ? 'today' : ''}"><b>第 ${i + 1} 天</b>${v[3]}<em>${i < n ? '✓' : i === n && !claimed ? '✦' : ''}</em></div>`,
          )
          .join('') + button('claim', claimed ? '今日已签到' : '领取今日好礼', 'primary', claimed),
      )
      break
    }
    case 'shortcut':
      dialog(
        '📱 添加到桌面 · 免费领开局礼',
        `<div class="present">✦</div><h3>命运重掷券 × 2　祝福卡 × 1</h3><p>每天从桌面回来，再领 1 张命运重掷券。</p>${shortcut.ios ? '<p>请在 Safari 里轻点「分享」→「添加到主屏幕」，再从桌面进入领取。</p>' : ''}` +
          button(
            'add',
            shortcut.added ? '领取开局礼' : shortcut.ios ? '打开 Safari 引导' : '添加到桌面',
            'primary',
          ) +
          button('close', '下次再说', 'link'),
      )
      break
    case 'guide':
      dialog(
        '还差一步',
        '<p>请在 Safari 中点「分享」→「添加到主屏幕」，从桌面打开手账领取开局礼。</p>' +
          button('close', '知道了', 'primary'),
      )
      break
    case 'bag':
      dialog(
        '我的行囊',
        `<div class="tally">重掷券 ${w.reroll}　祝福卡 ${w.blessing}　探索卡 ${w.explore}</div>
  <p>出生登记时可用卡片，重掷会换一份身世。</p>` +
          (ads.available
            ? placements
                .map(([name, gift], i) =>
                  button(
                    'ad-' + i,
                    `<b>${name}</b><small>${gift}</small><em>▷ 看视频</em>`,
                    'item',
                    store.count() >= 30,
                  ),
                )
                .join('') + `<p>自愿观看 · 今日 ${store.count()} / 30</p>`
            : '') +
          `<p>✦ 烫金手账人生档案<br>${w.gold ? '已解锁 · 纪念海报已烫金' : (ads.available ? '累计看完三个视频（' + w.total + '/3）或' : '') + '签到第七天解锁'}</p>`,
      )
      break
    case 'odds':
      dialog(
        modes[s.mode].title + ' · 概率榜',
        distribution(s.mode)
          .map((v) => `<div class="daily">${v.name} · ${v.town}<em>${v.percent}</em></div>`)
          .join(''),
      )
      break
    case 'archive':
      dialog(
        '珍藏馆',
        `<div class="tally">共 ${s.livesDone} 卷　个人最佳 ${s.best} 星印</div><div id="board"></div>` +
          (s.archive
            .map((v) =>
              button(
                'record-' + v.id,
                `<b>第 ${v.id} 卷 · ${v.name}</b><small>${v.bio.verdict}</small><em>${v.age} 岁</em>`,
                'item',
              ),
            )
            .join('') || '<p>写完一生，即可珍藏。这里会留住最近五十卷。</p>'),
      )
      platform.board(null, (values) => {
        if (values.length && $('#board')) $('#board').textContent = '星印榜　' + values.join(' · ')
      })
      break
    case 'log':
      dialog(
        '流年手记',
        (page === 'result' ? r.entries : live().log)
          .slice()
          .reverse()
          .map((l) => `<div class="daily ${l.major ? 'today' : ''}"><b>${l.age}岁</b>${l.text}</div>`)
          .join(''),
      )
      break
    case 'choice': {
      const l = live(),
        p = l.pending
      dialog(
        l.age + '岁 · ' + p.title,
        `<p>${p.story}</p>` +
          p.options
            .map(([line, d], i) => {
              const cost = d
                .map((v, j) => (v ? E.labels[j] + (v > 0 ? '+' : '') + v : ''))
                .filter(Boolean)
                .join('　')
              return button('pick-' + i, `<b>${line}</b><small>${cost}</small>`, 'item', l.coins + d[3] < 0)
            })
            .join(''),
      )
      break
    }
    case 'poster':
      dialog(
        '纪念海报',
        '<img alt="人生纪念海报" src="' +
          art.poster(r, w.gold) +
          '"><p>长按图片保存 · 也可截图留念</p>' +
          button('share', '分享手账', 'primary'),
      )
      break
  }
}
function born(s) {
  s.live = E.newLife(Math.floor(Math.random() * 4294967296), s.mode)
}
function step(n) {
  if (
    !save((s) => {
      E.advance(s.live, n)
      if (s.live.stage === 'result') E.archive(s, s.live)
    })
  )
    return
  if (live()) {
    go('life')
    if (live().pending) sound.cue('fate')
  } else {
    recordId = store.state.livesDone
    go('result')
    sound.cue('ending')
    platform.board(current().bio.points)
    schedule()
  }
}
async function watch(i) {
  const double = i === 4
  if (store.count() >= 30) return notice('今日已达观看上限')
  const promise = ads.play(double ? 3 : i, double ? recordId : null)
  sound.sync()
  const res = await promise
  sound.sync()
  if (res.status === 'granted') {
    sound.cue('award')
    render()
    if (modal === 'bag') open('bag')
    notice(double ? '星印已翻倍 · 重掷券 +1' : '已收好 · ' + placements[i][1])
  } else
    notice(
      { incomplete: '未看完，本次没有奖励', limit: '今日已达观看上限', unsaved: '未能保存奖励，请检查存储' }[
        res.status
      ] || '视频暂不可用，请稍后再试',
    )
}
document.addEventListener('click', (e) => {
  const b = e.target.closest('button')
  if (!b || b.disabled || ads.busy || away || (modal && !sheet.contains(b))) return
  cancel()
  const [action, arg] = b.dataset.key.split('-'),
    i = Number(arg)
  sound.cue(action === 'reroll' ? 'spin' : action === 'start' ? 'fate' : 'page')
  switch (action) {
    case 'home':
      go('home')
      break
    case 'mode':
      if (!live() && save((s) => (s.mode = i))) render()
      break
    case 'start':
    case 'restart':
      if (live() || save(born)) go(live().stage)
      break
    case 'reroll':
      if (!wallet().reroll) return open('bag')
      if (
        save((s, w) => {
          w.reroll--
          born(s)
        })
      )
        render()
      break
    case 'gift':
      if (!wallet()[arg]) return open('bag')
      if (
        save((s) => {
          const l = s.live
          s.live = E.newLife(l.seed, l.mode, { ...l.gifts, [arg]: !l.gifts[arg] })
        })
      )
        render()
      break
    case 'begin':
      if (
        save((s, w) => {
          for (const k of ['blessing', 'explore'])
            if (s.live.gifts[k]) {
              if (!w[k]) return false
              w[k]--
            }
          E.begin(s.live)
          E.advance(s.live)
        })
      )
        go('life')
      break
    case 'year':
      step(1)
      break
    case 'skip':
      step(100)
      break
    case 'focus':
      if (save((s) => (s.live.focus = i))) render()
      break
    case 'pick':
      if (save((s) => E.choose(s.live, i))) go('life')
      break
    case 'close':
      close()
      break
    case 'record':
      recordId = i
      go('result')
      break
    case 'claim':
      if (store.checkin()) {
        sound.cue('award')
        refresh()
        notice('签到成功 · ' + rewards[wallet().streak - 1][3])
      } else notice('未能保存，请稍后重试')
      break
    case 'shortcut':
      store.update((s, w) => {
        w.manualDay = day()
      })
      open('shortcut')
      break
    case 'add':
      shortcut.request((status) => {
        if (modal !== 'shortcut') return
        if (status === 'guide') open('guide')
        else if (status === 'close') close()
      })
      break
    case 'ad':
      watch(i)
      break
    case 'share':
      platform.share(page === 'result' ? '浮世手账：重开人生 · ' + current().bio.verdict : undefined)
      break
    case 'mute':
    case 'quiet':
      if (
        save((s) => {
          s.prefs[action] = !s.prefs[action]
        })
      ) {
        sound.sync()
        open('settings')
      }
      break
    default:
      open(action)
  }
})
function midnight() {
  if (clockDay !== day()) {
    clockDay = day()
    refresh()
  }
}
function hide() {
  away = true
  cancel()
  sound.sync()
}
function show(opts) {
  away = false
  shortcut.launch(opts)
  midnight()
  sound.sync()
}
document.addEventListener('visibilitychange', () => (document.hidden ? hide() : show()))
window.addEventListener('pagehide', hide)
window.addEventListener('pageshow', () => show())
platform.init(show, hide)
go('home')
shortcut.probe()
setInterval(midnight, 1000)
