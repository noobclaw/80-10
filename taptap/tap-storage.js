const key = 'floating-life.v1'
const rewards = [
  [1, 0, 0, '重掷券 × 1'],
  [0, 1, 0, '祝福卡 × 1'],
  [2, 0, 0, '重掷券 × 2'],
  [0, 0, 1, '探索卡 × 1'],
  [2, 1, 0, '重掷券 × 2 · 祝福卡 × 1'],
  [0, 0, 2, '探索卡 × 2'],
  [2, 0, 0, '烫金手账人生档案 · 重掷券 × 2'],
]
const placements = [
  ['逆天改命', '命运重掷券 × 2', 2, 0, 0],
  ['黄金起点祝福', '祝福卡 × 1', 0, 1, 0],
  ['星空探索卡', '探索卡 × 1', 0, 0, 1],
  ['手账双倍星印', '重掷券 × 1 · 祝福卡 × 1', 1, 1, 0],
]
function day() {
  const d = new Date()
  return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate()
}
function fresh() {
  return {
    revision: 0,
    mode: 0,
    live: null,
    archive: [],
    best: 0,
    livesDone: 0,
    prefs: { language: 'zh-CN', mute: false, quiet: false },
    wallet: {
      reroll: 0,
      blessing: 0,
      explore: 0,
      gold: false,
      checkDay: 0,
      streak: 0,
      shortcut: false,
      returned: 0,
      promptDay: 0,
      manualDay: 0,
      ads: 0,
      adDay: 0,
      total: 0,
      receipts: [],
    },
  }
}
function storage(tap) {
  let state = fresh()
  for (const read of [() => localStorage.getItem(key), () => tap.getStorageSync(key)]) {
    try {
      const raw = read()
      const v = typeof raw === 'string' ? JSON.parse(raw) : raw
      if (v && v.wallet && v.prefs && Array.isArray(v.archive) && v.revision > state.revision) state = v
    } catch (e) {}
  }
  function persist(next) {
    const text = JSON.stringify(next)
    let ok = false
    try {
      localStorage.setItem(key, text)
      ok = localStorage.getItem(key) === text
    } catch (e) {}
    try {
      if (tap.setStorageSync(key, text) !== false) ok = true
    } catch (e) {}
    return ok
  }
  if (state.revision) persist(state)
  // 每次提交同一份快照，至少一份写入成功才替换内存里的钱包。
  function update(edit) {
    const next = JSON.parse(JSON.stringify(state))
    if (edit(next, next.wallet) === false) return false
    next.revision++
    if (!persist(next)) return false
    state = next
    return true
  }
  function checkin() {
    return update((s, w) => {
      if (w.checkDay === day()) return false
      const [r, b, e] = rewards[w.streak % 7]
      w.streak = (w.streak % 7) + 1
      w.checkDay = day()
      w.reroll += r
      w.blessing += b
      w.explore += e
      if (w.streak === 7) w.gold = true
    })
  }
  function count() {
    return state.wallet.adDay === day() ? state.wallet.ads : 0
  }
  function grant(slot, receipt, id) {
    return update((s, w) => {
      if (!receipt || w.receipts.includes(receipt) || count() >= 30 || !placements[slot]) return false
      if (id) {
        const record = s.archive.find((r) => r.id === id)
        if (slot !== 3 || !record || record.double) return false
        record.double = true
        w.reroll++
      } else {
        const [, , r, b, e] = placements[slot]
        w.reroll += r
        w.blessing += b
        w.explore += e
      }
      w.receipts.push(receipt)
      w.ads = count() + 1
      w.adDay = day()
      if (++w.total >= 3) w.gold = true
    })
  }
  function claim() {
    return update((s, w) => {
      if (w.shortcut) return false
      w.shortcut = true
      w.reroll += 2
      w.blessing++
    })
  }
  function daily() {
    return update((s, w) => {
      if (w.returned === day()) return false
      w.returned = day()
      w.reroll++
    })
  }
  return {
    get state() {
      return state
    },
    update,
    checkin,
    grant,
    count,
    claim,
    daily,
  }
}
module.exports = { storage, key, day, rewards, placements }
