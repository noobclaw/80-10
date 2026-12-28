import fs from 'node:fs'
import assert from 'node:assert/strict'
import {resolve} from 'node:path'
import {createServer} from 'node:http'
import {execFileSync} from 'node:child_process'
import {dep,chrome,sdkURL,zip,sha,read} from './crazygames_common.mjs'

export const shots='qa/crazygames-shots/'
const types={html:'text/html',css:'text/css',js:'text/javascript',svg:'image/svg+xml',mp3:'audio/mpeg',wav:'audio/wav'}
export async function lab() {
  fs.mkdirSync(shots,{recursive:true})
  const report=JSON.parse(read('dist/crazygames-build-report.json'))
  assert.equal(report.zip.sha256,sha(zip))
  const tmp=fs.mkdtempSync('qa/crazygames-run-')
  execFileSync('/usr/bin/unzip',['-q',zip,'-d',tmp])
  for(const [file,hash] of Object.entries(report.targets.basic.hashes)) assert.equal(sha(tmp+'/'+file),hash)
  const server=createServer((req,res)=>{
    const [target,file]=req.url.slice(1).split('?')[0].split('/')
    if(!['qa','basic','full-qa'].includes(target)||!report.targets[target].files.includes(file||'index.html')) {
      res.writeHead(404); res.end();return
    }
    const dir=target==='basic'?tmp:'dist/crazygames-'+target
    res.writeHead(200,{'Content-Type':types[(file||'index.html').split('.').pop()],'Cache-Control':'no-cache'})
    res.end(fs.readFileSync(dir+'/'+(file||'index.html')))
  })
  await new Promise(ok=>server.listen(0,'127.0.0.1',ok))
  const base='http://127.0.0.1:'+server.address().port
  const browser=await dep('playwright-core').chromium.launch({executablePath:chrome,headless:true,args:['--disable-background-networking']})
  async function open({target='qa',host,sandbox=false,deny=false,block=false,width=1280,height=720,touch=false,query='useLocalSdk=true',ads=[],hz}={}) {
    const context=await browser.newContext({viewport:{width,height},hasTouch:touch,isMobile:touch,serviceWorkers:sandbox?'allow':'block'})
    const page=await context.newPage()
    page.setDefaultTimeout(6500)
    const errors=[],calls=[],network=[],cloud=new Map(),expected=[],actions=[]
    function error(type,msg) { errors.push(type+' '+msg);console.error(type,msg) }
    page.on('pageerror',e=>error('page',e.stack))
    page.on('console',m=>{
      if(m.type()!=='error')return
      if(block && m.location().url===sdkURL && m.text().includes('ERR_BLOCKED_BY_CLIENT')) expected.push(m.text())
      else error('console',m.text())
    })
    page.on('response',r=>{if(r.status()>=400) error('http',r.url())})
    page.on('requestfailed',r=>{
      if(block && r.url()===sdkURL) expected.push(r.failure().errorText)
      else error('request',r.url()+' '+r.failure().errorText)
    })
    if(deny) await context.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw new DOMException('Storage denied','SecurityError')}}))
    if(hz) await context.addInitScript(rate=>{
      // Only the browser frame scheduler is substituted. Wall time stays real.
      const origin=performance.now()
      window.requestAnimationFrame=cb=>{
        const now=performance.now()
        const next=origin+(Math.floor((now-origin)*rate/1000)+1)*1000/rate
        return setTimeout(()=>cb(performance.now()),Math.max(1,Math.ceil(next-now)))
      }
      window.cancelAnimationFrame=id=>clearTimeout(id)
    },hz)
    await page.exposeFunction('sdkEvent',(name,key,value)=>{
      calls.push(name)
      if(name==='set') cloud.set(key,value)
      if(name==='remove') cloud.delete(key)
    })
    await context.route('**/*',async route=>{
      const url=route.request().url()
      network.push(url)
      if(url===sdkURL) {
        if(block) return route.abort('blockedbyclient')
        return route.fulfill({contentType:'text/javascript',body:`
        const memory=new Map(${JSON.stringify([...cloud])}),ads=${JSON.stringify(ads)}
        window.CrazyGames={SDK:{
          init:()=>sdkEvent('init'),
          game:{settings:{muteAudio:false},addSettingsChangeListener(fn){this.listener=fn},
            ...Object.fromEntries(['loadingStart','loadingStop','gameplayStart','gameplayStop','happytime'].map(name=>[name,()=>sdkEvent(name)]))},
          data:{getItem(k){sdkEvent('get');return memory.get(k)??null},setItem(k,v){memory.set(k,v);sdkEvent('set',k,v)},removeItem(k){memory.delete(k);sdkEvent('remove',k)}},
          ad:{requestAd(type,cb){sdkEvent(type);cb.adStarted();setTimeout(()=>{const action=ads.shift()||'adFinished'; cb[action]();cb[action]()},500)}}
        }}`})
      }
      if(sandbox && url===base+'/frame') return route.fulfill({contentType:'text/html',body:'<!doctype html><link rel="icon" href="data:,"><style>body{margin:0}iframe{border:0;width:100vw;height:100vh}</style><iframe sandbox="allow-scripts" src="'+host+'"></iframe>'})
      if(url.startsWith(base+'/')) return route.continue()
      if(host && url.startsWith(host)) {
        const file=new URL(url).pathname.slice(1)||'index.html'
        if(report.targets.basic.files.includes(file)) return route.fulfill({path:resolve(tmp,file),contentType:types[file.split('.').pop()]})
      }
      return route.abort()
    })
    await page.goto(sandbox?base+'/frame':(host||base+'/'+target+'/')+'?'+query)
    async function click(go) {
      const b=page.locator('[data-go="'+go+'"]:visible').first()
      await b.waitFor()
      const rect=await b.boundingBox()
      const x=rect.x+rect.width/2,y=rect.y+rect.height/2
      actions.push({go,x,y})
      if(touch) await page.touchscreen.tap(x,y)
      else await page.mouse.click(x,y)
    }
    const view=name=>page.locator('main.'+name).waitFor()
    const observation=()=>page.evaluate(()=>JSON.parse(window.render_game_to_text()))
    const capture=async name=>{
      await page.screenshot({path:shots+name+'.png'})
      assert.ok(fs.statSync(shots+name+'.png').size>4000)
    }
    return {page,context,errors,expected,network,calls,cloud,actions,click,view,observation,capture}
  }
  return {open,browser,base,async close(){await browser.close();server.close();fs.rmSync(tmp,{recursive:true})}}
}

// Each action has to reach a different observable page. Do not inject a
// score, a synthetic choice or a seed. Respect the double-click guard.
export async function turn(run,index=0,keyboard=false) {
  const {page,click}=run
  const old=await page.locator('.story').elementHandle()
  const options=await page.locator('.choice').count()
  const pick=index%options
  await page.waitForFunction(()=>document.getAnimations().every(a=>a.playState!=='running'))
  if(keyboard) await page.keyboard.press(options?String(pick+1):'Space')
  else await click(options?'pick'+pick:'next')
  await page.waitForFunction(el=>!el.isConnected,old)
  await old.dispose()
  return options>0
}
