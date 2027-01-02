import { chromium, zip, run, press, offline, complete, ds, ad, key, wallet, sha } from './runtime_233.mjs'
import fs from 'node:fs'
import { parseEnv } from 'node:util'
import { createRequire } from 'node:module'
import { execFileSync } from 'node:child_process'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
const dir = 'qa/p233/'
const statistics = createRequire(import.meta.url)('../delivery/Data.js')
const exercised = new Set()
const methods = [
  'init',
  'onPlayStatusChange',
  'getPlayStatus',
  'login',
  'fetchUserInfo',
  'openLeaderboard',
  'listLeaderboards',
  'getLeaderboardConfig',
  'listLeaderboardPeriods',
  'getLeaderboardData',
  'getMyScore',
  'getAroundRank',
  'submitScore',
  'openSharePopup',
  'openCreatorInfo',
  'closeComponentPopup',
  'openActivity',
  'getParticipableInfo',
  'getPendingRewards',
  'updatePropsStatus',
  'checkPropsClaiming',
]
fs.mkdirSync(dir, { recursive: true })
const red = process.argv.includes('--red')
const regress = process.argv.includes('--regress')
const report = {
  head: execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim(),
  sha: sha(),
  time: new Date(),
  assertions: 0,
  cases: [],
  shots: [],
  status: 'running',
}
const write = () =>
  fs.writeFileSync(
    dir + (red ? 'red' : regress ? 'regression' : 'report') + '.json',
    JSON.stringify(report, null, 2),
  )
function eq(value, want, label) {
  assert.deepEqual(value, want, label || 'expected value')
  report.assertions++
}
function auditBundle() {
  const entry = (name) => execFileSync('unzip', ['-p', zip, name], { encoding: 'utf8' })
  const js = entry('game.js'),
    html = entry('index.html'),
    css = entry('paper.css')
  for (const [file, value] of Object.entries({ 'game.js': js, 'index.html': html, 'paper.css': css })) {
    eq(value === fs.readFileSync('dist/p233-staging/' + file, 'utf8'), true, 'staging equals ZIP ' + file)
  }
  eq(
    /world-points|BirthPoints|points\.json|地图|出生概率图|地理坐标|经纬度|\b(?:lat|lng|lon|latitude|longitude|coordinates)\b/i.test(
      js + html + css,
    ),
    false,
  )
  // Check numeric data independently of module names, including esbuild's shortened decimals.
  const pairs = [...js.matchAll(/\[\s*(-?[\d.]+(?:e[+-]?\d+)?)\s*,\s*(-?[\d.]+(?:e[+-]?\d+)?)\s*\]/gi)]
  const known = new Set(
    [
      ...JSON.parse(fs.readFileSync('assets/resources/world-points.json', 'utf8')),
      ...Object.values(createRequire(import.meta.url)('../assets/scripts/BirthPoints.js')),
    ].map((pair) => pair.join(',')),
  )
  eq(known.size, 2917, 'reference coordinate inventory')
  eq(pairs.filter(([, x, y]) => known.has([+x, +y].join(','))).length, 0, 'geographic pairs')
  eq(/(?:\[0?\.\d+,0?\.\d+\],){4}/.test(js), false)
  const config = JSON.parse(html.match(/window\.game233=\/\*233-config\*\/(.*);/)[1])
  const env = parseEnv(fs.readFileSync('.233-agent/publish.env', 'utf8'))
  const fields = {
    gameId: 'ID',
    appKey: 'APP_KEY',
    cpId: 'CP_ID',
    gamePackageName: 'PKG',
    leaderboardId: 'RANK_ID',
  }
  for (const [field, suffix] of Object.entries(fields))
    eq(!!config[field] && config[field] === env['GAME_233_' + suffix]?.trim(), true, 'SDK ' + field)
  eq(config.gameId, '2770519')
  eq(config.isLandscape, false)
  eq(
    methods.filter((name) => !js.includes('.' + name)),
    [],
  )
  eq(new Set(methods).size, 21)
  // Engine's JOBS[kind].pay is a numeric salary multiplier.
  eq(/(?:\.pay\b|\[["']pay["']\])\s*(?:\?\.)?\s*\(/.test(js), false)
  eq(
    ['MetaH5Ad', 'isAdSupport', 'showAd'].every((k) => js.includes(k)),
    true,
  )
  eq(JSON.parse(fs.readFileSync('publish.json', 'utf8')).revenueTypes, [2])
  const offers = JSON.parse(fs.readFileSync('.233-agent/skill-offers.json', 'utf8'))
  eq(
    Object.entries(offers).some(([k, v]) => k.endsWith('|sensitive-word') && v.choice === 'not-needed'),
    true,
  )
  report.bundle = {
    sdkFields: 5,
    methods,
    pay: false,
    sensitive: 'not-needed',
    matchedPairs: 0,
    checkedPairs: known.size,
  }
}
async function distributionCheck(p) {
  for (const [mode, title, source] of [
    ['china', '中国', statistics.china],
    ['world', '世界', statistics.countries],
  ]) {
    await press(p, mode)
    eq(await p.locator(key(mode)).getAttribute('class'), 'on')
    eq(await p.locator('#distribution').getAttribute('aria-label'), '出生概率分布可视化')
    const list = source.slice().sort((a, b) => b.b - a.b)
    const total = source.reduce((n, r) => n + r.b, 0)
    const rows = list.map(({ ko, b }, i) => [i + 1 + '　' + ko, ((100 * b) / total).toFixed(3) + '%'])
    const labels = await p.evaluate(() => window.drawnLabels)
    eq(labels.includes(title + ' ' + list.length), true)
    eq(
      labels.filter((v) => v.endsWith('%')),
      rows.slice(0, 6).map((r) => r[1]),
    )
    eq(
      labels.filter((v) => list.some((r) => r.ko === v)),
      list.slice(0, 6).map((r) => r.ko),
    )
    eq(labels.includes('按真实人口权重抽取 · 其余地区见完整概率榜'), true)
    await shot(p, 'fix-home-' + mode)
    await press(p, 'odds')
    const pages = Math.ceil(rows.length / 12)
    eq(await p.locator('#sheet h2').innerText(), '出生概率榜')
    const readRows = () =>
      p
        .locator('#sheet .row')
        .evaluateAll((nodes) => nodes.map((n) => [...n.children].map((c) => c.textContent)))
    for (let i = 0; i < pages; i++) {
      if (i) await press(p, 'odds-' + i)
      eq(await readRows(), rows.slice(12 * i, 12 * i + 12))
      eq(await p.locator('#sheet .line small').innerText(), i + 1 + ' / ' + pages)
      eq(await p.locator('#sheet .line button').allTextContents(), [
        ...(i ? ['上一页'] : []),
        ...(i + 1 < pages ? ['下一页'] : []),
      ])
      if (i === 0 && mode === 'world') await shot(p, 'fix-odds-modal')
      if (i === 1 && mode === 'china') await shot(p, 'fix-odds-china-page2')
    }
    await press(p, 'odds-' + (pages - 2))
    eq(await readRows(), rows.slice(12 * (pages - 2), 12 * (pages - 1)))
    await press(p, 'close')
    eq(await p.locator('#shade').isHidden(), true)
    await p.reload()
    await p.waitForSelector('#distribution')
    eq(await p.locator(key(mode)).getAttribute('class'), 'on')
  }
}
async function checkUI(p) {
  const issues = await p.evaluate(() => {
    const bad = [],
      root = document.querySelector('#app'),
      dialog = document.querySelector('#shade:not([hidden])')
    const surface = dialog ? document.getElementById('sheet') : root
    if (document.querySelector('input,textarea,[contenteditable]')) bad.push('free text')
    if (!document.querySelector('#errorCard').hidden) bad.push('errorCard')
    for (const area of [root, surface, document.documentElement]) {
      if (area.scrollWidth > area.clientWidth + 1) bad.push('overflow ' + area.id)
    }
    const buttons = [...surface.querySelectorAll('button')].filter((b) => b.getClientRects().length)
    const rects = [],
      bounds = surface.getBoundingClientRect()
    const top = bounds.top + surface.clientTop,
      bottom = top + surface.clientHeight
    for (const b of buttons) {
      const r = b.getBoundingClientRect(),
        name = b.dataset.key
      if (
        r.left < 0 ||
        r.right > innerWidth + 1 ||
        b.scrollWidth > b.clientWidth + 1 ||
        b.scrollHeight > b.clientHeight + 1
      )
        bad.push('clip ' + name)
      if (
        r.top + surface.scrollTop < top - 1 ||
        r.bottom + surface.scrollTop > top + surface.scrollHeight + 1
      )
        bad.push('unreachable ' + name)
      const x = r.left + r.width / 2,
        y = r.top + r.height / 2
      if (y >= top && y < bottom && !b.disabled && !b.contains(document.elementFromPoint(x, y)))
        bad.push('covered ' + name)
      for (let a = b.parentElement; a && a !== surface; a = a.parentElement) {
        const ar = a.getBoundingClientRect()
        if (
          ['hidden', 'clip'].includes(getComputedStyle(a).overflowY) &&
          (r.top < ar.top - 1 || r.bottom > ar.bottom + 1)
        )
          bad.push('ancestor clip ' + name)
      }
      if (navigator.maxTouchPoints && Math.min(r.height, r.width) < 43.99) bad.push('small ' + name)
      for (const [prev, q] of rects) {
        if (
          Math.min(q.right, r.right) - Math.max(q.left, r.left) > 1 &&
          Math.min(q.bottom, r.bottom) - Math.max(q.top, r.top) > 1
        )
          bad.push('overlap ' + prev + ' ' + name)
      }
      rects.push([name, r])
    }
    if (!buttons.length) bad.push('empty')
    return bad
  })
  eq(issues, [], 'layout ' + (await p.locator('main').getAttribute('class')))
}
async function shot(p, name) {
  await checkUI(p)
  const path = dir + 'qa-' + name + '.png'
  await p.screenshot({ path })
  execFileSync('python3', [
    '-c',
    'from PIL import Image;import sys;im=Image.open(sys.argv[1]);assert len(im.resize((40,60)).getcolors(2400))>15',
    path,
  ])
  report.shots.push(path)
}
async function scenario(browser, url, name, width, height, touch, setup, test) {
  const page = await browser.newPage({
    viewport: { width, height },
    hasTouch: touch,
    isMobile: touch,
    deviceScaleFactor: name === 'birth distribution' ? 3 : 1,
  })
  page.setDefaultTimeout(5000)
  const row = { name, width, height, touch, assertions: 0, errors: [], responses: [], status: 'running' }
  report.cases.push(row)
  const baseline = report.assertions
  page.on('pageerror', (e) => row.errors.push('pageerror ' + e.message))
  const blocked = name === 'blocked CDN'
  row.expectedFaults = []
  page.on('console', (m) => {
    if (m.type() === 'debug' && m.text().startsWith('fixture-method:'))
      exercised.add(m.text().slice('fixture-method:'.length))
    if (m.type() !== 'error') return
    if (blocked && [ds, ad].includes(m.location().url) && m.text().includes('net::ERR_BLOCKED_BY_CLIENT'))
      row.expectedFaults.push('console ' + m.location().url)
    else row.errors.push('console ' + m.text())
  })
  // Chromium may cancel the SDK's auxiliary POST after receiving HTTP 200.
  // Track the exact request; no failed script, HTTP error or pre-response abort is exempt.
  const acknowledged = new WeakSet()
  row.warnings = []
  page.on('response', (r) => {
    const req = r.request()
    if (
      name === 'live CDN' &&
      req.method() === 'POST' &&
      req.resourceType() === 'fetch' &&
      r.url().split('?')[0] === 'https://push.233leyuan.com/wl' &&
      r.status() === 200
    )
      acknowledged.add(req)
    if (r.status() >= 400) row.errors.push('http ' + r.status())
    if ([ds, ad].includes(r.url())) row.responses.push([r.url(), r.status()])
  })
  page.on('requestfailed', (r) => {
    if (
      blocked &&
      [ds, ad].includes(r.url()) &&
      r.failure()?.errorText.startsWith('net::ERR_BLOCKED_BY_CLIENT')
    )
      row.expectedFaults.push('network ' + r.url())
    else if (acknowledged.has(r) && r.failure()?.errorText === 'net::ERR_ABORTED') {
      const warning = 'POST https://push.233leyuan.com/wl HTTP 200 then net::ERR_ABORTED'
      row.warnings.push(warning)
      console.warn(warning)
    } else row.errors.push('network ' + r.url().split('?')[0] + ' ' + r.failure()?.errorText)
  })
  try {
    if (name.includes('cap')) await page.clock.install()
    if (setup) await setup(page, url)
    await page.goto(url, { timeout: 35000 })
    await page.waitForSelector('#app.home')
    eq(await page.evaluate(() => [window.ready, innerWidth, innerHeight, navigator.maxTouchPoints > 0]), [
      true,
      width,
      height,
      touch,
    ])
    eq(await page.locator('#playLimit').isVisible(), name === 'restricted during subscription')
    if (await page.locator('#playLimit').isHidden()) await checkUI(page)
    await test(page, row)
    eq(row.errors, [], name + ' unexpected errors')
    row.assertions = report.assertions - baseline
    row.status = 'passed'
    console.log(name, row.assertions, 'assertions OK')
  } catch (e) {
    row.status = 'failed'
    row.reason = e.message
    await page.screenshot({ path: dir + (red ? 'red' : 'failure') + '.png' })
    console.error(name, row)
    throw e
  } finally {
    write()
    await page.close()
  }
}
async function loop(p, row) {
  const suffix = row.width + 'x' + row.height
  const capture = async (label) => {
    if (row.width === 440 || (row.width === 1280 && label === 'home')) await shot(p, label + '-' + suffix)
    else await checkUI(p)
  }
  eq(
    await p
      .locator('.identity')
      .innerText()
      .then((v) => v.includes('旅人')),
    true,
  )
  eq(await p.locator('.video').count(), 0)
  eq((await wallet(p)).counts, [1, 0, 0])
  await capture('home')
  await press(p, 'china')
  eq((await p.locator('.caption').innerText()).endsWith('中国'), true)
  await press(p, 'world')
  eq((await p.locator('.caption').innerText()).endsWith('世界'), true)
  await press(p, 'china')
  await press(p, 'new')
  eq(await p.locator('#app').getAttribute('class'), 'birth')
  eq(await p.locator('.video').count(), 0)
  eq(await p.locator(key('item-0')).innerText(), '命运重掷券 ×1')
  await capture('birth')
  const original = await p.locator('h3 small').innerText()
  await press(p, 'item-0')
  await checkUI(p)
  await press(p, 'use-0')
  eq(original !== (await p.locator('h3 small').innerText()), true)
  eq((await wallet(p)).counts, [0, 0, 0])
  await press(p, 'item-0')
  eq(await p.locator('#toast').innerText(), '行囊中暂无命运重掷券')
  await press(p, 'begin')
  await press(p, 'pause')
  eq(await p.locator(key('pause')).innerText(), '播放')
  await press(p, 'tab-2')
  eq(await p.locator('#grid').isVisible(), true)
  await checkUI(p)
  await press(p, 'tab-0')
  await p.waitForFunction(() =>
    [...document.querySelectorAll('audio')].every((a) => a.readyState >= 3 && a.networkState !== 2),
  )
  await p.reload()
  await press(p, 'resume')
  eq(await p.locator(key('pause')).innerText(), '播放')
  eq((await wallet(p)).counts, [0, 0, 0])
  let decisions = 0
  await complete(p, async (action) => {
    if (action === 'choose-0' && ++decisions === 1) await capture('life')
    else await checkUI(p)
  })
  row.decisions = decisions
  eq(decisions > 0, true, 'at least one actual decision')
  eq((await p.locator('.result header small').innerText()).includes('人生终章'), true)
  await capture('result')
  const age = await p.locator('#age').innerText(),
    who = await p.locator('.endcard h2').innerText()
  await press(p, 'preview')
  await checkUI(p)
  eq(await p.locator('#poster canvas').evaluate((c) => [c.width, c.height]), [1080, 1350])
  await p.waitForFunction(() =>
    [...document.querySelectorAll('audio')].every((a) => a.readyState >= 3 && a.networkState !== 2),
  )
  await p.reload()
  await press(p, 'archive')
  await checkUI(p)
  eq(await p.locator('.archive .choice').count(), 1)
  eq(await p.locator('.archive .choice strong').innerText(), who + ' · ' + age + ' 岁')
  await press(p, 'record-0')
  eq(await p.locator('#age').innerText(), age)
  await press(p, 'share')
  eq((await p.locator('#copy').innerText()).includes('活了' + age + '岁'), true)
  eq(await p.evaluate(() => window.__runtimeErr), [])
}
async function main(browser, url) {
  report.browser = browser.version()
  if (red)
    return scenario(
      browser,
      url,
      'deliberately broken home assertion',
      440,
      956,
      true,
      offline,
      async (p) => {
        eq(await p.locator(key('new')).innerText(), '故意错误的按钮文案', 'red-before-green')
      },
    )
  if (regress) {
    await regressions(browser, url)
    report.status = 'passed'
    return
  }
  auditBundle()
  await scenario(
    browser,
    url,
    'birth distribution',
    440,
    956,
    true,
    async (p) => {
      await offline(p)
      await p.addInitScript(() => {
        const draw = CanvasRenderingContext2D.prototype.fillText
        CanvasRenderingContext2D.prototype.fillText = function (text, ...args) {
          if (this.canvas.id === 'distribution') {
            if (text === '出生概率前六名') window.drawnLabels = []
            if (text !== '✦') window.drawnLabels.push(text)
          }
          return draw.call(this, text, ...args)
        }
      })
    },
    distributionCheck,
  )
  for (const [w, h, t] of [
    [390, 844, true],
    [440, 956, true],
    [1280, 720, false],
    [1024, 600, false],
    [844, 390, true],
  ]) {
    await scenario(browser, url, 'loop-' + w, w, h, t, offline, loop)
  }
  await scenario(
    browser,
    url,
    'blocked CDN',
    390,
    844,
    true,
    async (p) => {
      for (const src of [ds, ad]) await p.route(src, (r) => r.abort('blockedbyclient'))
    },
    async (p, row) => {
      eq(row.expectedFaults.sort(), [ds, ad].flatMap((s) => ['console ' + s, 'network ' + s]).sort())
      eq(await p.evaluate(() => [typeof window['233DS'], typeof window.MetaH5Ad]), ['undefined', 'undefined'])
      await press(p, 'new')
      eq(await p.locator('.video').count(), 0)
      await press(p, 'begin')
      await complete(p)
      eq(await p.locator('#app').getAttribute('class'), 'result')
      eq(await p.locator('#errorCard').isHidden(), true)
    },
  )
  await matrix(browser, url)
  await regressions(browser, url)
  report.exercised = methods.filter((name) => exercised.has(name))
  eq(report.exercised, methods, 'all 21 calls actually exercised against fixtures')
  const direct = await chromium.launch({ args: ['--no-proxy-server'] })
  try {
    await scenario(direct, url, 'live CDN', 440, 956, true, null, async (p, row) => {
      eq(
        row.responses.sort(),
        [
          [ds, 200],
          [ad, 200],
        ].sort(),
      )
      eq(
        await p.evaluate(() => [
          typeof window['233DS']?.init,
          typeof window.MetaH5Ad?.isAdSupport,
          window.__runtimeErr,
        ]),
        ['function', 'function', []],
      )
      eq(
        await p.evaluate((names) => names.filter((k) => typeof window['233DS'][k] !== 'function'), methods),
        [],
      )
      report.live = { args: ['--no-proxy-server'], responses: row.responses, exported: methods.length }
      await p.waitForLoadState('networkidle', { timeout: 35000 })
      await shot(p, 'live-cdn-440x956')
      await press(p, 'china')
      await press(p, 'odds')
      await press(p, 'odds-1')
      eq(await p.locator('#sheet .line small').innerText(), '2 / 3')
      await press(p, 'close')
      await press(p, 'world')
      eq(await p.locator(key('world')).getAttribute('class'), 'on')
      await press(p, 'new')
      eq(await p.locator('#app').getAttribute('class'), 'birth')
      await checkUI(p)
      eq(await p.evaluate(() => window.__runtimeErr), [])
    })
  } finally {
    await direct.close()
  }
  eq(report.cases.length, 21)
  eq(
    report.cases.every((r) => r.status === 'passed' && r.assertions >= 3),
    true,
  )
  eq(report.sha, sha())
  eq(report.shots.length, 11)
  report.status = 'passed'
  console.log('PASS', report.cases.length, report.assertions)
}

// All fixtures are returned by test routes. The served game.js is always the ZIP entry.
function fakeDS(opts) {
  const calls = (window.calls = []),
    log = (...args) => calls.push(args)
  let play = { allowed: true },
    listener
  const account = {
    uid: 123,
    userName: '小树',
    userIcon: 'http://avatar.invalid/me.png',
    permissionKeyList: ['friend'],
  }
  window.sendStatus = (v) => {
    play = v
    listener(v)
  }
  window['233DS'] = {
    onPlayStatusChange(fn) {
      log('subscribe')
      listener = fn
      if (opts.blocked) window.sendStatus({ allowed: false, reason: 'PLAY_TIME_CHECK_PENDING' })
    },
    init(config) {
      log('init', Object.keys(config).sort(), config.gameId)
      const ready = { platform: opts.platform, canAutoLogin: true }
      if (opts.delay)
        return new Promise((resolve) => {
          window.finishInit = () => resolve(ready)
        })
      return ready
    },
    getPlayStatus() {
      log('check')
      return play
    },
    getUserInfo() {
      log('restore')
      return opts.restored ? account : null
    },
    login() {
      log('login')
      return { status: 'success', userInfo: account }
    },
    fetchUserInfo() {
      log('fetch')
      return { status: 'success', userInfo: { userName: null, userIcon: null } }
    },
    openSharePopup(o) {
      log('share', o)
      if (opts.platform === 'outside') return { copied: false, shareText: '一起来玩' }
    },
    openCreatorInfo() {
      log('creator')
    },
    closeComponentPopup() {
      log('close')
    },
    openLeaderboard: opts.custom ? undefined : (id) => log('board', id),
    listLeaderboards() {
      log('groups')
      return [{ boards: [{ leaderboardId: 'life' }] }]
    },
    getLeaderboardConfig(id) {
      log('config', id)
      return { ruleDesc: '本期按圆满分排名' }
    },
    listLeaderboardPeriods(id) {
      log('periods', id)
      return [{ periodId: 'last' }]
    },
    getMyScore(v) {
      log('mine', v)
      return { rank: 3, displayScore: v.period === 1 ? '8090' : '7010' }
    },
    getAroundRank(v) {
      log('nearby', v)
      return { items: [{ rank: 2, nickname: '小雨', displayScore: '8250' }] }
    },
    getLeaderboardData({ scope }) {
      log('list', scope)
      return { items: [{ rank: 1, nickname: '春天', displayScore: '8888' }] }
    },
    submitScore(v) {
      const archived = Object.keys(localStorage).find((k) => k.includes('archive.v2'))
      log('submit', v, !!archived && JSON.parse(localStorage.getItem(archived)).length)
    },
    getParticipableInfo() {
      log('activityInfo')
      return { jumpType: 1, jumpUrl: 'https://activity.invalid/' }
    },
    openActivity() {
      log('activity')
    },
    getPendingRewards() {
      log('rewards')
      if (!opts.rewards) return []
      const gift = { propsId: 'one', propsCode: 'reroll_ticket', quantity: 2, status: 'PENDING' }
      return [
        gift,
        gift,
        ...(opts.invalid
          ? ['bad', '0', '-8', '1.1', '', null, 0, -1].map((propsCode, i) => ({
              ...gift,
              propsCode,
              propsId: 'invalid' + i,
            }))
          : []),
        { ...gift, propsId: 'two', propsCode: 7, quantity: 1, status: 'CLAIMING' },
        ...[0, null, -1, Number.MAX_SAFE_INTEGER, 1.2].map((quantity, i) => ({
          ...gift,
          propsId: 'bad' + i,
          quantity,
        })),
      ]
    },
    updatePropsStatus(id, status) {
      log('update', id, status)
      return true
    },
    checkPropsClaiming(id) {
      log('claiming', id)
      return true
    },
  }
  const client = window['233DS']
  for (const [name, fn] of Object.entries(client)) {
    if (typeof fn !== 'function') continue
    client[name] = (...args) => {
      console.debug('fixture-method:' + name)
      return fn(...args)
    }
  }
}
function fakeAd(opts) {
  const calls = (window.adCalls = [])
  window.MetaH5Ad = {
    isAdSupport(type, cb) {
      calls.push(['support', type])
      cb({ code: 0, data: opts.support ?? 1 })
    },
    showAd(type, cb) {
      calls.push(['show', type])
      window.videoCb = cb
    },
  }
}
function fixture(opts) {
  return async (p, url) => {
    const config = {
      gameId: '23',
      appKey: randomUUID(),
      cpId: 'fixture',
      gamePackageName: 'local.fixture',
      leaderboardId: opts.discovery ? '' : 'life',
    }
    await p.route(url, async (r) => {
      const res = await r.fetch()
      let html = (await res.text()).replace(
        /window\.game233=.*?;/,
        'window.game233=' + JSON.stringify(config) + ';',
      )
      if (opts.unwritable)
        html = html.replace(
          '<script>',
          '<script>Storage.prototype.setItem=function(){throw new DOMException("Full","QuotaExceededError")};</script><script>',
        )
      if (opts.host)
        html = html
          .replace(
            '<script>',
            '<script>window.nativeLogin=function(){return "preserved"};delete window.WeakRef;delete window.FinalizationRegistry;delete window.globalThis;delete CanvasRenderingContext2D.prototype.roundRect;delete Crypto.prototype.randomUUID;</script><script>',
          )
          .replace(
            '<script async id="ds233"',
            `<script>
          window.dispatchEvent(new ErrorEvent('error',{message:'Script error.'}))
          window.dispatchEvent(new ErrorEvent('error',{message:'TypeError',filename:location.href,lineno:1}))
          window.dispatchEvent(new ErrorEvent('error',{message:'Script failed',filename:'https://cdn.invalid/pandora-loader.js',lineno:3}))
        </script><script async id="ds233"`,
          )
      await r.fulfill({ response: res, body: html })
    })
    for (const [src, fn] of [
      [ds, fakeDS],
      [ad, fakeAd],
    ])
      await p.route(src, (r) =>
        r.fulfill({
          contentType: 'text/javascript',
          body: '(' + fn.toString() + ')(' + JSON.stringify(opts) + ')',
        }),
      )
    await p.route('https://avatar.invalid/me.png', (r) =>
      r.fulfill({ contentType: 'image/png', path: 'store/icon-512.png' }),
    )
  }
}
const calls = (p, name) => p.evaluate((n) => window.calls.filter((a) => a[0] === n), name)
const send = (p, status, id, code = 0, adType = 1) =>
  p.evaluate((r) => window.videoCb(r), { code, adType, data: { status }, requestId: id })
const restricted = (p, reason) =>
  p.evaluate((r) => window.sendStatus(r ? { allowed: false, reason: r } : { allowed: true }), reason)
async function matrix(browser, url) {
  const test = (name, opts, fn) => scenario(browser, url, name, 440, 956, true, fixture(opts), fn)
  await test(
    'outside no login at settlement',
    { platform: 'outside', support: 0, custom: true, discovery: true },
    async (p) => {
      eq(await calls(p, 'login'), [])
      await press(p, 'share')
      eq((await p.locator('#copy').innerText()).includes('一起来玩'), true)
      await press(p, 'close')
      await press(p, 'new')
      eq(await p.locator('.video').count(), 0)
      await press(p, 'begin')
      await complete(p)
      eq(await calls(p, 'login'), [])
      eq(await calls(p, 'submit'), [])
      await press(p, 'rank')
      await p.waitForSelector(key('rank-2'))
      eq(await calls(p, 'login'), [['login']])
      eq(await calls(p, 'groups'), [['groups']])
      await press(p, 'rank-2')
      eq(await calls(p, 'list'), [
        ['list', 1],
        ['list', 2],
      ])
      eq(await p.locator('#sheet .row strong').innerText(), '8888')
      eq(await calls(p, 'rewards'), [])
    },
  )
  await test('inside rewards and play limits', { platform: 'inside' }, async (p, row) => {
    await p.waitForSelector('.identity img')
    eq(await p.evaluate(() => window.calls.slice(0, 2)), [
      ['subscribe'],
      ['init', ['appKey', 'cpId', 'gameId', 'gamePackageName'], 23],
    ])
    eq(await calls(p, 'login'), [['login']])
    eq(await calls(p, 'fetch'), [['fetch']])
    eq(await p.locator('.identity span').innerText(), '小树')
    eq(await p.locator('.identity img').getAttribute('src'), 'https://avatar.invalid/me.png')
    await press(p, 'creator')
    await press(p, 'activity')
    eq(await calls(p, 'creator'), [['creator']])
    eq(await calls(p, 'activity'), [['activity']])
    await press(p, 'rank')
    eq(await calls(p, 'board'), [['board', 'life']])
    eq(await calls(p, 'mine'), [])
    await press(p, 'standing')
    await p.waitForSelector('.standing .row')
    eq(await calls(p, 'config'), [['config', 'life']])
    eq(await calls(p, 'periods'), [['periods', 'life']])
    eq(await calls(p, 'mine'), [
      ['mine', { leaderboardId: 'life', scope: 1, period: 1 }],
      ['mine', { leaderboardId: 'life', scope: 1, period: 2, historyPeriodId: 'last' }],
    ])
    eq(await calls(p, 'nearby'), [['nearby', { leaderboardId: 'life', period: 1, aroundSize: 2 }]])
    eq(await p.locator('.standing strong').allTextContents(), ['8090', '3', '7010', '8250'])
    await shot(p, 'fix-standing')
    await p.locator('#sheet ' + key('rank')).tap()
    eq(await calls(p, 'board'), [
      ['board', 'life'],
      ['board', 'life'],
    ])
    await press(p, 'close')
    const before = await wallet(p)
    await press(p, 'share')
    eq(await calls(p, 'share'), [['share', { copyToClipboard: true }]])
    eq(await wallet(p), before)
    await press(p, 'close')
    await press(p, 'bag')
    eq(await p.locator('#sheet .video').count(), 3)
    await checkUI(p)
    await press(p, 'ad-0')
    for (const status of [0, 3]) {
      await send(p, status, 'first')
      eq(await p.locator('#sheet .video:disabled').count(), 3)
      eq(await wallet(p), before)
    }
    const box = await p.locator('#sheet .video').first().boundingBox()
    await p.touchscreen.tap(box.x + 20, box.y + 20)
    eq(await p.evaluate(() => window.adCalls.filter((v) => v[0] === 'show')), [['show', 1]])
    await send(p, 1, 'first')
    for (const [status, code, type] of [
      [2, 0, 1],
      [-1, 0, 1],
      [4, 1, 1],
      [4, 0, 2],
      [null, 0, 1],
    ]) {
      await press(p, 'ad-0')
      await send(p, status, 'bad', code, type)
      eq(await p.locator('#sheet .video:enabled').count(), 3)
      eq(await wallet(p), before)
    }
    await press(p, 'ad-0')
    await send(p, 4, 'good')
    await send(p, 4, 'good')
    await press(p, 'ad-0')
    await send(p, 4, 'good')
    eq((await wallet(p)).counts, [3, 0, 0])
    eq((await wallet(p)).videos, 1)
    await p.waitForFunction(() =>
      [...document.querySelectorAll('audio')].every((a) => a.readyState >= 3 && a.networkState !== 2),
    )
    await p.waitForFunction(() => [...document.images].every((img) => img.complete && img.naturalWidth > 0))
    await p.reload()
    eq((await wallet(p)).counts, [3, 0, 0])
    await press(p, 'china')
    await press(p, 'new')
    eq(await p.locator('.certificate .video').count(), 3)
    await checkUI(p)
    for (const i of [1, 2]) {
      await press(p, 'ad-' + i)
      await send(p, 4, 'other' + i)
    }
    eq((await wallet(p)).counts, [3, 1, 1])
    eq(
      (await wallet(p)).receipts.map((v) => v.rewardCode),
      ['reroll_2', 'blessing_1', 'explore_1'],
    )
    eq((await p.locator('.videos').innerText()).includes('已解锁烫金手账人生档案'), true)
    const birth = () =>
      p.evaluate(() =>
        JSON.parse(localStorage.getItem(Object.keys(localStorage).find((k) => k.includes('current.v2')))),
      )
    const start = await birth()
    for (const i of [1, 2]) {
      await press(p, 'item-' + i)
      await press(p, 'use-' + i)
    }
    const end = await birth()
    eq(
      [end.health, end.happiness, end.knowledge, end.opt.gifts],
      [Math.min(100, start.health + 8), Math.min(100, start.happiness + 8), start.knowledge + 8, 3],
    )
    await press(p, 'begin')
    const progress = () => p.locator('#year').evaluate((el) => el.style.width)
    await p.waitForFunction(() => parseFloat(document.getElementById('year').style.width) > 0)
    for (const reason of [
      'REAL_NAME_REQUIRED',
      'PLAY_TIME_LIMIT',
      'PLAY_TIME_CHECK_PENDING',
      'PLAY_TIME_CHECK_FAILED',
    ]) {
      await restricted(p, reason)
      eq(await p.locator('#playLimit').isVisible(), true)
      const state = await progress(),
        logs = await p.evaluate(() => [window.calls, window.adCalls])
      const next = await p.locator(key('next')).boundingBox()
      await p.touchscreen.tap(next.x + 10, next.y + 10)
      await p.keyboard.press('Enter')
      await p.evaluate(
        () =>
          new Promise((resolve) =>
            requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))),
          ),
      )
      eq(await progress(), state)
      eq(await p.evaluate(() => [window.calls, window.adCalls]), logs)
      eq(await p.locator('#age').innerText(), '0')
      await restricted(p, null)
      eq(await p.locator('#playLimit').isHidden(), true)
      await p.waitForFunction((prev) => document.getElementById('year').style.width !== prev, state)
    }
    eq((await calls(p, 'close')).length, 4)
    await press(p, 'pause')
    eq(
      await p.evaluate(() =>
        [
          'goBackResult',
          'nativeLogin',
          'updateProductList',
          'payResult',
          'invocation',
          'backToWeb',
          'refreshUI',
          'handlePageStatus',
        ].every((k) => window[k].__jsb_null_fun === true),
      ),
      true,
    )
    // Simulate the WKWebView passive error channel without suppressing real page errors.
    const host = await p.evaluate(() => {
      window.closeLoadingGame = null
      try {
        window.closeLoadingGame()
      } catch (error) {
        window.dispatchEvent(
          new ErrorEvent('error', { error, message: error.message, filename: location.href, lineno: 1 }),
        )
      }
      window.dispatchEvent(
        new PromiseRejectionEvent('unhandledrejection', {
          promise: Promise.resolve(),
          reason: new Error('host'),
        }),
      )
      return [window.__runtimeErr.map((e) => e.type), document.querySelector('#errorCard').hidden]
    })
    eq(host, [['error', 'unhandledrejection'], true])
    let star = false
    await complete(p, async (action) => {
      if (action === 'choose-0' && (await p.locator('#sheet h2').innerText()).includes('来自星空的信')) {
        star = true
        eq(await p.locator('#age').innerText(), '8')
      }
    })
    const age = Number(await p.locator('#age').innerText()),
      score = Number(await p.locator('#score').innerText())
    if (age > 8) eq(star, true)
    row.star = star
    eq(await calls(p, 'submit'), [
      ['submit', { leaderboardId: 'life', score: score * 100 + Math.min(99, age) }, 1],
    ])
    eq(await calls(p, 'login'), [['login']])
    await press(p, 'preview')
    eq(await p.locator('#sheet h2').innerText(), '烫金手账人生档案')
  })
  await test(
    'restored publisher idempotency',
    { platform: 'inside', restored: true, rewards: true },
    async (p) => {
      await p.waitForSelector(key('activity'))
      eq(await calls(p, 'login'), [])
      eq((await wallet(p)).counts, [4, 0, 0])
      eq(await calls(p, 'claiming'), [['claiming', 'two']])
      eq(await calls(p, 'update'), [
        ['update', 'one', 'CLAIMING'],
        ['update', 'one', 'GRANTED'],
        ['update', 'two', 'GRANTED'],
      ])
      await p.waitForFunction(() =>
        [...document.querySelectorAll('audio')].every((a) => a.readyState >= 3 && a.networkState !== 2),
      )
      await p.waitForFunction(() => [...document.images].every((img) => img.complete && img.naturalWidth > 0))
      await p.reload()
      await p.waitForSelector(key('activity'))
      eq(await calls(p, 'update'), [])
      eq((await wallet(p)).counts, [4, 0, 0])
    },
  )
  await test('timeout, daily cap, late callbacks', { platform: 'inside' }, async (p) => {
    await press(p, 'bag')
    await press(p, 'ad-0')
    await p.clock.fastForward(91000)
    await send(p, 4, 'late')
    eq((await wallet(p)).counts, [1, 0, 0])
    for (let i = 0; i < 30; i++) {
      await press(p, 'ad-0')
      await send(p, 4, 'cap' + i)
    }
    eq((await wallet(p)).counts, [61, 0, 0])
    eq((await wallet(p)).today, 30)
    eq(await p.locator('#sheet .video:disabled').count(), 3)
    await p.clock.fastForward(86400000)
    eq(await p.locator('#sheet .video:enabled').count(), 3, 'reset cap without reload')
    await p.waitForFunction(() =>
      [...document.querySelectorAll('audio')].every((a) => a.readyState >= 3 && a.networkState !== 2),
    )
    await p.waitForFunction(() => [...document.images].every((img) => img.complete && img.naturalWidth > 0))
    await p.reload()
    await press(p, 'bag')
    await press(p, 'ad-0')
    await send(p, 4, 'nextDay')
    eq((await wallet(p)).today, 1)
    eq((await wallet(p)).videos, 31)
  })
}

async function regressions(browser, url) {
  const errors = []
  async function verify(name, opts, fn) {
    try {
      await scenario(browser, url, name, 440, 956, true, fixture({ platform: 'inside', ...opts }), fn)
    } catch (e) {
      errors.push(name + ' ' + e.message)
    }
  }
  await verify('unwritable storage', { unwritable: true, rewards: true }, async (p) => {
    await p.waitForSelector(key('activity'))
    eq(
      (await calls(p, 'update')).filter((a) => a[2] === 'GRANTED'),
      [],
    )
    await press(p, 'new')
    await press(p, 'ad-0')
    await send(p, 4, 'no-storage')
    eq(await p.locator(key('item-0')).innerText(), '命运重掷券 ×1')
    eq((await p.locator('#toast').innerText()).includes('保存失败'), true)
    await press(p, 'item-0')
    await press(p, 'use-0')
    await press(p, 'home')
    await press(p, 'resume')
    eq(await p.locator(key('item-0')).innerText(), '命运重掷券 ×0')
    await press(p, 'begin')
    await complete(p)
    await press(p, 'archive')
    eq(await p.locator('.archive .choice').count(), 1)
  })
  await verify('host startup and legacy APIs', { host: true }, async (p) => {
    eq(
      await p.evaluate(() => [
        window.nativeLogin(),
        window.__runtimeErr,
        globalThis === window,
        typeof WeakRef,
        typeof FinalizationRegistry,
        typeof CanvasRenderingContext2D.prototype.roundRect,
        crypto.randomUUID().length,
      ]),
      ['preserved', [], true, 'function', 'function', 'function', 36],
    )
    eq(await p.locator('#errorCard').isHidden(), true)
    await press(p, 'new')
    eq(await p.locator('.birth').count(), 1)
  })
  await verify('init parallel and shared by share', { platform: 'outside', delay: true }, async (p) => {
    await press(p, 'china')
    await press(p, 'share')
    eq(await calls(p, 'share'), [])
    eq(await calls(p, 'login'), [])
    await p.evaluate(() => window.finishInit())
    await p.waitForSelector('#copy')
    eq((await calls(p, 'init')).length, 1)
    eq(await calls(p, 'share'), [['share', { copyToClipboard: true }]])
    eq(await calls(p, 'login'), [])
  })
  await verify('account sync and preferences', { platform: 'outside' }, async (p) => {
    eq(await calls(p, 'login'), [])
    await press(p, 'sync')
    await p.waitForSelector('.identity img')
    eq(await calls(p, 'login'), [['login']])
    await press(p, 'close')
    await p.waitForFunction(() => document.querySelector('audio').currentTime > 0)
    await press(p, 'quiet')
    await press(p, 'mute')
    eq(await p.evaluate(() => [...document.querySelectorAll('audio')].every((a) => a.paused)), true)
    await p.waitForFunction(() => [...document.images].every((img) => img.complete && img.naturalWidth > 0))
    await p.reload()
    eq(await p.locator(key('mute')).innerText(), '音乐关')
    eq(await p.locator(key('quiet')).innerText(), '音效关')
  })
  await verify('invalid publisher codes', { rewards: true, invalid: true }, async (p) => {
    await p.waitForSelector(key('activity'))
    eq((await wallet(p)).counts, [4, 0, 0])
    eq((await wallet(p)).publisher.length, 2)
  })
  await verify('restricted during subscription', { blocked: true }, async (p) => {
    eq(await p.locator('#playLimit').isVisible(), true)
    eq(await calls(p, 'init'), [])
    await restricted(p, null)
    eq((await calls(p, 'init')).length, 1)
    eq(await calls(p, 'login'), [['login']])
    eq(await p.locator('.identity span').innerText(), '小树')
  })
  await verify('birth primary before optional videos', {}, async (p) => {
    await p.setViewportSize({ width: 390, height: 844 })
    await press(p, 'new')
    const rect = await p.locator(key('begin')).boundingBox()
    eq(rect.y + rect.height <= 844, true, 'begin visible without scrolling through videos')
    await p.screenshot({ path: dir + 'qa-ads-birth.png' })
    await press(p, 'ad-0')
    await restricted(p, 'PLAY_TIME_LIMIT')
    await send(p, 4, 'restricted')
    eq((await wallet(p)).counts, [1, 0, 0])
    eq(await p.locator('.video').count(), 0)
    await restricted(p, null)
    eq(await p.locator('.video:enabled').count(), 3)
  })
  await verify('native share custom text', {}, async (p) => {
    await press(p, 'share')
    eq(await p.locator('#copy').count(), 1)
    eq((await p.locator('#copy').innerText()).includes('80亿分之10'), true)
    eq((await wallet(p)).counts, [1, 0, 0])
  })
  await verify('cap survives navigation and rolls over', {}, async (p) => {
    await press(p, 'bag')
    for (let i = 0; i < 30; i++) {
      await press(p, 'ad-0')
      await send(p, 4, 'reset' + i)
    }
    await press(p, 'close')
    await press(p, 'new')
    const prior = await p.locator('.video:disabled').count()
    await p.clock.fastForward(86400000)
    eq([prior, await p.locator('.video:enabled').count()], [3, 3])
  })
  eq(errors, [], 'regression failures')
}
try {
  await run(main)
} catch (e) {
  report.status = 'failed'
  throw e
} finally {
  write()
}
