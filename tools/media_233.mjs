import { run, press, offline, sha, key } from './runtime_233.mjs'
import { execFileSync, spawnSync } from 'node:child_process'
import { setTimeout as delay } from 'node:timers/promises'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const out = 'dist/media_233/',
  proof = 'qa/p233/'
fs.mkdirSync(out, { recursive: true })
fs.mkdirSync(proof, { recursive: true })
const report = { sha: sha(), format: '720x1280', created: new Date(), errors: [], scenes: [] }
const picture = async (p, selector) => p.locator(selector).evaluate((c) => c.toDataURL())
const options = {
  viewport: { width: 576, height: 1024 },
  deviceScaleFactor: 1.25,
  hasTouch: true,
  isMobile: true,
}
const quality = { type: 'jpeg', quality: 96 }
async function ready(p) {
  await p.waitForSelector('#app.home')
  await p.evaluate(() => document.fonts.ready)
  assert(await p.locator('#errorCard').isHidden())
}
async function capture(b, url, scratch) {
  const p = await b.newPage(options)
  p.on('pageerror', (e) => report.errors.push(e.message))
  p.on('console', (m) => {
    if (m.type() === 'error') report.errors.push(m.text())
  })
  await offline(p)
  await p.goto(url)
  await ready(p)
  async function snap(index) {
    assert(await p.locator('#errorCard').isHidden())
    assert(!/[A-Za-z]{2}/.test(await p.locator('body').innerText()), 'Unexpected Latin UI')
    await p.screenshot({ ...quality, path: out + 'snap-' + index + '.jpg' })
  }
  // Record continuous sections of actual gameplay with device pixels intact.
  // Edit the wait between decisions out of the trailer. Never alter the simulation.
  const timeline = []
  let number = 0
  async function record(name, seconds, play) {
    const start = performance.now()
    const frames = []
    let done = !play
    const work = play?.().finally(() => {
      done = true
    })
    while (!done || performance.now() - start < seconds * 1000) {
      const file = String(number++).padStart(5, '0') + '.jpg'
      const t = performance.now() - start
      await p.screenshot({ path: scratch + '/' + file, type: 'jpeg', quality: 94 })
      frames.push({ file, t })
    }
    await work
    const duration = performance.now() - start
    report.scenes.push({ name, frames: frames.length, duration: Math.round(duration), seconds })
    for (const [i, f] of frames.entries()) {
      timeline.push(
        'file ' + f.file,
        'duration ' + (((frames[i + 1]?.t ?? duration) - f.t) * seconds) / duration,
      )
    }
  }
  await snap(1)
  await record('出生概率分布', 2.4, async () => {
    await delay(1550)
    await press(p, 'china')
  })
  await p.screenshot({ ...quality, path: out + 'video-cover.jpg' })
  await press(p, 'new')
  await snap(2)
  await record('出生登记卡', 2.2, async () => {
    await delay(1550)
    await press(p, 'begin')
  })
  // A major event can pause a year before any choice appears.
  assert(await advanceTo(0, true), 'No choice before the end of this life')
  await record('童年', 1.8, async () => {
    await delay(1250)
    await press(p, 'choose-1')
  })
  let mid = false,
    late = false
  async function age() {
    return Number(await p.locator('#age').innerText())
  }
  async function move() {
    if (await p.locator('.decision:not([hidden])').count()) await press(p, 'choose-0')
    else await press(p, 'next')
  }
  async function advanceTo(min, decision) {
    for (let i = 0; i < 100 && (await p.locator('main.life').count()); i++) {
      if ((await age()) >= min && !!(await p.locator('.decision:not([hidden])').count()) === decision)
        return true
      await move()
    }
    return false
  }
  await record('求学', 1.7, async () => {
    mid = await advanceTo(15, true)
  })
  assert(mid, 'Life ended before secondary school. Capture another natural playthrough.')
  await snap(3)
  await record('人生抉择', 2.3, async () => {
    await delay(1550)
    await move()
  })
  await record('工作与家庭', 2.1, async () => {
    late = await advanceTo(46, false)
    if (late) {
      if ((await p.locator(key('pause')).innerText()) === '暂停') await press(p, 'pause')
      await press(p, 'tab-2')
    }
  })
  assert(late, 'No midlife scene in this run')
  await snap(4)
  report.gridAge = await age()
  await record('百年人生格', 2)
  await record('岁月流转', 1.1, async () => {
    for (let i = 0; i < 100 && (await p.locator('main.life').count()); i++) await move()
  })
  await p.waitForSelector('main.result')
  report.age = await age()
  await record('人生终章', 1.6, async () => {
    await delay(1100)
    await press(p, 'tag-0')
  })
  await press(p, 'preview')
  await snap(5)
  const poster = await picture(p, '#poster canvas')
  await record('人生纪念卡', 1.8)
  assert.deepEqual(report.errors, [])
  fs.writeFileSync(scratch + '/list.txt', timeline.join('\n') + '\n' + timeline.at(-2) + '\n')
  await p.close()
  const artwork = await b.newPage({ ...options, deviceScaleFactor: 3 })
  await offline(artwork)
  await artwork.goto(url)
  await ready(artwork)
  const distribution = await picture(artwork, '#distribution')
  await cover(b, { distribution, poster })
  await shareCard(b, distribution)
  await icon(b)
  await artwork.close()
}
// Compose at the sharing aspect ratio using the game's full-resolution probability chart.
async function shareCard(b, distribution) {
  const page = await b.newPage({ viewport: { width: 1000, height: 800 } })
  await page.setContent(`<!doctype html><html lang="zh-CN"><meta charset="utf-8">
    <style>
    *{box-sizing:border-box}
    body{margin:0;height:100vh;text-align:center;color:#382d24;font-family:"Songti SC","Noto Serif CJK SC",serif;
      background:repeating-linear-gradient(104deg,#ad80470a 0 1px,transparent 2px 5px),
      radial-gradient(ellipse at 40% 30%,#fffdf3,#f9eed6 70%,#e4d2ad)}
    main{position:absolute;inset:27px;border:2px solid #b69b6c;outline:1px solid #b69b6c;outline-offset:7px}
    h1{margin:17px 0 0;white-space:nowrap;font-size:66px;line-height:100px}
    strong{font:bold 98px/1 Georgia,serif;letter-spacing:-5px;margin:0 10px 0 6px;vertical-align:-5px}
    span{color:#33645e;letter-spacing:4px}
    p{position:absolute;top:128px;width:100%;margin:0;font:bold 34px/46px "Songti SC",serif;letter-spacing:2px;color:#624532}
    figure{position:absolute;top:210px;left:50%;transform:translateX(-50%);margin:0;
      padding:20px 13px 0;background:#fffaf0;border:1px solid #cdb58d;box-shadow:0 6px 16px #53352130}
    figure:before,figure:after{content:"";position:absolute;top:-10px;width:118px;height:20px;
      background:repeating-linear-gradient(45deg,#e4c388bc 0 12px,#eddaa9ce 12px 24px);border:1px solid #b69b6c44}
    figure:before{left:26px;transform:rotate(-7deg)}
    figure:after{right:26px;transform:rotate(7deg)}
    img{display:block;width:792px;height:auto;outline:1px solid #cbb78f;background:#faf2df}
    figcaption{display:flex;align-items:center;justify-content:center;gap:20px;height:54px;
      font:bold 28px "Songti SC",serif;letter-spacing:3px;color:#305d56}
    figcaption:before,figcaption:after{content:"";width:105px;border-top:1px solid #b69b6c}
    i{color:#b94425;font:22px Georgia}
    </style><body><main>
      <h1><strong>80</strong>亿分之<strong>10</strong><span> · 人生手账</span></h1>
      <p>如果此刻随机投胎，你会落在这个星球的哪里？</p>
      <figure><img src="${distribution}" alt="世界出生概率分布">
        <figcaption>出生概率分布 <i>✦</i> 世界 177 地区</figcaption>
      </figure>
    </main></body></html>`)
  await page.evaluate(async () => {
    await document.fonts.ready
    await document.querySelector('img').decode()
    const bounds = (selector) => document.querySelector(selector).getBoundingClientRect()
    for (const selector of ['h1', 'p', 'figcaption']) {
      const range = document.createRange()
      range.selectNodeContents(document.querySelector(selector))
      const r = range.getBoundingClientRect()
      if (r.left < 50 || r.right > 950 || r.top < 35 || r.bottom > 765)
        throw Error('Share text outside safe area: ' + selector)
    }
    if (
      bounds('h1').bottom > bounds('p').top ||
      bounds('p').bottom + 24 > bounds('figure').top ||
      bounds('figure').bottom > 765
    )
      throw Error('Share chart outside frame')
  })
  const jpg = await page.screenshot(quality)
  await page.close()
  assert(jpg.length < 1000000)
  fs.writeFileSync(out + 'share-card.jpg', jpg)
  console.log('share-card.jpg 1000x800', jpg.length, 'bytes')
}

async function shareOnly(b, url) {
  const page = await b.newPage({ ...options, deviceScaleFactor: 3, reducedMotion: 'reduce' })
  await offline(page)
  await page.goto(url)
  await ready(page)
  await shareCard(b, await picture(page, '#distribution'))
  await page.close()
}
async function icon(b) {
  const p = await b.newPage({ viewport: { width: 512, height: 512 } })
  await p.setContent(`<!doctype html><html lang="zh-CN"><meta charset="utf-8">
  <style>
    body{margin:0;background:#345e59;color:#3a312a;font-family:"Songti SC",serif}
    main{position:absolute;inset:20px 22px 23px 33px;background:
      repeating-linear-gradient(0deg,transparent 0 45px,#739c9d30 45px 47px),
      radial-gradient(ellipse at 60% 25%,#fffcf0,#f6e4c1);border-radius:10px 34px 34px 10px;
      box-shadow:0 7px #c7ac7e,0 12px #243f39;text-align:center}
    main:before{content:'';position:absolute;inset:0 auto 0 25px;border-left:3px double #c94a2966}
    h1{margin:36px 0 0;font:bold 180px/1.1 Georgia,serif;letter-spacing:-10px}
    h1 span{font:bold 133px "Songti SC",serif;margin-left:9px}
    div{margin:0 33px 0 56px;border-top:4px solid #3b6962;text-align:left;font:bold 68px/1.25 "Songti SC",serif}
    strong{font:bold 132px/1 Georgia;color:#b84628;letter-spacing:-6px;margin-left:5px}
    b{position:absolute;right:27px;bottom:54px;transform:rotate(5deg);background:#bd4226;color:#fff5dd;
      padding:6px 9px;font:bold 38px/1.1 "Songti SC",serif;border-radius:7px}
    footer{color:#37675e;font-size:40px;letter-spacing:14px;margin-left:20px}
  </style><body><main><h1>80<span>亿</span></h1><div>分之<strong>10</strong></div>
  <b>手<br>账</b><footer>━ ✦ ━</footer></main></body></html>`)
  await p.evaluate(() => document.fonts.ready)
  await p.screenshot({ path: out + 'icon.png' })
  await p.close()
}
async function cover(b, { distribution, poster }) {
  const p = await b.newPage({ viewport: { width: 1920, height: 1080 } })
  await p.setContent(`<!doctype html><html lang="zh-CN"><meta charset="utf-8">
    <style>
    *{box-sizing:border-box}body{margin:0;width:1920px;height:1080px;overflow:hidden;background:radial-gradient(ellipse at 35% 25%,#fffbec,#f7eedb 58%,#e3d3b5);color:#382d24;font-family:"Songti SC",serif}
    body:after{content:"";position:absolute;inset:0;pointer-events:none;opacity:.14;background:repeating-linear-gradient(98deg,transparent 0 4px,#a56f3f30 5px,transparent 6px)}
    .edge{position:absolute;inset:43px;border:2px solid #b2996c;outline:1px solid #af9061;outline-offset:10px}
    .edge i{position:absolute;color:#a36233;background:#f5e9d1;font:48px/1 Georgia}
    main{position:absolute;left:136px;top:100px;width:930px}
    .brand{display:flex;align-items:center;gap:26px;font:bold 36px "Songti SC";letter-spacing:12px;color:#37675e}
    .brand:before{content:"";width:92px;height:4px;background:#45776c}
    h1{margin:23px 0 20px;display:flex;align-items:baseline;font:bold 168px/1 Georgia;letter-spacing:-9px}
    h1 span{font:bold 98px "Songti SC";letter-spacing:0;margin:0 22px}
    h1 b{align-self:center;transform:rotate(6deg);color:#b94024;font:bold 40px/1 "Songti SC";letter-spacing:0;outline:2px solid #b94024;outline-offset:-11px;padding:18px;margin-left:41px;border:5px solid;border-radius:11px}
    h2{margin:0;font-size:45px;letter-spacing:5px}
    .chart,.card{position:absolute;box-shadow:0 18px 42px #58330625,0 3px 6px #53352126;background:#fffaf0;padding:14px;border:1px solid #ccb68f}
    .chart{left:130px;bottom:107px}
    .chart img{width:850px;outline:1px solid #ddcbb0}
    .card{right:137px;top:116px;transform:rotate(4deg)}
    img{display:block;width:655px}
    .tape{position:absolute;top:-21px;left:216px;width:240px;height:43px;background:repeating-linear-gradient(45deg,#e2c590ad 0 17px,#d8b572a0 17px 32px);transform:rotate(-7deg);border:1px solid #cdaa6244}
    </style><body><div class="edge">${[-1, 1].flatMap((x) => [-1, 1].map((y) => '<i style="' + (x < 0 ? 'left' : 'right') + ':-27px;' + (y < 0 ? 'top' : 'bottom') + ':-27px">✦</i>')).join('')}</div>
    <main><div class="brand">人生手账</div><h1>80<span>亿分之</span>10<b>此刻<br>降生</b></h1>
    <h2>如果重来，你会在哪儿长大？</h2></main>
    <div class="chart"><img src="${distribution}" alt="出生概率分布"></div>
    <div class="card"><img src="${poster}"><div class="tape"></div></div></body></html>`)
  await p.evaluate(async () => {
    await document.fonts.ready
    await Promise.all([...document.images].map((img) => img.decode()))
    const box = (q) => document.querySelector(q).getBoundingClientRect()
    for (const q of ['main', 'h1 b', 'h2', '.chart', '.card']) {
      const r = box(q)
      if (r.left < 60 || r.right > 1860 || r.top < 60 || r.bottom > 1020) throw Error('Cover safe area: ' + q)
    }
    if (
      box('.chart').top < box('h2').bottom + 20 ||
      Math.max(box('h1 b').right, box('.chart').right) > box('.card').left - 20
    )
      throw Error('Cover overlap')
  })
  await p.screenshot({ ...quality, path: out + 'cover2.jpg' })
  await p.close()
}
async function renderMedia(scratch) {
  const ff =
    process.env.FFMPEG ||
    execFileSync('python3', ['-c', 'import imageio_ffmpeg;print(imageio_ffmpeg.get_ffmpeg_exe())'], {
      encoding: 'utf8',
    }).trim()
  await run((b, url) => capture(b, url, scratch))
  const duration = report.scenes.reduce((a, v) => a + v.seconds, 0)
  const video = out + 'promo.mp4'
  execFileSync(ff, [
    '-y',
    '-v',
    'error',
    '-f',
    'concat',
    '-safe',
    '0',
    '-i',
    scratch + '/list.txt',
    '-i',
    'p233/audio/bgm.mp3',
    '-vf',
    'fps=30,scale=in_range=full:out_range=limited,format=yuv420p,setparams=range=limited',
    '-pix_fmt',
    'yuv420p',
    '-color_range',
    'tv',
    '-c:v',
    'libx264',
    '-preset',
    'medium',
    '-crf',
    '16',
    '-movflags',
    '+faststart',
    '-t',
    duration.toFixed(1),
    '-af',
    'volume=0.48,afade=t=in:d=0.45,afade=t=out:st=' + (duration - 1.6) + ':d=1.6',
    '-c:a',
    'aac',
    '-b:a',
    '128k',
    video,
  ])
  const info = spawnSync(
    ff,
    [
      '-hide_banner',
      '-nostats',
      '-xerror',
      '-i',
      video,
      '-vf',
      'blackframe=amount=98:threshold=32',
      '-af',
      'volumedetect',
      '-f',
      'null',
      '-',
    ],
    {
      stdio: ['ignore', 'pipe', 'pipe'],
      encoding: 'utf8',
    },
  )
  assert.equal(info.status, 0)
  assert.match(info.stderr, /Video: h264 .* yuv420p[,(].*720x1280.*30 fps/)
  assert.match(info.stderr, /Audio: aac .*44100 Hz/)
  assert.match(info.stderr, /Duration: 00:00:19\.00/)
  report.frames = Number(info.stderr.match(/frame=\s*(\d+)/)?.[1])
  report.blackFrames = (info.stderr.match(/pblack:/g) || []).length
  report.meanDb = Number(info.stderr.match(/mean_volume: ([-.\d]+) dB/)?.[1])
  assert.equal(report.frames, 570)
  assert.equal(report.blackFrames, 0)
  assert(report.meanDb > -60)
  assert.equal(sha(), report.sha)
  report.streams = info.stderr
    .split('Stream mapping:')[0]
    .split('\n')
    .filter((v) => /Duration:|Video:|Audio:/.test(v))
  const buf = fs.readFileSync(video)
  assert(buf.indexOf('moov') > 0 && buf.indexOf('moov') < buf.indexOf('mdat'))
  execFileSync('python3', [
    '-c',
    `from PIL import Image
from pathlib import Path
import sys
path=Path(sys.argv[1])
for f in path.iterdir():
 if f.suffix=='.mp4':
  assert f.stat().st_size<500000000
  continue
 im=Image.open(f)
 size={'icon.png':(512,512),'cover2.jpg':(1920,1080),'share-card.jpg':(1000,800)}.get(f.name,(720,1280))
 assert im.size==size and f.stat().st_size<(1000000 if f.name in ('icon.png','share-card.jpg') else 2000000)
 im.verify()`,
    out,
  ])
  report.files = Object.fromEntries(fs.readdirSync(out).map((n) => [n, fs.statSync(out + n).size]))
  assert.equal(Object.keys(report.files).length, 10)
  console.log(report)
  fs.writeFileSync(proof + 'media.json', JSON.stringify(report, null, 2))
}
if (process.argv.includes('--share-only')) {
  await run(shareOnly)
} else {
  const scratch = fs.mkdtempSync('dist/record-')
  try {
    await renderMedia(scratch)
  } finally {
    fs.rmSync(scratch, { recursive: true })
  }
}
