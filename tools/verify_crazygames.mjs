import fs from 'node:fs'
import assert from 'node:assert/strict'
import {head,zip,sha,write,read} from './crazygames_common.mjs'
import {lab,turn,shots} from './crazygames_browser.mjs'

import {platform} from './crazygames_platform.mjs'
import {execFileSync} from 'node:child_process'
const readView=page=>page.locator('main').getAttribute('class')
const animations=page=>page.waitForFunction(()=>!document.getAnimations().length)
const rig=await lab()
const report={head,zip:sha(zip),browser:rig.browser.version(),views:[],started:new Date().toISOString(),sdk:'local v3 mock; intercepted domain and blocked-script cases'}
try {
  const locked=await rig.open({target:'basic'})
  assert.equal(await locked.page.locator('body').innerText(),'Available only on CrazyGames')
  report.blockedInit=locked.calls.filter(x=>x==='init').length
  assert.equal(report.blockedInit,process.env.RED==='zip'?1:0)
  assert.deepEqual(locked.errors,[])
  await locked.capture('00-sitelock-blocked')
  await locked.context.close()
  await verify()
} finally {await rig.close()}

async function audit(r,stats) {
  const data=await r.page.evaluate(()=>{
    let font=1e3,button=1e3
    const issues=[],box=document.querySelector('main').getBoundingClientRect()
    if(document.documentElement.scrollWidth>innerWidth || document.documentElement.scrollHeight>innerHeight) issues.push('viewport overflow')
    for(const el of document.querySelectorAll('main *')) {
      const b=el.getBoundingClientRect()
      if(!b.width || !b.height)continue
      if([...el.childNodes].some(n=>n.nodeType===3 && n.textContent.trim())) font=Math.min(font,parseFloat(getComputedStyle(el).fontSize))
      if(el.matches('button')){
        if(/\b(ad|redeem|purchase|storekit|rewarded)\b/i.test(el.innerText)) issues.push('commercial button '+el.innerText)
        button=Math.min(button,b.height,b.width)
        if(!el.contains(document.elementFromPoint(b.x+b.width/2,b.y+b.height/2)))issues.push('occluded '+el.innerText)
      }
      if(el.closest('.log,.list') && !el.matches('.log,.list')) continue
      if(b.left<box.left-1 || b.right>box.right+1 || b.top<box.top-1 || b.bottom>box.bottom+1)issues.push('out of book '+el.tagName+'.'+el.className)
      if(el.clientWidth && el.scrollWidth>el.clientWidth+2 && !el.matches('.sky')) issues.push('width '+el.tagName+'.'+el.className)
      if(el.matches('section,article,button,nav,.choices,.stats,.tags') && !el.matches('.sky') && el.clientHeight && el.scrollHeight>el.clientHeight+2) issues.push('height '+el.tagName+'.'+el.className)
    }
    for (const el of document.querySelectorAll(".story, .sheet article, .choices, .passport, nav, .cover")) {
      const boxes=[...el.children].map(c=>c.getBoundingClientRect()).filter(b=>b.width&&b.height)
      for(const [index,b] of boxes.entries()) for(const a of boxes.slice(index+1)) if(Math.min(b.right,a.right)-Math.max(b.left,a.left)>1 && Math.min(b.bottom,a.bottom)-Math.max(b.top,a.top)>1)issues.push("overlap "+el.className)
    }
    return {font,button,issues,text:document.body.innerText}
  })
  assert.doesNotMatch(data.text,/Q_|[一-鿿ぁ-ヿ가-힯]|\bNaN\b|undefined/)
  stats.minFont=Math.min(stats.minFont,data.font)
  stats.minTarget=Math.min(stats.minTarget,data.button)
  stats.checks++
  assert.deepEqual(data.issues,[],stats.size+' '+JSON.stringify(data))
  assert.ok(data.font>=11 && (!stats.touch||data.button>=44),JSON.stringify(data))
  assert.deepEqual(r.errors,[])
}
async function resources(r){
  const cdp=await r.context.newCDPSession(r.page)
  await cdp.send('Performance.enable')
  await cdp.send('HeapProfiler.collectGarbage')
  const metrics=await cdp.send('Performance.getMetrics')
  await cdp.detach()
  return Object.fromEntries(metrics.metrics.filter(m=>['JSHeapUsedSize','Nodes','JSEventListeners'].includes(m.name)).map(m=>[m.name,m.value]))
}
async function matrix([width,height],i) {
  const touch=i>=3,size=width+'x'+height
  const r=await rig.open({width,height,touch})
  const {page,click,view,capture,calls,observation}=r
  const stats={size,touch,minFont:1000,minTarget:1000,checks:0,lives:0,restarts:0,choices:0,ages:[],errors:r.errors}
  try{
    await view('home')
    await animations(page)
    assert.equal(await page.title(),'1/80: Life Simulator')
    assert.equal(await page.locator('h1').textContent(),'1/80: Life Simulator')
    assert.deepEqual(calls.slice(0,4),['init','loadingStart','get','loadingStop'])
    await audit(r,stats)
    if(!i)await capture('01-home-1280x720')
    await click('archive');await view('archive');await audit(r,stats)
    assert.equal(await page.locator('h2').innerText(),'0 remembered')
    await click('back')
    await click('start')
    await view('spin')
    await page.keyboard.press('1')
    assert.equal((await observation()).decisions,0)
    await view('life')
    let captured=false,midReload=false,held=false
    for(let j=0;j<=10;j++) {
      if(j) {
        await click('restart');await view('spin');await view('life')
        stats.restarts++
      }
      const birth=await observation()
      assert.equal(birth.age,0)
      assert.equal(birth.decisions,0)
      assert.equal(birth.archived,j)
      let count=0
      while(await readView(page)==='life'){
        assert.ok(++count<400)
        const current=await observation()
        await audit(r,stats)
        if(!captured && await page.locator('.choice').count()>=2){
          await animations(page)
          if(!touch)await page.mouse.move(1,1)
          await capture('0'+(!i?2:i+3)+'-game-'+size)
          captured=true
          await click('settings');await view('settings');await audit(r,stats)
          if(!i) await capture('03-settings-1280x720')
          await click('music')
          await click('back');await view('life')
          await click('journal');await view('journal');await audit(r,stats)
          await click('back')
          await click('settings');await click('archive');await view('archive')
          await click('back')
          assert.deepEqual(await observation(),current)
        }
        let picked
        if(!held && !touch && await page.locator('.choice').count()){
          await animations(page)
          await page.keyboard.down('1')
          await page.keyboard.down('1')
          await page.keyboard.up('1')
          held=true; picked=true
        } else picked=await turn(r,i+j+count,!touch && count%2===0)
        stats.choices+=Number(picked)
        const next=await observation()
        assert.equal(next.decisions,current.decisions+Number(picked))
        assert.ok(next.age>=current.age && (next.age>current.age || picked || next.screen==='end'))
        if(picked && next.screen==='life' && !midReload && captured) {
          await page.reload()
          await view('life')
          const restored=await observation()
          for(const k of ['age','decisions','name','text','archived']) assert.equal(restored[k],next[k])
          await click('settings')
          assert.equal(await page.locator('[data-go=music] b').innerText(),'Off')
          await click('music');await click('back')
          midReload=true
        }
      }
      await view('end')
      await audit(r,stats)
      const ending=await observation()
      assert.equal(ending.archived,j+1)
      stats.ages.push(ending.age);stats.lives++
      if(!j){
        await page.reload()
        await view('end')
        assert.equal((await observation()).text,ending.text)
        await click('archive')
        await view('archive')
        assert.equal(await page.locator('.record').count(),1)
        assert.ok((await page.locator('.record b').innerText()).includes(ending.name))
        await click('back')
        stats.first=await resources(r)
      }
      console.info(size,stats.lives,ending.age)
    }
    stats.last=await resources(r)
    assert.ok(stats.last.JSEventListeners<=stats.first.JSEventListeners+5 && stats.last.Nodes<=stats.first.Nodes+200 && stats.last.JSHeapUsedSize<stats.first.JSHeapUsedSize+3e6)
    assert.equal(stats.restarts,10)
    assert.ok(stats.choices>0 && captured && midReload && (touch||held))
    assert.equal(calls.includes('rewarded')||calls.includes('midgame'),false)
    assert.deepEqual(r.errors,[])
    stats.midReload=midReload
    stats.archiveReload=true
    stats.sdk=Object.fromEntries([...new Set(calls)].map(name=>[name,calls.filter(c=>c===name).length]))
    stats.inputs=r.actions.length
    stats.firstInputs=r.actions.slice(0,10)
    return stats
  } catch(err){
    console.error(size,err);await capture('failure-'+size)
    throw err
  } finally {await r.context.close()}
}
async function verify(){
  const results=await Promise.allSettled([[1280,720],[1024,600],[800,450],[390,844],[844,390]].map(matrix))
  for(const item of results) {
    if(item.status==='rejected') throw item.reason
    report.views.push(item.value)
  }
  report.platform=await platform(rig)
  report.shots={}
  for(const name of fs.readdirSync(shots).filter(f=>/^0[0-7]-.*png$/.test(f))) {
    const path=shots+name
    const dimensions=JSON.parse(execFileSync('/usr/bin/python3',['-B','-c',`
import json,sys
from PIL import Image
im=Image.open(sys.argv[1])
assert len(set(im.convert('RGB').getdata()))>64
print(json.dumps(im.size))
`,path]))
    const expected=name.match(/(\d+)x(\d+)/)
    assert.deepEqual(dimensions,expected?[+expected[1],+expected[2]]:[1280,720])
    assert.ok(fs.statSync(path).mtimeMs>Date.parse(report.started))
    report.shots[name]={dimensions,sha256:sha(path)}
  }
  assert.equal(Object.keys(report.shots).length,8)
  const file='dist/crazygames-build-report.json',build=JSON.parse(read(file))
  assert.equal(build.zip.sha256,report.zip)
  assert.equal(build.head,head)
  build.blockedInit=report.blockedInit
  build.releaseHostTests=report.platform.releases
  write(file,build)
  report.finished=new Date().toISOString()
  report.errors=[]
  write('qa/crazygames-verify-report.json',report)
}

