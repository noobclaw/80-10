const leaderboardId = ''
const shareTitle = '浮世手账：重开人生'
function sdk(tap, notice) {
  function safeArea() {
    let top = 52,
      right = 100
    try {
      const r = tap.getMenuButtonBoundingClientRect()
      if (r && r.bottom > 0 && r.left > 0 && r.left < innerWidth) {
        top = Math.ceil(r.bottom) + 6
        right = Math.ceil(innerWidth - r.left) + 8
      }
    } catch (e) {}
    const css = document.documentElement.style
    css.setProperty('--tap-top', top + 'px')
    css.setProperty('--tap-right', right + 'px')
  }
  const ignore = () => {}
  function init(show, hide) {
    safeArea()
    window.addEventListener('resize', safeArea)
    try {
      tap.login({
        timeout: 6000,
        success() {
          try {
            tap.getUserInfo({ success: ignore, fail: ignore })
          } catch (e) {}
        },
        fail: ignore,
      })
    } catch (e) {}
    try {
      tap.onShow((o) => {
        safeArea()
        show(o)
      })
    } catch (e) {}
    try {
      tap.onHide(hide)
    } catch (e) {}
    try {
      tap.onShareAppMessage(() => ({ title: shareTitle }))
    } catch (e) {}
    try {
      show(tap.getLaunchOptionsSync())
    } catch (e) {}
    try {
      show(tap.getEnterOptionsSync())
    } catch (e) {}
  }
  function share(text = shareTitle) {
    const copied = () => notice('手账文案已复制')
    function clipboard() {
      try {
        navigator.clipboard.writeText(text).then(copied, () => notice('请截图分享手账'))
      } catch (e) {
        notice('请截图分享手账')
      }
    }
    function fallback(err) {
      if (/cancel|取消/i.test(err && err.errMsg)) return
      try {
        tap.setClipboardData({ data: text, success: copied, fail: clipboard })
      } catch (e) {
        clipboard()
      }
    }
    try {
      tap.showShareboard({ title: text, success: ignore, fail: fallback })
    } catch (e) {
      fallback(e)
    }
  }
  function board(score, callback = ignore) {
    if (!leaderboardId) return callback([])
    try {
      const manager = tap.getLeaderboardManager ? tap.getLeaderboardManager() : tap
      const fail = () => callback([])
      const success = (res) =>
        callback(
          (res.scores || res.leaderboardScores || []).map((r) => Number(r.score)).filter(Number.isFinite),
        )
      const handlers = { success, fail, callback: { onSuccess: success, onFailure: fail } }
      if (score) manager.submitScores({ scores: [{ leaderboardId, score }], ...handlers })
      else manager.loadLeaderboardScores({ leaderboardId, maxSize: 10, ...handlers })
    } catch (e) {
      callback([])
    }
  }
  return { init, share, board }
}
module.exports = { sdk }
