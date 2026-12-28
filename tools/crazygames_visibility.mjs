import assert from 'node:assert/strict'
import {setTimeout as delay} from 'node:timers/promises'
import {sdkURL} from './crazygames_common.mjs'

// Playwright's focus emulation can keep even background tabs visible.
// Create a separate native CDP tab without that override and use mouse input.
export async function visibility({browser,base}) {
  const c=await browser.newBrowserCDPSession()
  const create=()=>c.send('Target.createTarget',{url:'about:blank'})
  const {targetId}=await create()
  const {sessionId}=await c.send('Target.attachToTarget',{targetId,flatten:false})
  const pending=new Map(), errors=[]
  let next=1
  function send(method,params={}) {
    return new Promise((resolve,reject)=>{
      const id=next++
      pending.set(id,{resolve,reject,method})
      c.send('Target.sendMessageToTarget',{sessionId,message:JSON.stringify({id,method,params})}).catch(reject)
    })
  }
  c.on('Target.receivedMessageFromTarget',e=>{
    if(e.sessionId!==sessionId)return
    const m=JSON.parse(e.message)
    if(m.method==='Fetch.requestPaused') {
      send('Fetch.fulfillRequest',{requestId:m.params.requestId,responseCode:200,body:''})
    }
    if(m.method==='Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.text)
    if(!pending.has(m.id))return
    const handler=pending.get(m.id)
    pending.delete(m.id)
    if(m.error) handler.reject(Error(handler.method+' '+JSON.stringify(m.error)))
    else handler.resolve(m.result)
  })
  const observe=async expression=>(await send('Runtime.evaluate',{expression,returnByValue:true})).result.value
  const snapshot=()=>observe(`(()=>{
    if (!window.render_game_to_text || !document.querySelector('main button,main.spin')) return null
    const {screen,paused,spinMs,muted}=JSON.parse(window.render_game_to_text())
    const a=[...document.querySelectorAll('audio')]
    return {screen,paused,spinMs,muted,hidden:document.hidden,focused:document.hasFocus(),
      silent:a.filter(el=>el.muted&&el.paused).length,playing:!a[0].paused,bgmTime:a[0].currentTime}
  })()`)
  async function until(predicate) {
    const limit=Date.now()+5500
    let value
    while(Date.now()<limit) {
      value=await snapshot()
      if(value && predicate(value)) return value
      await delay(20)
    }
    throw Error('visibility timeout '+JSON.stringify(value))
  }
  await send('Runtime.enable')
  await send('Fetch.enable',{patterns:[{urlPattern:sdkURL}]})
  await send('Page.navigate',{url:base+'/qa/'})
  await until(s=>s.screen==='home')
  const pos=await observe(`(()=>{const b=document.querySelector('[data-go=start]').getBoundingClientRect();return {x:b.left+b.width/2,y:b.top+b.height/2}})()`)
  for(const type of ['mousePressed','mouseReleased']) await send('Input.dispatchMouseEvent',{type,...pos,button:'left',clickCount:1})
  const before=await until(s=>s.spinMs>90 && s.playing && s.bgmTime>0)
  const other=await create()
  const hidden=await until(s=>s.hidden && s.paused && s.muted)
  assert.equal(hidden.silent,6)
  // Stay hidden longer than the complete spin, then sample before activation.
  await delay(1450)
  const after=await snapshot()
  assert.equal(after.hidden,true)
  assert.equal(after.spinMs,hidden.spinMs)
  assert.equal(after.bgmTime,hidden.bgmTime)
  assert.equal(after.screen,'spin')
  await c.send('Target.activateTarget',{targetId})
  const resumed=await until(s=>!s.hidden && s.playing && !s.paused && s.spinMs>after.spinMs)
  const finished=await until(s=>s.screen==='life')
  await c.send('Target.closeTarget',other)
  await c.send('Target.closeTarget',{targetId})
  assert.deepEqual(errors,[])
  return {before,hidden,after,resumed,finished,errors}
}
