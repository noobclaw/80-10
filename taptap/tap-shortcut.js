const { code } = require('./tap-ad')
function desktop(options) {
  return [options, options && options.query].some(
    (v) =>
      v &&
      (v.isLaunchFromShortcut === true ||
        v.isLaunchFromShortcut === 'true' ||
        v.isLaunchFromShortcut === 1 ||
        String(v.scene) === '10002' ||
        /shortcut|desktop|home_?screen_?widget/i.test(v.channel || '')),
  )
}
function shortcuts(tap, store, refresh, notice) {
  let supported = false,
    added = false,
    busy = false,
    ios = /iPhone|iPad|iPod/.test(navigator.userAgent)
  try {
    ios = ios || /ios/i.test(tap.getSystemInfoSync().platform)
  } catch (e) {}
  const modern = !!(tap.hasHomeScreenWidgetAndPinned && tap.createHomeScreenWidget)
  const probeAPI = modern ? tap.hasHomeScreenWidgetAndPinned : tap.checkShortcut
  const addAPI = modern ? tap.createHomeScreenWidget : tap.addShortcut
  function probe() {
    if (!probeAPI || !addAPI) return
    function fail(e) {
      if (code(e) === 1518002) {
        added = !ios
        supported = true
      } else supported = false
      refresh()
    }
    try {
      probeAPI.call(tap, {
        success(res) {
          supported = true
          added =
            !ios &&
            !!(modern
              ? res.hasWidget && (res.isPinned || res.isAdded)
              : res.status?.exist ||
                res.isExist ||
                res.added ||
                res.exists ||
                res.isAdded ||
                res.hasShortcut ||
                res.exist)
          refresh()
        },
        fail,
      })
    } catch (e) {
      fail(e)
    }
  }
  function shortcutVisible() {
    return supported && !store.state.wallet.shortcut
  }
  function claim() {
    added = true
    if (!store.state.wallet.shortcut)
      notice(store.claim() ? '开局礼已收好 · 重掷券 +2 · 祝福卡 +1' : '未能保存，请重试')
    refresh()
  }
  function request(done) {
    if (busy || !shortcutVisible()) return
    if (added) {
      claim()
      done('close')
      return
    }
    busy = true
    let settled = false
    const timer = setTimeout(() => finish(0), 12000)
    function finish(result) {
      if (settled) return
      settled = true
      busy = false
      clearTimeout(timer)
      if (result === 1518006) {
        supported = false
        refresh()
        notice('此设备暂不支持添加')
        done('close')
      } else if (result === 1518003) {
        notice('已取消或没有权限，可在系统设置中检查')
        done('stay')
      } else if (result === 1 || result === 1518002) {
        if (ios) done('guide')
        else {
          claim()
          done('close')
        }
      } else {
        notice('暂时无法添加，请稍后再试')
        done('stay')
      }
    }
    try {
      addAPI.call(tap, { success: () => finish(1), fail: (e) => finish(code(e)) })
    } catch (e) {
      finish(code(e))
    }
  }
  function launch(opts) {
    if (!desktop(opts)) return
    const gift = !store.state.wallet.shortcut && store.claim()
    if (store.daily()) notice(gift ? '桌面开局礼与今日回访礼已到账' : '桌面回访礼 · 命运重掷券 +1')
    refresh()
  }
  return {
    probe,
    request,
    shortcutVisible,
    launch,
    get ios() {
      return ios
    },
    get added() {
      return added
    },
  }
}
module.exports = { shortcuts, desktop }
