import assert from 'node:assert/strict'
import fs from 'node:fs'
import {withGame,openGame,check} from './playgama_browser.mjs'
import {zip,sha,json} from './playgama_common.mjs'

const dir='dist/playgama-media/'
fs.mkdirSync(dir,{recursive:true})
const report={zip,sha256:sha(zip),files:[]}

async function capture(page,file,width,height,meta) {
  const png=await page.screenshot({path:dir+file,animations:'disabled'})
  assert.equal(png.toString('ascii',1,4),'PNG')
  assert.equal(png.readUInt32BE(16),width)
  assert.equal(png.readUInt32BE(20),height)
  assert.equal(png[25],2,'opaque RGB required')
  report.files.push({file,width,height,bytes:png.length,sha256:sha(dir+file),...meta})
}

async function cover(rig,style,width,height) {
  const file=`cover-${style}-${width}x${height}.png`
  const page=await rig.browser.newPage({viewport:{width,height}})
  const landscape=width>height,square=width===height
  const title='1/80: LIFE SIMULATOR'
  const src='data:image/svg+xml;base64,'+fs.readFileSync(rig.dir+'/atlas.svg').toString('base64')
  await page.setContent(`<!doctype html><style>
  *{box-sizing:border-box}
  body{margin:0;display:flex;align-items:center;justify-content:center;flex-direction:${landscape?'row':'column'};height:100vh;
   background:radial-gradient(ellipse ${landscape?'41% 74% at 28% 48%':square?'64% 46% at 50% 33%':'74% 48% at 50% 33%'},#ffdf8a 16%,#d78536 46%,#276967 68%,#103c43 84%,#082832),
   #103844}
  body:before,body:after{position:absolute;content:'';inset:2.7vmin;border:2px solid #edbf74;border-radius:2.6vmin;
    background:radial-gradient(circle,#fbd48a 0 1px,transparent 1.7px) 0 0 / 5.7vmin 6.1vmin;opacity:.7}
  body:after{inset:3.4vmin;border:1px solid #d6a665;background:none;border-radius:6.4vmin}
  img,h1{position:relative;z-index:2}
  img{width:${landscape?'50vw':square?'59vmin':'90vmin'};filter:drop-shadow(0 1.3vmin 1.1vmin #09181f99)}
  h1{text-align:center;line-height:.99;color:#fff2bf;font:900 ${landscape?'8.5vmin':square?'7.45vmin':'8.5vmin'}/.99 Georgia;
     letter-spacing:.005em;word-spacing:.1em;text-shadow:0 .55vmin #983e24,0 1vmin 1.7vmin #021d25;margin:0;
     ${landscape?'width:43vw;padding-right:5vw':'width:100%;margin-top:-1.6vmin'}}
  span{font-size:${landscape?'24vmin':square?'18vmin':'25vmin'};color:#ffd47b;display:block;
    letter-spacing:-.045em;margin-bottom:${square?'2.5':'3.1'}vmin}
  ${landscape?'h1:before,h1:after{content:"";display:block;width:85%;margin:4vmin auto;border-top:.23vmin solid #f7cc78;border-bottom:.12vmin solid #f7cc78;height:.42vmin}':''}
  </style><img src="${src}" alt=""><h1><span>1/80:</span> LIFE${landscape?'<br> ':' '}SIMULATOR</h1>`)
  await page.locator('img').evaluate(el=>el.decode())
  assert.equal(await page.locator('h1').textContent(),title)

  const box=await page.locator('h1').boundingBox()
  assert(box.x>=0 && box.x+box.width<=width && box.y>0 && box.y+box.height<height)
  await capture(page,file,width,height,{title,source:'atlas.svg'})
  await page.close()
}

async function screenshot(env,width,height,touch) {
  const g=await openGame(env,width,height,{touch,seed:touch?191856753:85123})
  const {page,click,wait}=g
  await click('start')
  await wait('main.life')
  await click('next')
  // Choose a chapter through visible controls. Leave the page untouched for capture.
  const title=touch?'You meet someone':'A chance to move to town'
  for(let i=0;i<20 && await page.locator('.story h2').innerText()!==title;i++)
    await click(await g.button('next').count()?'next':'pick0')
  await page.mouse.move(1,1)
  await page.waitForFunction(()=>!document.getAnimations().length)
  const state=await check(g,'store')
  assert.equal(state.title,title)
  assert(await page.locator('.choice').count()>=2)
  const file='screenshot-'+(touch?'mobile':'desktop')+'-'+width+'x'+height+'.png'
  await capture(page,file,width,height,{source:zip,touch,inputs:g.inputs,scene:state.title})
  await page.close()
  assert.deepEqual(g.errors,[])
}

await withGame(async env=>{
  await cover(env,'square',800,800)
  await cover(env,'landscape',1920,1080)
  await cover(env,'portrait',1080,1920)
  await screenshot(env,1920,1080,false)
  await screenshot(env,1080,1920,true)
})
assert.deepEqual(fs.readdirSync(dir).filter(f=>f.endsWith('.png')).sort(),report.files.map(f=>f.file).sort())
assert.equal(sha(zip),report.sha256)
json(dir+'media-report.json',report)
process.stdout.write('PASS '+report.files.length+' PNGs '+report.sha256+'\n')
