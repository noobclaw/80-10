// Additional input checks without a host or an autoplay permission override.
const {chromium}=require('playwright'),fs=require('fs'),assert=require('node:assert/strict')
const url=require('url').pathToFileURL(require('path').resolve('dist/xhs-minitool/index.html')).href
async function run(){
  const browser=await chromium.launch({channel:'chrome',headless:true,args:['--autoplay-policy=user-gesture-required']})
  const report={chrome:browser.version(),tests:[],errors:[],zipSHA256:require('crypto').createHash('sha256').update(fs.readFileSync('dist/one-life-xhs-1.0.2.zip')).digest('hex')}
  try{
    for(const [type,gesture] of [['touch screen',p=>p.touchscreen.tap(120,225)],['mouse',p=>p.mouse.click(126,200)],['keyboard',p=>p.keyboard.press('Space')]]){
      const context=await browser.newContext({offline:true,hasTouch:true,isMobile:true,viewport:{width:375,height:812}})
      const p=await context.newPage()
      p.on('pageerror',e=>report.errors.push(e.message))
      p.on('request',r=>{if(!r.url().startsWith('file:'))report.errors.push(r.url())})
      await p.goto(url)
      await p.waitForFunction(()=>window.render_game_to_text)
      assert(await p.evaluate(()=>document.querySelector('audio').paused))
      await gesture(p)
      await p.waitForFunction(()=>{const a=document.querySelector('audio');return !a.paused&&!a.muted&&a.currentTime>.15},null,{timeout:2800})
      report.tests.push(type+' first gesture started music')
      if(type==='touch screen'){
        await p.locator('[data-key=games]').tap()
        assert.equal(await p.locator('.book').count(),8)
        await p.locator('#sheet [data-key=follow]').tap()
        assert(await p.locator('#arc').isVisible())
        await p.locator('#sheet [data-key=redeem]').tap()
        assert(await p.locator('#code').isVisible())
        report.tests.push('tap through games, guide and redemption without SDK')
        await p.evaluate(()=>window.dispatchEvent(new Event('pagehide')))
        assert(await p.evaluate(()=>Array.from(document.querySelectorAll('audio')).every(a=>a.paused)))
        await p.evaluate(()=>window.dispatchEvent(new Event('pageshow')))
        await p.waitForFunction(()=>!document.querySelector('audio').paused,null,{timeout:2500})
        report.tests.push('pagehide and pageshow')
      }
      await context.close()
    }
    assert.equal(report.errors.length,0)
    fs.writeFileSync('dist/xhs-smoke/touch.json',JSON.stringify(report,null,2))
    console.log(report)
  }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1})
