import assert from 'node:assert/strict'
import http from 'node:http'
import fs from 'node:fs'
import { fileURLToPath } from 'node:url'
import { createHash } from 'node:crypto'
import { chromium } from 'playwright'
import E from '../taptap/engine-fantasy.js'
import Data from '../taptap/data-fantasy.js'
import Storage from '../taptap/tap-storage.js'
import Ad from '../taptap/tap-ad.js'
process.chdir(fileURLToPath(new URL('..', import.meta.url)))
const out = 'dist/floating-life-h5',
  folder = 'build/verify/'
const report = {
  time: new Date(),
  sha256: createHash('sha256')
    .update(fs.readFileSync(out + '.zip'))
    .digest('hex'),
  assertions: 0,
  errors: [],
  external: [],
  overlap: {},
  shots: [],
  modes: Data.modes.map((m) => m.list.length),
}
const eq = (a, b, msg) => {
  assert.deepEqual(a, b, msg)
  report.assertions++
}
const ok = (a, msg) => {
  assert.ok(a, msg)
  report.assertions++
}
if (process.argv.includes('--red')) eq(report.modes, [0, 0], 'deliberate failing control')
eq(report.modes, [18, 12])
const forbidden =
  /中国|美国|印度|日本|韩国|俄罗斯|乌克兰|以色列|巴勒斯坦|加沙|尼日利亚|巴西|德国|法国|英国|越南|泰国|印尼|菲律宾|北京|上海|广东|四川|浙江|江苏|山东|安徽|重庆|香港|澳门|台湾|世界银行|WDI|人口普查|统计局|地球|国际元|80亿|八十亿|177\s*国|34\s*省|户口|留守|中考|高考|考公|公务员|进厂|房贷|彩礼|强积金|文凭试|学测|公屋|养老金|医保|春运|国庆|战乱|难民|征兵|打仗|抑郁症|肺癌|胃癌|肝癌|乳腺癌|前列腺癌|车祸|夭折/i
const history = { archive: [], best: 0, livesDone: 0 }
let decisions = 0,
  years = 0,
  min = 100,
  max = 0
const seen = new Set()
for (let seed = 1; seed <= 500; seed++) {
  const mode = seed % 2,
    init = () =>
      E.newLife(Math.imul(seed, 1640531527), mode, { blessing: seed % 3 === 0, explore: seed % 4 < 2 })
  const a = init(),
    b = init()
  const original = E.newLife(a.seed, mode)
  for (const key of E.stats.slice(0, 3)) eq(a[key] - original[key], seed % 3 === 0 ? 8 : 0)
  seen.add(a.region.name)
  E.begin(a)
  E.begin(b)
  while (a.stage === 'life') {
    a.focus = b.focus = (seed + a.age) % 4
    E.advance(a, 100)
    do E.advance(b)
    while (!b.pending && b.stage === 'life')
    eq(a.age, b.age)
    if (a.pending) {
      const selectable = a.pending.options
        .map((o, i) => (a.coins + o[1][3] >= 0 ? i : -1))
        .filter((i) => i >= 0)
      ok(selectable.length, 'no available choice at ' + a.age)
      const next = selectable[(a.age + seed) % selectable.length]
      ok(E.choose(a, next) && E.choose(b, next))
      decisions++
    }
    ok(a.age <= 100)
  }
  eq(a, b)
  eq(a.years.length, a.age)
  eq(
    a.choices.some(([age]) => age === 8),
    seed % 4 < 2,
  )
  const record = E.archive(history, a)
  const text = JSON.stringify([a, record], (key, value) => {
    if (value === undefined || (typeof value === 'number' && !Number.isFinite(value)))
      throw Error('bad value in ' + key)
    return value
  })
  ok(!/undefined|NaN|Infinity|世界/.test(text) && !forbidden.test(text), 'invalid log or biography ' + seed)
  years += a.age
  min = Math.min(min, a.age)
  max = Math.max(max, a.age)
}
eq(seen.size, 30)
eq(history.archive.length, 50)
eq(history.archive.at(-1).id, 451)
report.fuzz = {
  lives: 500,
  replays: 500,
  years,
  decisions,
  min,
  max,
  regions: seen.size,
  invalid: 0,
  archive: history.archive.length,
}
let mirror = ''
const mockStorage = {
  getStorageSync: () => mirror,
  setStorageSync: (k, v) => {
    mirror = v
  },
}
const wallet = Storage.storage(mockStorage)
ok(wallet.grant(0, 'unique'))
eq(Storage.storage(mockStorage).grant(1, 'unique'), false)
eq(wallet.state.wallet.reroll, 2)
eq(Ad.code({ errCode: '1004' }), 1004)
eq(Ad.code('2004'), 2004)
const { key } = Storage
const server = http.createServer((req, res) => {
  const path = req.url === '/' ? '/index.html' : req.url
  if (path === '/favicon.ico') {
    res.writeHead(204)
    res.end()
    return
  }
  if (!/^\/(index\.html|paper\.css|game\.js|audio\/[a-z]+\.(mp3|wav))$/.test(path)) {
    res.writeHead(404)
    res.end()
    return
  }
  res.setHeader(
    'Content-Type',
    { html: 'text/html', js: 'application/javascript', css: 'text/css', wav: 'audio/wav', mp3: 'audio/mpeg' }[
      path.split('.').pop()
    ],
  )
  res.end(fs.readFileSync(out + path))
})
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
const origin = 'http://127.0.0.1:' + server.address().port
const browser = await chromium.launch()
const state = (p) => p.evaluate((k) => JSON.parse(localStorage.getItem(k)), key)
const balance = async (p) => (await state(p)).wallet
const btn = (p, k) => p.locator('[data-key="' + k + '"]:visible').first()
async function click(p, k) {
  await btn(p, k).tap({ timeout: 3000 })
}
const visible = async (p, id) => p.locator(id).isVisible()
const date = (n) => new Date(2027, 0, n, 12)
async function page(options = {}) {
  const p = await browser.newPage({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    deviceScaleFactor: 2,
    locale: 'en-US',
    timezoneId: 'Asia/Shanghai',
  })
  p.setDefaultTimeout(4000)
  p.on('pageerror', (e) => report.errors.push(e.message))
  p.on('console', (msg) => {
    if (msg.type() === 'error') report.errors.push(msg.text())
  })
  p.on('websocket', (ws) => report.external.push(ws.url()))
  p.on('response', (r) => {
    if (r.status() >= 400) report.errors.push(r.url())
  })
  await p.route('**/*', (route) => {
    if (
      !route
        .request()
        .url()
        .startsWith(origin + '/')
    ) {
      report.external.push(route.request().url())
      return route.abort()
    }
    return route.continue()
  })
  if (!options.realtime) await p.clock.setFixedTime(date(1))
  await p.addInitScript((o) => {
    const m = (window.mock = {
      made: [],
      load: 0,
      show: 0,
      listeners: [0, 0, 0],
      shows: 0,
      probe: 0,
      add: 0,
      login: 0,
      info: 0,
      share: 0,
      mode: 'retry',
      board: 0,
    })
    let seed = 183
    Math.random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
    if (o.offline) return
    const original = Storage.prototype.setItem
    Storage.prototype.setItem = function (k, v) {
      if (m.fail && this === localStorage) throw Error('no space')
      return original.call(this, k, v)
    }
    const probe = ({ success, fail }) => {
      m.probe++
      if (o.unsupported) fail({ errno: 1518006 })
      else
        success(
          o.added
            ? o.legacy
              ? { status: { exist: true } }
              : { hasWidget: true, isPinned: true, isAdded: true }
            : { hasWidget: false, isPinned: false, isAdded: false, exist: false },
        )
    }
    const add = ({ success, fail }) => {
      m.add++
      if (m.code) fail({ errno: m.code })
      else success({})
    }
    window.tap = {
      login({ success, fail }) {
        m.login++
        o.loginFail ? fail({ errno: 6 }) : success({})
      },
      getUserInfo({ fail }) {
        m.info++
        fail({ errno: 103 })
      },
      getMenuButtonBoundingClientRect() {
        return { left: innerWidth - 107, right: innerWidth - 7, top: 20, bottom: 56, width: 100, height: 36 }
      },
      getSystemInfoSync: () => ({ platform: o.ios ? 'ios' : 'android' }),
      getStorageSync: (k) => sessionStorage.getItem(k),
      setStorageSync(k, v) {
        if (m.fail) throw Error('full')
        sessionStorage.setItem(k, v)
      },
      getLaunchOptionsSync: () => (o.cold ? { scene: '10002' } : {}),
      getEnterOptionsSync: () => ({}),
      onShow(fn) {
        m.shows++
        m.hot = fn
      },
      onHide(fn) {
        m.hide = fn
      },
      onShareAppMessage(fn) {
        m.shareFn = fn
      },
      showShareboard({ fail }) {
        m.share++
        fail({ errno: 100 })
      },
      setClipboardData({ data, success }) {
        m.clip = data
        success({})
      },
      loadLeaderboardScores() {
        m.board++
      },
      submitScores() {
        m.board++
      },
      ...(o.legacy
        ? { checkShortcut: probe, addShortcut: add }
        : { hasHomeScreenWidgetAndPinned: probe, createHomeScreenWidget: add }),
      createRewardedVideoAd(opts) {
        m.made.push(Object.keys(opts))
        m.opts = opts
        m.createdAt = performance.now()
        return {
          onLoad(fn) {
            m.listeners[0]++
            m.loaded = fn
            setTimeout(fn, 1)
          },
          onError(fn) {
            m.listeners[1]++
            m.error = fn
          },
          onClose(fn) {
            m.listeners[2]++
            m.close = fn
          },
          load() {
            m.load++
            if (m.mode === 'fail') return Promise.reject('2004')
            m.loaded()
            return Promise.resolve()
          },
          show() {
            m.show++
            if (m.mode === 'retry' || m.mode === 'fail') {
              if (m.mode === 'retry') m.mode = 'ended'
              m.error({ errCode: '1004' })
              return Promise.reject({ errCode: '1004' })
            }
            if (m.mode === 'sync') {
              m.close({ isEnded: true })
              return Promise.resolve()
            }
            setTimeout(() => {
              m.close({ isEnded: m.mode === 'incomplete' ? false : m.mode === 'string' ? 'true' : true })
              m.close({ isEnded: true })
            }, 15)
            return Promise.resolve()
          },
        }
      },
    }
  }, options)
  await p.goto(origin)
  await p.waitForSelector('.home')
  eq(await p.locator('html').getAttribute('lang'), 'zh-CN')
  eq(await p.locator('input,textarea,[contenteditable]').count(), 0)
  eq(await visible(p, 'section'), false)
  return p
}
async function shot(p, name, qa = false) {
  const path = folder + (qa ? 'qa_shots/' : 'store_shots/') + name + '.png'
  await p.locator('#toast').waitFor({ state: 'hidden' })
  await p.evaluate(() => document.fonts.ready)
  const data = await p.screenshot({ path, animations: 'disabled' })
  eq([data.readUInt32BE(16), data.readUInt32BE(20)], [780, 1688])
  ok(data.length > 40000, 'empty screenshot')
  report.shots.push(path)
}
async function layout(p) {
  const [w, h] = Object.values(p.viewportSize())
  const checks = await p.evaluate(() => {
    const r = tap.getMenuButtonBoundingClientRect()
    const nodes = Array.from(document.querySelectorAll('button,header b')).filter(
      (n) => n.getClientRects().length,
    )
    const overlap = nodes
      .map((n) => n.getBoundingClientRect())
      .filter((b) => b.top < r.bottom && b.bottom > r.top)
      .map((b) => Math.max(0, b.right - r.left))
    return {
      overlap: Math.max(0, ...overlap),
      overflow: document.documentElement.scrollWidth - innerWidth,
      clipped: nodes.filter((b) => b.scrollWidth > b.clientWidth + 1).map((n) => n.dataset.key),
      bottom: document.querySelector('main').getBoundingClientRect().bottom,
    }
  })
  eq(checks.overlap, 0)
  eq(checks.overflow, 0)
  eq(checks.clipped, [])
  report.overlap[w + 'x' + h] = Math.max(report.overlap[w + 'x' + h] || 0, checks.overlap)
}
async function finish(p, shots = false) {
  if (await visible(p, 'main.birth')) await click(p, 'begin')
  let n = 0
  while (!(await visible(p, '.ending'))) {
    if (++n > 40) throw Error('loop')
    if (await visible(p, '.choice section')) {
      const l = (await state(p)).live
      if (shots && l.age === 35) {
        await shot(p, '03-life-choice')
        await layout(p)
      }
      await click(p, 'pick-' + l.pending.options.findIndex((o) => l.coins + o[1][3] >= 0))
      if (shots && l.age === 56) {
        await click(p, 'focus-2')
        await shot(p, '04-life-grid')
        await layout(p)
      } else await click(p, 'focus-' + [0, 3, 2, 1][n % 4])
    } else await click(p, 'skip')
  }
}
async function tests() {
  for (const legacy of [true, false]) {
    const existing = await page({ legacy, added: true })
    await click(existing, 'shortcut')
    await click(existing, 'add')
    eq(await existing.evaluate(() => mock.add), 0, 'existing shortcut should not be added twice')
    eq((await balance(existing)).blessing, 1)
    await existing.close()
  }
  const p = await page({ realtime: true })
  eq(await p.evaluate(() => [mock.login, mock.info, mock.shows, mock.probe]), [1, 1, 1, 1])
  for (const [width, height] of [
    [375, 667],
    [430, 932],
    [768, 1024],
    [390, 844],
  ]) {
    await p.setViewportSize({ width, height })
    await layout(p)
    await click(p, 'mode-1')
    await click(p, 'odds')
    eq(await p.locator('section .daily').count(), 12)
    await click(p, 'close')
    await click(p, 'mode-0')
  }
  await click(p, 'odds')
  eq(await p.locator('section .daily').count(), 18)
  await click(p, 'close')
  await shot(p, '01-home')
  await click(p, 'checkin')
  await shot(p, 'qa-checkin', true)
  await click(p, 'close')
  const manual = await page()
  await click(manual, 'shortcut')
  await shot(manual, 'qa-shortcut', true)
  await click(manual, 'close')
  await click(manual, 'start')
  await finish(manual)
  await manual.waitForTimeout(1200)
  eq(await visible(manual, '.shortcut section'), false)
  await click(manual, 'restart')
  await click(manual, 'home')
  await click(manual, 'archive')
  await click(manual, 'record-1')
  eq(await btn(manual, 'restart').innerText(), '继续这一生')
  await manual.close()
  await click(p, 'start')
  await shot(p, '02-birth')
  await layout(p)
  await click(p, 'begin')
  await click(p, 'year')
  eq((await state(p)).live.age, 2)
  await click(p, 'home')
  await click(p, 'start')
  eq((await state(p)).live.age, 2)
  await p.evaluate(() => {
    const observer = new MutationObserver(() => {
      if (document.querySelector('.ending') && !mock.end) mock.end = performance.now()
      if (document.querySelector('.shortcut section') && !mock.open) mock.open = performance.now()
    })
    observer.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['class'],
    })
  })
  await finish(p, true)
  await p.waitForSelector('.shortcut section')
  report.promptMs = await p.evaluate(() => Math.round(mock.open - mock.end))
  ok(report.promptMs >= 1080 && report.promptMs < 1700, 'prompt delay')
  await click(p, 'close')
  await layout(p)
  await click(p, 'poster')
  eq(await p.locator('img').evaluate((el) => [el.naturalWidth, el.naturalHeight]), [1080, 1350])
  await click(p, 'share')
  eq(await p.evaluate(() => mock.share), 1)
  ok(await p.evaluate(() => mock.clip.includes('浮世手账')))
  await click(p, 'close')
  await click(p, 'ad-4')
  await p.waitForSelector('.ending .tally:has-text("双倍星印")')
  eq((await state(p)).archive[0].double, true)
  eq((await balance(p)).reroll, 1)
  await shot(p, '05-result-poster')
  await click(p, 'restart')
  await finish(p)
  await p.waitForTimeout(1200)
  eq(await visible(p, 'section'), false)
  eq((await state(p)).livesDone, 2)
  await click(p, 'home')
  await click(p, 'archive')
  await click(p, 'record-1')
  ok((await p.locator('.tally').innerText()).includes('双倍星印'))
  eq(await p.evaluate(() => mock.board), 0)
  await p.close()
  const a = await page()
  await a.waitForFunction(() => mock.made.length === 1)
  ok(await a.evaluate(() => mock.createdAt >= 890), 'premature preload')
  eq(await a.evaluate(() => [mock.made, mock.opts, mock.listeners, mock.load]), [
    [['orientation']],
    { orientation: 'portrait' },
    [1, 1, 1],
    0,
  ])
  await click(a, 'bag')
  await click(a, 'ad-0')
  await a.waitForFunction(() => document.querySelector('.tally').innerText.includes('重掷券 2'))
  eq(await a.evaluate(() => [mock.load, mock.show]), [1, 2])
  eq((await balance(a)).total, 1)
  for (const mode of ['incomplete', 'string', 'fail']) {
    await a.evaluate((v) => (mock.mode = v), mode)
    await click(a, 'ad-1')
    await a.waitForFunction(
      (expected) => document.querySelector('#toast').textContent.includes(expected),
      mode === 'fail' ? '暂不可用' : '未看完',
    )
    await a.waitForTimeout(50)
    eq((await balance(a)).total, 1)
  }
  await a.evaluate(() => (mock.mode = 'sync'))
  for (let i = 1; i < 30; i++) {
    await click(a, 'ad-' + (i < 4 ? i : 0))
    const w = await balance(a)
    eq(w.ads, i + 1)
    eq(w.gold, i >= 2)
    if (i === 3) eq([w.reroll, w.blessing, w.explore], [3, 2, 1])
  }
  eq(await a.locator('section button.item:disabled').count(), 4)
  eq(await a.evaluate(() => mock.show), 34)
  eq(await a.evaluate(() => mock.load), 2)
  const end = await balance(a)
  eq(new Set(end.receipts).size, 30)
  eq(await a.evaluate(() => [mock.made.length, mock.listeners]), [1, [1, 1, 1]])
  report.ads = await a.evaluate(() => ({
    instances: mock.made.length,
    createdAtMs: Math.round(mock.createdAt),
    show: mock.show,
    load: mock.load,
    granted: 30,
  }))
  await a.clock.setFixedTime(date(2))
  await a.waitForFunction(() => document.querySelectorAll('section button.item:disabled').length === 0)
  await click(a, 'ad-2')
  eq((await balance(a)).ads, 1)
  await click(a, 'close')
  await click(a, 'start')
  const before = (await state(a)).live
  await click(a, 'reroll')
  ok((await state(a)).live.seed !== before.seed)
  const plain = (await state(a)).live
  await click(a, 'gift-blessing')
  await click(a, 'gift-explore')
  const after = (await state(a)).live
  for (const stat of E.stats.slice(0, 3)) eq(after[stat] - plain[stat], 8)
  await click(a, 'begin')
  await click(a, 'skip')
  await click(a, 'pick-0')
  await click(a, 'skip')
  eq((await state(a)).live.pending.title, '星空来信')
  const snapshot = await state(a)
  await a.evaluate(() => localStorage.clear())
  await a.reload()
  eq(await state(a), snapshot)
  await click(a, 'start')
  eq((await state(a)).live.age, 8)
  await a.close()
  const c = await page()
  await click(c, 'checkin')
  await c.evaluate(() => (mock.fail = true))
  await click(c, 'claim')
  eq(await state(c), null)
  ok(await btn(c, 'claim').isEnabled())
  await c.evaluate(() => (mock.fail = false))
  for (let i = 1; i <= 7; i++) {
    await c.clock.setFixedTime(date(i))
    await click(c, 'claim')
    const w = await balance(c)
    eq(
      [w.reroll, w.blessing, w.explore],
      [
        [1, 0, 0],
        [1, 1, 0],
        [3, 1, 0],
        [3, 1, 1],
        [5, 2, 1],
        [5, 2, 3],
        [7, 2, 3],
      ][i - 1],
    )
    eq(w.gold, i === 7)
    eq(w.streak, i)
    ok(await btn(c, 'claim').isDisabled())
  }
  await c.clock.setFixedTime(date(8))
  await click(c, 'claim')
  eq((await balance(c)).streak, 1)
  await c.close()
  const audio = await page({ offline: true })
  await click(audio, 'settings')
  await audio.waitForFunction(() => document.querySelector('audio').currentTime > 0)
  await click(audio, 'mute')
  ok(await audio.evaluate(() => document.querySelector('audio').paused))
  await click(audio, 'mute')
  eq((await state(audio)).prefs.mute, false)
  await click(audio, 'quiet')
  await audio.reload()
  eq((await state(audio)).prefs.quiet, true)
  await audio.close()
  for (const code of [0, 1518002, 1518003, 1518006, 'legacy', 'ios']) {
    const t = await page({ legacy: code === 'legacy', ios: code === 'ios' })
    await t.evaluate((v) => (mock.code = typeof v === 'number' ? v : 0), code)
    await click(t, 'shortcut')
    await click(t, 'add')
    eq(await t.evaluate(() => mock.add), 1)
    if (code === 1518006 || code === 1518003) {
      eq((await balance(t)).shortcut, false)
      eq(await visible(t, '[data-key="shortcut"]'), code === 1518003)
    } else if (code === 'ios') {
      ok((await t.locator('section').innerText()).includes('Safari'))
      await click(t, 'close')
      await t.evaluate(() => {
        mock.hot({})
        mock.hot({})
      })
      eq(await t.evaluate(() => mock.add), 1)
      eq((await balance(t)).shortcut, false)
    } else {
      const w = await balance(t)
      eq([w.reroll, w.blessing, w.shortcut], [2, 1, true])
      await click(t, 'bag')
      await t.evaluate(() => {
        mock.hot({ channel: 'shortcut' })
        mock.hot({ isLaunchFromShortcut: true })
      })
      eq((await balance(t)).reroll, 3)
      ok((await t.locator('.tally').innerText()).includes('重掷券 3'))
      await t.clock.setFixedTime(date(2))
      await t.evaluate(() => mock.hot({ scene: 10002 }))
      eq((await balance(t)).reroll, 4)
    }
    await t.close()
  }
  const cold = await page({ cold: true })
  eq((await balance(cold)).reroll, 3)
  await cold.reload()
  eq((await balance(cold)).reroll, 3)
  await cold.close()
  const no = await page({ unsupported: true, loginFail: true })
  eq(await visible(no, '[data-key="shortcut"]'), false)
  await click(no, 'mode-1')
  await click(no, 'start')
  eq((await state(no)).live.mode, 1)
  await finish(no)
  await no.close()
  for (const action of ['home', 'poster', 'ad-4', 'hide']) {
    const t = await page()
    await click(t, 'start')
    await finish(t)
    if (action === 'hide') await t.evaluate(() => mock.hide())
    else {
      await click(t, action)
      if (action === 'poster') await click(t, 'close')
    }
    await t.waitForTimeout(1200)
    eq(await visible(t, '.shortcut section'), false)
    eq((await balance(t)).promptDay, 0)
    await t.close()
  }
  const bare = await page({ offline: true })
  await click(bare, 'bag')
  eq(await bare.locator('[data-key^="ad-"]').count(), 0)
  await click(bare, 'close')
  await click(bare, 'start')
  await finish(bare)
  eq((await state(bare)).livesDone, 1)
  await bare.close()
  eq(report.external, [])
  eq(report.errors, [])
  eq(report.shots.length, 7)
}
try {
  await tests()
  report.passed = true
  console.log(JSON.stringify(report, null, 2))
} finally {
  await browser.close()
  server.close()
  fs.writeFileSync(folder + 'smoke.json', JSON.stringify(report, null, 2))
}
