function code(err) {
  return (
    Number(err && typeof err === 'object' ? (err.errCode !== undefined ? err.errCode : err.errno) : err) || 0
  )
}
function rewarded(tap, store) {
  let ad = null,
    pending = null,
    lastCode = 0,
    created = false,
    serial = 0
  const available = typeof tap.createRewardedVideoAd === 'function'
  function finish(p, status) {
    if (!p || p !== pending) return
    clearTimeout(p.timer)
    pending = null
    if (status === 'ended') status = store.grant(p.slot, p.receipt, p.id) ? 'granted' : 'unsaved'
    p.resolve({ status, code: lastCode })
  }
  function preload() {
    if (!available || created) return ad
    created = true
    try {
      ad = tap.createRewardedVideoAd({ orientation: 'portrait' })
      ad.onLoad(() => {
        lastCode = 0
      })
      ad.onError((err) => {
        lastCode = code(err)
        if (!pending) return
        if (pending.phase === 'show1') pending.failed = true
        else if (pending.phase === 'showing') finish(pending, 'unavailable')
      })
      ad.onClose((res) => {
        if (pending && pending.started) finish(pending, res && res.isEnded === true ? 'ended' : 'incomplete')
      })
    } catch (err) {
      ad = null
      lastCode = code(err)
    }
    return ad
  }
  setTimeout(preload, 900)
  function play(slot, id) {
    if (pending || store.count() >= 30 || !preload())
      return Promise.resolve({
        status: pending ? 'busy' : store.count() >= 30 ? 'limit' : 'unavailable',
        code: lastCode,
      })
    return new Promise((resolve) => {
      const receipt = Date.now().toString(36) + '-' + ++serial + '-' + Math.random().toString(36).slice(2)
      const p = (pending = { slot, id, receipt, resolve, phase: 'show1', failed: false, started: true })
      p.timer = setTimeout(() => finish(p, 'unavailable'), 120000)
      async function show() {
        try {
          await ad.show()
          if (p.failed) return finish(p, 'unavailable')
        } catch (err) {
          if (p !== pending) return
          lastCode = code(err) || lastCode
          p.phase = 'retry'
          p.failed = false
          p.started = false
          try {
            await ad.load()
            if (p !== pending) return
            p.started = true
            await ad.show()
          } catch (e) {
            lastCode = code(e) || lastCode
            return finish(p, 'unavailable')
          }
        }
        if (p === pending) p.phase = 'showing'
      }
      show()
    })
  }
  return {
    available,
    play,
    get busy() {
      return !!pending
    },
  }
}
module.exports = { rewarded, code }
