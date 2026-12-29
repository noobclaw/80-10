import assert from 'node:assert/strict'
import {createServer} from 'node:http'
import {execFileSync} from 'node:child_process'
import {mkdtempSync,readFileSync,rmSync,readdirSync} from 'node:fs'
import {extname,resolve} from 'node:path'
import {createHash} from 'node:crypto'
import {dependency,sdkUrl,zip,configName,validateConfig} from './playgama_common.mjs'

export const shots = 'qa/playgama-shots'
export const sha256 = path => createHash('sha256').update(readFileSync(path)).digest('hex')
export const sdkPath = process.env.PLAYGAMA_BRIDGE_JS

export async function withGame(run) {
  const tmp = mkdtempSync(resolve('dist/.pg-'))
  const dir = resolve(tmp,'game')
  const old = process.env.TMPDIR
  process.env.TMPDIR = tmp
  let browser,server
  try {
    execFileSync('python3',['-m','zipfile','-e',zip,dir])
    const files = readdirSync(dir,{recursive:true})
    assert(files.includes('index.html') && files.includes(configName))
    const report=JSON.parse(readFileSync('dist/playgama-build-report.json','utf8'))
    assert.equal(report.zip.sha256,sha256(zip))
    assert.deepEqual(files.sort(),Object.keys(report.hashes).sort())
    for(const file of files) {
      assert.match(file,/^[a-z0-9-]+[.](html|css|js|json|svg|mp3|wav)$/)
      assert.equal(sha256(resolve(dir,file)),report.hashes[file])
    }
    validateConfig(JSON.parse(readFileSync(resolve(dir,configName),'utf8')))
    const art=files.filter(name=>name.endsWith('.svg'))
    assert.equal(art.length,5)
    const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.wav':'audio/wav','.mp3':'audio/mpeg'}
    server = createServer((req,res)=>{
      const name = new URL(req.url,'http://localhost').pathname.slice(1) || 'index.html'
      if (!files.includes(name) || !types[extname(name)]) return res.writeHead(404).end()
      res.setHeader('Content-Type',types[extname(name)])
      res.end(readFileSync(resolve(dir,name)))
    })
    await new Promise((ok,fail)=>server.once('error',fail).listen(0,'127.0.0.1',ok))
    browser = await dependency('playwright-core').chromium.launch({
      executablePath:process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true})
    await run({browser,art,dir,url:'http://127.0.0.1:'+server.address().port})
  } finally {
    await browser?.close()
    server?.close()
    if (old) process.env.TMPDIR=old
    else delete process.env.TMPDIR
    rmSync(tmp,{recursive:true,force:true})
  }
}

// Only the mock replaces the host and supplies a repeatable deal. Storage lives
// in the test process across navigations, independent of browser storage APIs.
function mockBridge({language,seed,rewarded,audio,initial}) {
  const listeners = {}, log = []
  const on = (key,fn)=>{ (listeners[key] ||= []).push(fn) }
  const qa = window.qa = {log,initial,emit:(key,value)=>{
    for (const fn of listeners[key+'_state_changed'] || []) fn(value)
  }}
  const sdk = window.bridge = {
    version:'2.5.3',
    initialize:async()=>log.push(['initialize',sdk.engine,sdk.gameVersion]),
    setGameLoadingProgress:n=>log.push(['progress',n,!!document.querySelector('main button')]),
    storage:{
      async get(keys,parse) {
        log.push(['get',keys,parse])
        return keys.map(k=>initial[k]??null)
      },
      async set(...args) {
        if(args.length!==2 || typeof args[0]!=='string') throw Error('storage.set signature')
        const [key,value]=args
        initial[key]=value
        log.push(['set',key])
        await window.persist(key,value)
      },
      flush:async()=>log.push(['flush'])
    },
    platform:{language,isAudioEnabled:audio,isPaused:false,on,sendMessage:async(...args)=>log.push(args)},
    advertisement:{isRewardedSupported:rewarded,isInterstitialSupported:true,on,
      showInterstitial(id) {
        log.push(['showInterstitial',id])
        qa.emit('interstitial','opened')
        log.push(['interstitial paused',document.querySelector('main').inert,
          [...document.querySelectorAll('audio')].every(a=>a.muted && a.paused),document.body.classList.contains('paused')])
        setTimeout(()=>qa.emit('interstitial','closed'),80)
      },showRewarded:id=>log.push(['showRewarded',id])}
  }
  // Only the random draw is fixed. All input and state changes use the shipped UI.
  const draws=[seed,31714367,85123,23145678,41252,1313131]
  const random=Math.random
  Math.random=()=>draws.length ? (draws.shift()+0.25)/4294967295 : random()
}

export async function openGame({browser,url,art},width,height,options={}) {
  const {real=false,touch=false,language='en',seed=42,rewarded=true,audio=true}=options
  if(real) assert(sdkPath,'Set PLAYGAMA_BRIDGE_JS to the Bridge JS file')
  const page=await browser.newPage({viewport:{width,height},isMobile:touch,hasTouch:touch,
    locale:'en-US',deviceScaleFactor:1,serviceWorkers:'block'})
  page.setDefaultTimeout(10000)
  const errors=[],config=[],storage={},requests=[],steps=[]
  page.on('pageerror',e=>errors.push('pageerror '+e.stack))
  page.on('console',m=>{if(m.type()==='error') errors.push('console.error '+m.text())})
  page.on('requestfailed',r=>errors.push('failed '+r.url()+' '+r.failure()?.errorText))
  page.on('response',r=>{
    if(r.status()>=400) errors.push(r.status()+' '+r.url())
    if(r.url()===url+'/'+configName) config.push(r.status())
  })
  if(!real) await page.exposeFunction('persist',(key,value)=>{storage[key]=value})
  else await page.addInitScript(()=>{
    window.overlayEvents=[]
    new MutationObserver(records=>{
      for(const r of records) for(const n of r.addedNodes)
        if(n.id==='loading-overlay') window.overlayEvents.push('shown')
      if(window.overlayEvents.at(-1)==='shown' && !document.getElementById('loading-overlay'))
        window.overlayEvents.push('removed')
    }).observe(document,{childList:true,subtree:true})
  })
  await page.route('**/*',route=>{
    const address=route.request().url()
    if(address===sdkUrl) {
      requests.push(address)
      return route.fulfill({contentType:'text/javascript',...(real ? {path:sdkPath} :
        {body:'('+mockBridge.toString()+')('+JSON.stringify({language,seed,rewarded,audio,initial:storage})+')'})})
    }
    if(new URL(address).origin!==url) return route.abort()
    return route.continue()
  })
  const wait = selector=>page.waitForSelector(selector)
  const button = k=>page.locator('[data-go="'+k+'"]:visible')
  const inputs=[]
  async function click(k) {
    if(k==='next'||k.startsWith('pick')) await page.waitForTimeout(145)
    if(touch) await button(k).tap()
    else await button(k).click()
    inputs.push(k)
    if(!['reroll','rescue'].includes(k)) await page.waitForFunction(()=>!document.querySelector('main').inert)
  }
  async function boot(reload=false) {
    if(reload) await page.reload()
    else await page.goto(url)
    await wait('html[data-ready="true"] main')
    await page.locator('#loading-overlay').waitFor({state:'detached'})
    await page.evaluate(files=>Promise.all(files.map(src=>Object.assign(new Image(),{src}).decode())),art)
    await page.evaluate(()=>document.fonts.ready)
  }
  try { await boot() }
  catch(error) {process.stderr.write(JSON.stringify(errors)+'\n'); throw error}
  return {page,width,height,real,touch,boot,button,wait,click,inputs,errors,steps,requests,config,storage,
    log:()=>page.evaluate(()=>qa.log),emit:(k,v)=>page.evaluate(([k,v])=>qa.emit(k,v),[k,v])}
}

export async function check(g,scene,shot) {
  const state=await g.page.evaluate(async()=>{
    await Promise.all([...document.images].map(i=>i.decode()))
    const issues=[],doc=document.documentElement,book=document.querySelector('main')
    if(document.querySelector('a[href],input,textarea')) issues.push('forbidden control')
    if(doc.scrollWidth>innerWidth || doc.scrollHeight>innerHeight || scrollX || scrollY) issues.push('document overflow')
    if([...document.images].some(i=>!i.complete||!i.naturalWidth)) issues.push('broken image')
    if(/[_][a-z_]{6}\d{2}|[\u3000-\u30ff\u3400-\u9fff\uac00-\ud7af\uff00-\uffef]|undefined|NaN|\{\d+\}/u.test(book.innerText)) issues.push('untranslated '+book.innerText)
    let elements=0,controls=0
    for(const n of document.querySelectorAll('main,main *')) {
      if(!n.getClientRects().length)continue
      const r=n.getBoundingClientRect(),label=n.dataset.go||n.className||n.tagName
      const list=n.parentElement.closest('.log,.list')
      elements++
      // Journals and past lives intentionally scroll vertically. Test their
      // own bounds, horizontal fit and the complete size of every record.
      if(r.left < -1 || r.right>innerWidth+1 || (!list && (r.top < -1 || r.bottom>innerHeight+1)))
        issues.push([label,'viewport',r.toJSON()])
      if(n.clientWidth && (n.scrollWidth>n.clientWidth+1 ||
        (!n.matches('.log,.list') && n.scrollHeight>n.clientHeight+1)))
        issues.push([label,'clipping',n.scrollWidth,n.clientWidth,n.scrollHeight,n.clientHeight])
      if(n.matches('button:enabled')) {
        controls++
        for(const [x,y] of [[.5,.5],[.12,.22],[.88,.78]]) {
          if(!n.contains(document.elementFromPoint(r.x+r.width*x,r.y+r.height*y))) issues.push([label,'occluded'])
        }
      }
    }
    return {issues,controls,elements,viewport:[innerWidth,innerHeight],view:book.className,
      age:document.querySelector('.identity strong')?.lastChild.textContent,
      title:document.querySelector('.story h2,article header,h1')?.textContent}
  })
  if(shot)await g.page.screenshot({path:shot,animations:'disabled'})
  assert.deepEqual(g.errors,[])
  assert.deepEqual(state.viewport,[g.width,g.height])
  assert.deepEqual(state.issues,[],g.width+' '+scene+' '+JSON.stringify(state.issues))
  g.steps.push({scene,...state,shot})
  return state
}
