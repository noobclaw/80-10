import {performance} from 'node:perf_hooks'
import assert from 'node:assert/strict'
import {lab,turn} from './crazygames_browser.mjs'
import {sha,head,write,zip} from './crazygames_common.mjs'

const rig=await lab()
const report={head,zip:sha(zip),bundle:sha('dist/crazygames-qa/game.js'),complete:false,checkpoints:[]}
const save=()=>write('qa/crazygames-soak.json',report)
try {
  const run=await rig.open()
  const {page,click,errors,view,observation}=run
  const cdp=await page.context().newCDPSession(page)
  await cdp.send('Performance.enable')
  await view('home')
  await click('start')
  await view('life')
  let cycles=0,restarts=0,turns=0,choices=0
  const start=performance.now()
  report.started=new Date().toISOString()
  const elapsed=()=>(performance.now()-start)/1000
  async function measure(target) {
    const frameMs=await page.evaluate(async()=>{
      const frame=()=>new Promise(ok=>requestAnimationFrame(ok))
      const first=await frame()
      for(let i=1;i<30;i++) await frame()
      return ((await frame())-first)/30
    })
    const metrics=async()=>Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map(m=>[m.name,m.value]))
    const before=await metrics()
    await cdp.send('HeapProfiler.collectGarbage')
    const {JSHeapUsedSize,Nodes,JSEventListeners}=await metrics()
    const state=await observation()
    const point={target,seconds:+elapsed().toFixed(2),cycles,restarts,turns,choices,age:state.age,screen:state.screen,
      JSHeapUsedSize,Nodes,JSEventListeners,heapBeforeGC:before.JSHeapUsedSize,frameMs:+frameMs.toFixed(3),errors:[...errors]}
    report.checkpoints.push(point)
    save()
    console.info(point)
    assert.deepEqual(errors,[])
    assert.ok(JSHeapUsedSize>0 && Nodes>0 && JSEventListeners>0 && frameMs>0)
    if(target) assert.ok(cycles>report.checkpoints.at(-2).cycles)
  }
  await measure(0)
  for(const target of [600,1200,1800]) {
    while(elapsed()<target) {
      const state=await observation()
      assert.equal(state.paused,false)
      assert.doesNotMatch(state.text,/Q_|[一-鿿ぁ-ヿ가-힯]|NaN|undefined/)
      if(state.screen==='end') {
        assert.equal(state.archived,Math.min(cycles,50))
        await click('restart')
        await view('life')
        assert.equal((await observation()).age,0)
        restarts++
      } else {
        assert.equal(state.screen,'life')
        const choice=await turn(run,turns+cycles,turns%3===0)
        const next=await observation()
        turns++
        if(choice) choices++
        assert.equal(next.decisions,state.decisions+Number(choice))
        if(next.screen==='end') cycles++
      }
      assert.deepEqual(errors,[])
    }
    await measure(target)
  }
  assert.ok(elapsed()>=1800 && cycles>=10 && restarts>=10 && choices>=10)
  assert.equal(sha('dist/crazygames-qa/game.js'),report.bundle)
  assert.equal(sha(zip),report.zip)
  const [a,,,z]=report.checkpoints
  assert.ok(z.JSEventListeners<=a.JSEventListeners+10 && z.Nodes<=a.Nodes+200 && z.JSHeapUsedSize<a.JSHeapUsedSize+10e6)
  report.complete=true
  report.errors=errors
  report.finished=new Date().toISOString()
  save()
} catch(error) {
  report.failure=error.stack
  save()
  throw error
} finally { await rig.close() }

