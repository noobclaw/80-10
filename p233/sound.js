module.exports = function sound(prefs, blocked) {
  const tracks = Array.from(document.querySelectorAll('audio'))
  const bgm = tracks[0],
    fx = tracks.slice(1)
  let unlocked = false,
    away = false,
    playing = null
  bgm.volume = 0.61
  function play(a, prime = false) {
    try {
      const p = a.play()
      if (p)
        p.then(() => {
          if (prime && a !== playing) {
            a.pause()
            a.muted = false
            a.currentTime = 0
          }
        }).catch(() => {
          if (prime) a.muted = false
        })
    } catch (e) {
      a.muted = false
    }
  }
  function sync() {
    const off = blocked() || away || document.hidden || !unlocked
    if (off || prefs.mute) bgm.pause()
    else if (bgm.paused) play(bgm)
    if (off || prefs.quiet) {
      playing = null
      fx.forEach((a) => a.pause())
    }
  }
  function unlock() {
    if (blocked() || document.hidden || away) return
    if (!unlocked) {
      unlocked = true
      fx.forEach((a) => {
        a.volume = 0.58
        a.muted = true
        play(a, true)
      })
    }
    sync()
  }
  for (const event of ['pointerdown', 'touchstart', 'touchend', 'click', 'keydown']) {
    document.addEventListener(event, unlock, { capture: true, passive: true })
  }
  document.addEventListener('visibilitychange', sync)
  window.addEventListener('pagehide', () => {
    away = true
    sync()
  })
  window.addEventListener('pageshow', () => {
    away = false
    sync()
  })
  return {
    sync,
    cue(name) {
      if (blocked() || !unlocked || document.hidden || away || prefs.quiet) return
      const a = document.getElementById('sound-' + name)
      if (playing && playing !== a) playing.pause()
      playing = a
      a.muted = false
      a.currentTime = 0
      play(a)
    },
  }
}
