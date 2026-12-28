// The build defines BASIC_LAUNCH. Unit tests can select either path without a browser.
export function bridge(env, change, basic = true) {
  const queryMute = new URLSearchParams(env.location.search).get('muteAudio') === 'true'
  let sdk, platformMute = false, active = false, wantsPlay = false, busy = false
  let background = env.document.hidden, blurred = false
  const blocked = () => busy || background || blurred
  const muted = () => blocked() || platformMute || queryMute
  function notify(event) {
    try { sdk?.game[event]?.() } catch {}
  }
  function sync() {
    const playing = wantsPlay && !blocked()
    if (playing !== active) {
      active = playing
      notify(active ? 'gameplayStart' : 'gameplayStop')
    }
    change(muted(),blocked(),busy)
  }
  async function init() {
    const candidate = env.CrazyGames?.SDK
    if (candidate) {
      let timeout
      try {
        await Promise.race([candidate.init(),new Promise((_,reject) => {
          timeout = setTimeout(reject,3500)
        })])
        sdk = candidate
      } catch {} finally { clearTimeout(timeout) }
    }
    notify('loadingStart')
    try {
      platformMute = !!sdk?.game.settings?.muteAudio
      sdk?.game.addSettingsChangeListener?.(value => {
        if (typeof value?.muteAudio === 'boolean') platformMute = value.muteAudio
        sync()
      })
    } catch {}
    env.document.addEventListener('visibilitychange',()=>{background = env.document.hidden; sync()})
    env.addEventListener('blur',()=>{blurred = true; sync()})
    env.addEventListener('focus',()=>{blurred = false; sync()})
    env.addEventListener('pagehide',()=>{background = true; sync()})
    env.addEventListener('pageshow',()=>{background = env.document.hidden; sync()})
    sync()
  }
  const memory = new Map()
  function storage(method,key,value) {
    if (method === 'removeItem') memory.delete(key)
    if (method === 'setItem') memory.set(key,value)
    for (const get of [()=>sdk?.data,()=>env.localStorage]) {
      try {
        const store = get()
        if (!store) continue
        if (method === 'removeItem') { store.removeItem(key); continue }
        if (method === 'setItem') { store.setItem(key,value); return }
        const data = store.getItem(key)
        if (data != null) return data
      } catch {}
    }
    return memory.get(key) ?? null
  }
  function ad(type,reason) {
    if (typeof BASIC_LAUNCH !== 'undefined' ? BASIC_LAUNCH : basic) return Promise.resolve(false)
    if (blocked() || !sdk?.ad || !(type === 'midgame' && reason === 'rebirth' || type === 'rewarded' && reason === 'reroll')) return Promise.resolve(false)
    busy = true
    sync()
    return new Promise(resolve => {
      let done = false
      function finish(reward) {
        if (done) return
        done = true
        clearTimeout(timer)
        busy = false
        sync()
        resolve(reward)
      }
      const timer = setTimeout(()=>finish(false),65000)
      try {
        sdk.ad.requestAd(type, {
          adStarted(){ if (!done) sync() },
          adFinished(){ finish(true) },
          adError(){ finish(false) }
        })
      } catch { finish(false) }
    })
  }
  return {init,muted,blocked,ad,
    ready:()=>notify('loadingStop'),
    play(value){ wantsPlay = value; sync() },
    celebrate:()=>notify('happytime'),
    getItem:key=>storage('getItem',key),
    setItem:(key,value)=>storage('setItem',key,value),
    removeItem:key=>storage('removeItem',key)
  }
}
