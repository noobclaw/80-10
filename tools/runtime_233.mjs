import { createRequire } from 'node:module'
import fs from 'node:fs'
import { fileURLToPath } from 'node:url'
import http from 'node:http'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import assert from 'node:assert/strict'
process.chdir(fileURLToPath(new URL('..', import.meta.url)))
const require = createRequire(import.meta.url)
export const { chromium } = require(
  require.resolve('playwright', { paths: [process.cwd(), '../doodleboo-233'] }),
)
export const ds = 'https://wstatic-01-ali.233leyuan.com/common/skills/233-ds/sdk.js'
export const ad = 'https://cdn.233xyx.com/h5ad/metah5ad_v1.min.js'
export const zip = 'dist/g05-80-10-233.zip'
export const sha = () => createHash('sha256').update(fs.readFileSync(zip)).digest('hex')
export async function run(task) {
  const dir = fs.mkdtempSync('dist/verify-')
  const files = execFileSync('unzip', ['-Z1', zip], { encoding: 'utf8' }).trim().split('\n')
  assert.equal(files.length, 9)
  assert(files.every((f) => /^(?:index\.html|game\.js|paper\.css|audio\/[a-z]+\.(mp3|wav))$/.test(f)))
  execFileSync('unzip', ['-qq', zip, '-d', dir])
  const server = http.createServer((req, res) => {
    let f = new URL(req.url, 'http://localhost').pathname.slice(1) || 'index.html'
    if (!files.includes(f)) {
      res.writeHead(404)
      return res.end()
    }
    res.setHeader(
      'Content-Type',
      { html: 'text/html', js: 'text/javascript', css: 'text/css', mp3: 'audio/mpeg', wav: 'audio/wav' }[
        f.split('.').pop()
      ],
    )
    const data = fs.readFileSync(dir + '/' + f)
    const range = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range || '')
    res.setHeader('Accept-Ranges', 'bytes')
    if (range) {
      const start = Number(range[1]),
        end = range[2] ? Math.min(Number(range[2]), data.length - 1) : data.length - 1
      if (start > end) {
        res.writeHead(416)
        return res.end()
      }
      res.writeHead(206, {
        'Content-Range': 'bytes ' + start + '-' + end + '/' + data.length,
        'Content-Length': end - start + 1,
      })
      return res.end(data.subarray(start, end + 1))
    }
    res.end(data)
  })
  let browser
  try {
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
    browser = await chromium.launch()
    const url = 'http://127.0.0.1:' + server.address().port + '/index.html'
    await task(browser, url)
  } finally {
    await browser?.close()
    server.close()
    fs.rmSync(dir, { recursive: true })
  }
}
export const key = (k) => '[data-key="' + k + '"]'
export async function press(page, k) {
  const el = page.locator(key(k)).filter({ visible: true }).first()
  if (await page.evaluate(() => navigator.maxTouchPoints > 0)) await el.tap()
  else await el.click()
}
export const wallet = (p) => p.evaluate(() => JSON.parse(localStorage.getItem('one-life.233.wallet.v1')))
export async function offline(page) {
  for (const sdk of [ds, ad])
    await page.route(sdk, (r) => r.fulfill({ contentType: 'text/javascript', body: '' }))
}
export async function complete(page, onStep = () => {}) {
  for (let i = 0; i < 160; i++) {
    const action = await page.evaluate(() =>
      document.querySelector('.result')
        ? 'end'
        : document.querySelector('#shade.decision:not([hidden])')
          ? 'choose-0'
          : 'next',
    )
    if (action === 'end') return
    await onStep(action, i)
    await press(page, action)
  }
  throw Error('No ending after 160 actions')
}
