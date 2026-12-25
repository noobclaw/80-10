const E = require('./Engine.js')
const bytes = text => new Blob([text]).size
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms))
const ignore = () => {}
async function timed(action, ms = 4000) {
  let timer
  try {
    const timeout = new Promise((_, reject) => { timer = setTimeout(() => reject(Error('timeout')), ms) })
    const result = await Promise.race([action(), timeout])
    if (result && (Number(result.errCode) || /:fail/.test(result.errMsg))) throw result
    return result
  } finally { clearTimeout(timer) }
}

// The panel can resolve even on dismissal. Require a specific final outcome.
function confirmed(method,r){
  if(!r||r.errMsg&&r.errMsg!==method+':ok')return false
  const parts=[r,r.data,r.result].filter(v=>v&&typeof v==='object')
  if(parts.some(o=>o.cancel||o.cancelled||o.canceled||o.isCancel||o.isCancelled||o.isCanceled||
    o.draft||o.isDraft||o.panelOpened||o.success===false||o.shared===false||o.published===false||
    o.completed===false||o.posted===false||o.routed===false||o.result===false||Number(o.errCode)||
    /cancel|draft|open|fail|pending|dismiss|取消|草稿/i.test([o.message,o.status,o.result,o.action,o.state,o.data,String(o.errMsg||"").replace(method,"")].join(' '))))return false
  // routed alone means the draft opened. Require a positive completion.
  if(method==='interactionOpenApi')return parts.some(o=>
    o.posted===true||o.published===true||o.completed===true||o.success===true||['posted','published'].includes(o.status))
  if(r.errMsg!==method+':ok')return false
  // Offline manual §3.3: postNote:ok confirms tapping Publish, not moderation.
  // §3.17: share:ok alone does not establish that sharing finished.
  if(method==='postNote')return true
  const outcome='shared'
  return parts.some(o=>o[outcome]===true||o.status===outcome||o.result===outcome)
}

async function readHost(notify) {
  const sdk = window.xhs || {}, mt = sdk.miniTool || {}
  let opts = sdk.launchOptions || {}
  const build = () => Number(opts.miniToolEnv && opts.miniToolEnv.buildVersion)
  if (!build() && typeof mt.getLaunchOptions === 'function') {
    try { opts = Object.assign({}, opts, await timed(() => mt.getLaunchOptions(), 1500)) } catch (e) {}
  }
  const version = Math.floor(build() / 1000) || 0
  const has = (name, min = 0) => version >= min && typeof mt[name] === 'function'
  const call = (name, arg, ms) => timed(() => arg === undefined ? mt[name]() : mt[name](arg), ms)
  const optional = (name, min, arg) => { if (has(name,min)) call(name,arg).catch(ignore) }
  let capsule=null,lastBuzz = -Infinity, layout = 0
  async function insets() {
    const token = ++layout
    if (!has('getWindowInfo',9490)) return
    try {
      const info = await call('getWindowInfo', undefined, 1500)
      if (token !== layout) return
      const safe = info.safeArea || {}, menu = info.menuButtons || {}
      const valid = r => r && r.width > 0 && r.height > 0
      const c=menu.capsule
      capsule=valid(c)&&[c.left,c.top,c.width,c.height].every(Number.isFinite)&&c.left>=0&&c.top>=0&&
        c.left+c.width<=innerWidth+1&&c.top+c.height<=innerHeight+1?c:null
      const rects = capsule ? [menu.capsule] : [menu.back,menu.me,menu.share].filter(valid)
      const top = Math.max(safe.top || 0, ...rects.map(r => r.bottom || r.top + r.height))
      const sides = {top:top + 8, left:Math.max(safe.left||0,(info.gestureArea||{}).right||0),
        bottom:safe.bottom ? innerHeight-safe.bottom : 0, right:safe.right ? innerWidth-safe.right : 0}
      Object.keys(sides).forEach(k => document.documentElement.style.setProperty('--'+k, Math.max(0,sides[k])+'px'))
    } catch (e) {}
  }
  function snapshot() {
    try {
      const raw = opts.miniToolSnapshotInfo || (opts.query || {}).miniToolSnapshotInfo || (opts.miniToolEnv || {}).miniToolSnapshotInfo
      if (typeof raw !== 'string' || bytes(raw)>2048) return
      const {mode,seed,country,age,gifts} = JSON.parse(raw)
      if (!['world','china'].includes(mode) || !Number.isInteger(seed) || seed<1 || seed>4294967295 ||
          !Number.isInteger(age) || age<0 || age>115 || E.newPerson({mode,seed}).country !== country) return
      return {mode,seed,country,age,gifts:[1,2,3].includes(gifts)?gifts:0}
    } catch (e) {}
  }
  async function verse(prompt) {
    try {
      if (!sdk.AI || typeof sdk.AI.createModel !== 'function') return
      const r = await timed(() => sdk.AI.createModel('DeepSeek-V4.1-Flash-1017')
        .generateText({messages:[{role:'user',content:prompt}]}),3500)
      const text = r.choices[0].message.content.trim().replace(/\s+/g,'')
      if (/^[^。！？<>]{2,28}[。！？][^。！？<>]{2,28}[。！？]$/.test(text) && /[一-龥]/.test(text)) return text
    } catch (e) {}
  }
  let busy = false
  async function send(action, canvas, state) {
    if (busy) return
    busy = true
    try {
      if(action==='share'){
        if(!has('share',9530))return notify('当前版本不支持分享，请在新版小红书中打开')
        const res=await call('share',canvas?{type:'image',image_resource:canvas.toDataURL('image/png')}:{type:'card'},120000)
        if(confirmed('share',res))return true
        return notify('未确认分享完成，未计次。终局发笔记也能领礼')
      }
      const method = {note:'postNote',pk:'interactionOpenApi',save:'saveImageToPhotosAlbum'}[action]
      const media = action === 'save' && has('saveMediaToPhotosAlbum')
      const direct=has(method,action==='pk'?9490:action==='save'?9420:0)
      if(action==='pk')await storage.flush()
      const data=canvas.toDataURL('image/png')
      let filePath
      if(has('writeTempFile')){
        try{filePath=(await call('writeTempFile',{data})).filePath}catch(e){}
      }
      if(action!=='save'&&(!direct||!filePath)){
        if(!has('saveImageToPhotosAlbum',9420))return 'preview'
        try{
          const saved=await call('saveImageToPhotosAlbum',{filePath:filePath||data},15000)
          if(!saved||saved.errMsg!=='saveImageToPhotosAlbum:ok')return 'preview'
          return notify(action==='pk'?'人生战报已存相册，去评论区贴图晒一晒吧':'人生战报已存相册，去发笔记吧')
        }catch(e){return 'preview'}
      }
      const born=E.birthArea(state).ko
      const title=state.mode==='birth'?'我的今日出生预测':'我的人生战报'
      const content=state.year+' 年，我出生在'+born+'。'+(state.age?'这一生走过了 '+state.age+' 年。':'')+'同样的起点，你会走出怎样的一生？'
      if(action==='note'){
        const res=await call(method,{title,content,pageType:'photo_publish',mediaInfo:{image_resources:[{url:filePath}]}},180000)
        if(confirmed(method,res))return true
        return notify('未收到笔记发布确认，今日进度未变')
      }else if(action==='pk'){
        const miniToolSnapshotInfo=JSON.stringify({mode:state.game,seed:state.seed0,country:E.birthArea(state).id,age:state.age,gifts:state.opt.gifts})
        if(bytes(miniToolSnapshotInfo)>2048)throw Error()
        const r=await call(method,{payload:{action:'post_comment',content,
          media_bean:[{media_type:'image',cover_image_url:filePath}],miniToolSnapshotInfo},saveToAlbum:false},15000)
        if(confirmed(method,r))return true
        return notify('未收到评论发布确认，今日进度未变')
      } else {
        if(!media&&!direct)return 'preview'
        filePath=filePath||data
        if (media) {
          const r = await call('saveMediaToPhotosAlbum',{items:[{type:'image',filePath}]},15000)
          if (r.results[0].errCode !== 0) throw Error()
        } else {
          const r = await call(method,{filePath},15000)
          if (!r || r.errMsg !== method+':ok') throw Error()
        }
        notify('纪念卡已存入相册')
      }
    } catch (e) { notify('操作取消或未完成，请检查授权后重试') }
    finally { busy = false }
  }
  const gifts=require('./gifts').wallet(has,call,notify)
  const storage = createStorage(has,call,notify,gifts)
  return {version,has,gifts,capsule:()=>capsule,insets,snapshot:snapshot(),verse,send,storage,rank:createRank(has,call),
    reward:()=>call('rewardAuthor',undefined,15000).catch(()=>notify('未完成赞赏')),
    retention:()=>optional('setCloseRetentionEnabled',9533,{enabled:true}),
    keep:on=>optional('setKeepScreenOn',9550,{keepScreenOn:on}),
    buzz() {
      if (performance.now()-lastBuzz < 65) return
      lastBuzz=performance.now()
      optional('vibrateShort',9500,{type:'light'})
    }}
}

// The engine saves synchronously (often many times per fast-forward).
// Coalesce each turn, then serialize host writes behind the previous turn.
function createStorage(has,call,notify,gifts) {
  const mem = new Map(), dirty = new Set(), pref='one-life.xhs.preferences'
  const live=E.liveKey, archive=E.archiveKey
  let writable=false, chain=Promise.resolve(), queued=false
  let cloud=['queryCloudStorage','addCloudStorage','updateCloudStorage'].every(n=>has(n,9510))
  let cloudTimer, nextCloud=0, syncing=false
  const collection='life_archive'
  function disable() { writable=false; notify('存档不可用，本次进度仅在当前页面保留') }
  function flush() {
    if (!queued && writable && dirty.size) {
      queued=true
      chain=chain.then(async()=>{
        queued=false
        if (!writable) return
        const batch=Array.from(dirty,key=>[key,mem.get(key)])
        dirty.clear()
        for (const [key,data] of batch) {
          if (bytes(data)>1000000) throw Error()
          const r=await call('setStorage',{key,data})
          if (!r || r.errMsg!=='setStorage:ok') throw Error()
        }
      }).catch(disable)
    }
    return chain
  }
  E.bindStorage({getItem:key=>mem.get(key)||null,setItem(key,data){
    mem.set(key,data)
    if (writable) { dirty.add(key); flush() }
  }})
  async function init() {
    if (!has('getStorage',9460)||!has('setStorage',9460)) { disable(); return {} }
    try {
      const keys=has('getStorageInfo',9460)?(await call('getStorageInfo')).keys:null
      if (keys!==null && !Array.isArray(keys)) throw Error()
      const reads=await Promise.all([live,archive,pref].map(async key=>{
        if (keys && !keys.includes(key)) return
        const r=await call('getStorage',{key})
        if (!r || !('data' in r)) throw Error()
        if (!keys && (r.data===null||r.data==='')) return
        if (typeof r.data!=='string' || !JSON.parse(r.data)) throw Error()
        return [key,r.data]
      }))
      for(const pair of reads) if(pair) mem.set(pair[0],pair[1])
      const state=E.load(), all=E.loadArchive()
      const valid=s=> s && s.part>=0 && s.part<=1 && s.yearSec>0 && [1,2,4].includes(s.speed) &&
        Array.isArray(s.ills) && Array.isArray(s.decisions) && Array.isArray(s.queue) && s.opt.seed===s.seed0
      if (mem.has(live) && !valid(state)) { mem.delete(live); throw Error() }
      if (mem.has(archive) && (!Array.isArray(JSON.parse(mem.get(archive))) ||
          all.length!==JSON.parse(mem.get(archive)).length || !all.every(s=>valid(s)&&s.mode==='result'))) throw Error()
      const preferences=JSON.parse(mem.get(pref)||'{}')
      if (typeof preferences!=='object' || Array.isArray(preferences)) throw Error()
      await gifts.init(keys)
      writable=true
      return preferences
    } catch (e) { disable(); return {} }
  }
  // Cloud rows store compact, versioned engine replay codes, never host profiles.
  async function sync(write=false) {
    if (!cloud || !writable) return
    if (syncing || Date.now()<nextCloud) {
      if (write && !cloudTimer) cloudTimer=setTimeout(()=>{ cloudTimer=null; sync(true) },Math.max(1000,nextCloud-Date.now()))
      return
    }
    syncing=true
    try {
      await flush()
      if (!writable) return
      const page=await call('queryCloudStorage',{collection})
      if (!Array.isArray(page.items) || page.hasMore || page.items.length>1) return
      const row=page.items[0], codes=row?row.content.codes:[]
      if (!Array.isArray(codes) || codes.length>50 || (row && !row.id)) return
      const all=E.loadArchive(), seen=new Set(all.map(E.lifeCode))
      const added=[]
      for (const code of codes) {
        if (seen.has(code)) continue
        const s=E.replay(code)
        if (!s || s.mode!=='result') return
        added.push(s); seen.add(code)
      }
      if (added.length) {
        const combined=all.concat(added).slice(0,50)
        if (bytes(JSON.stringify(combined))>1000000) return
        mem.set(archive,JSON.stringify(combined)); dirty.add(archive); await flush()
      }
      if (!write || !writable) return
      const content={codes:Array.from(seen).slice(0,50)}
      if (!content.codes.length || bytes(JSON.stringify(content))>65536 ||
          JSON.stringify(content.codes)===JSON.stringify(codes)) return
      nextCloud=Date.now()+60000
      const res=await call(row?'updateCloudStorage':'addCloudStorage',{collection,items:[row?{id:row.id,content}:{content}]})
      if (res.data[0].status==='UNKNOWN') await call('queryCloudStorage',{collection})
      if (res.data[0].status!=='SUCCESS') return
    } catch (e) {
      if (e.errCode===1006) cloud=false
      if (e.errCode===2009) nextCloud=Date.now()+60000
      if (e.errCode===2004) await call('queryCloudStorage',{collection}).catch(ignore)
    } finally { syncing=false }
  }
  return {init,flush,sync,preferences(p){ mem.set(pref,JSON.stringify(p)); dirty.add(pref); flush() }}
}

function createRank(has,call) {
  const boards={longevity:1,life_score:2}, cache=new Map(), pending=new Map()
  let enabled=['submitScore','getRankList','getMyRank'].every(n=>has(n,9510)), cooldown=0
  async function request(name,args) {
    for (let i=0;;i++) {
      if (!enabled || Date.now()<cooldown) throw Error('cooldown')
      try { return await call(name,args) }
      catch (e) {
        if (e.errCode===1005) enabled=false
        if (e.errCode===2009) cooldown=Date.now()+60000
        if (e.errCode!==2002 || i>=4) throw e
        await sleep(500*Math.pow(2,i))
      }
    }
  }
  async function list(key,period) {
    const id=key+period, hit=cache.get(id)
    if (hit && Date.now()-hit.at<30000) return hit
    if (pending.has(id)) return pending.get(id)
    const args={board:boards[key],period}
    const job=Promise.all(['getRankList','getMyRank'].map(n=>request(n,args))).then(([r,m])=>{
      const labels={EXACT:'第 '+m.rank+' 名 · '+m.score,OVER_LIMIT:'500+',NO_SCORE:'本期暂无成绩',NOT_PARTICIPATING:'未参与'}
      if (!Array.isArray(r.data) || !labels[m.status]) throw Error()
      const value={rows:r.data,mine:labels[m.status],at:Date.now()}
      cache.set(id,value)
      return value
    })
    pending.set(id,job)
    try { return await job } finally { pending.delete(id) }
  }
  return {available:()=>enabled,list,async submit(age,score){
    if (!enabled) return
    for (const [key,value] of [['longevity',age],['life_score',score]]) {
      if (!Number.isFinite(value) || Math.abs(value)>1000000) continue
      try { await request('submitScore',{board:boards[key],score:value}); cache.clear() } catch (e) {}
    }
  }}
}
module.exports=readHost
