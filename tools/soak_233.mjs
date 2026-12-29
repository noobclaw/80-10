import { run, press, complete, offline, sha, wallet } from './runtime_233.mjs'
import fs from 'node:fs'
import assert from 'node:assert/strict'
import { setTimeout as wait } from 'node:timers/promises'
const long = process.argv.includes('--long')
fs.mkdirSync('qa/p233', { recursive: true })
const file = 'qa/p233/' + (long ? 'soak-release' : 'restart') + '.json'
const report = { sha: sha(), started: new Date(), rounds: 0, points: [], errors: [] }
await run(async (browser, url) => {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })
  page.setDefaultTimeout(5000)
  page.on('pageerror', (e) => report.errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') report.errors.push(m.text())
  })
  page.on('requestfailed', (r) => report.errors.push(r.failure()?.errorText))
  page.on('response', (r) => {
    if (r.status() >= 400) report.errors.push(r.status())
  })
  await offline(page)
  await page.goto(url)
  await page.waitForSelector('.home')
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Performance.enable')
  const start = Date.now()
  async function point() {
    await cdp.send('HeapProfiler.collectGarbage')
    const info = await cdp.send('Performance.getMetrics')
    const metrics = Object.fromEntries(
      info.metrics
        .filter((m) => ['JSHeapUsedSize', 'Nodes', 'JSEventListeners', 'Documents'].includes(m.name))
        .map((m) => [m.name, m.value]),
    )
    const frameMs = await page.evaluate(
      () =>
        new Promise((resolve) => {
          let n = 0,
            first
          function frame(t) {
            if (!n) first = t
            if (n++ === 30) resolve((t - first) / 30)
            else requestAnimationFrame(frame)
          }
          requestAnimationFrame(frame)
        }),
    )
    const sample = { seconds: (Date.now() - start) / 1000, rounds: report.rounds, frameMs, ...metrics }
    report.points.push(sample)
    console.log(sample)
    fs.writeFileSync(file, JSON.stringify(report, null, 2))
  }
  await point()
  while (report.rounds < 11 || (long && report.points.length < 4)) {
    if (report.rounds) await press(page, 'again')
    else await press(page, 'new')
    await press(page, 'begin')
    await complete(page)
    report.rounds++
    const archived = await page.evaluate(() =>
      JSON.parse(localStorage.getItem(Object.keys(localStorage).find((k) => k.includes('archive.v2')))),
    )
    assert.equal(archived.length, Math.min(report.rounds, 50))
    assert.equal(archived[0].age, Number(await page.locator('#age').innerText()))
    assert.deepEqual((await wallet(page)).counts, [1, 0, 0])
    assert.deepEqual(report.errors, [])
    if (long) {
      const next = start + 600000 * report.points.length
      if (Date.now() >= next) await point()
      else await wait(Math.min(11000, next - Date.now()))
    } else if ([1, 5, 10, 11].includes(report.rounds)) await point()
  }
  assert.deepEqual(report.errors, [])
  assert.equal(report.points.at(-1).JSEventListeners, report.points[0].JSEventListeners)
  assert.equal(report.points.at(-1).Documents, 1)
  assert.equal(sha(), report.sha)
  report.restarts = report.rounds - 1
  report.passed = true
  fs.writeFileSync(file, JSON.stringify(report, null, 2))
})
