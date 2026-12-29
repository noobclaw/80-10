const memory = new Map()
const prefix = 'one-life.233.'
const walletKey = prefix + 'wallet.v1'
export const store = {
  getItem(key) {
    if (memory.has(key)) return memory.get(key)
    try {
      return localStorage.getItem(key)
    } catch {
      return null
    }
  },
  setItem(key, value) {
    try {
      localStorage.setItem(key, value)
      memory.delete(key)
      return true
    } catch {
      memory.set(key, value)
      return false
    }
  },
}
export const gameStorage = {
  getItem: (k) => store.getItem(prefix + k),
  setItem: (k, v) => store.setItem(prefix + k, v),
}
function read(k) {
  try {
    return JSON.parse(store.getItem(k)) || {}
  } catch {
    return {}
  }
}
const options = read(prefix + 'prefs')
export const prefs = typeof options === 'object' ? options : {}
export const savePrefs = () => store.setItem(prefix + 'prefs', JSON.stringify(prefs))
const empty = () => ({ counts: [1, 0, 0], videos: 0, receipts: [], publisher: [], day: '', today: 0 })
const valid = (n) => Number.isSafeInteger(n) && n >= 0
export function stock() {
  const w = read(walletKey)
  if (
    !Array.isArray(w.counts) ||
    w.counts.length !== 3 ||
    !w.counts.every(valid) ||
    !valid(w.videos) ||
    !valid(w.today)
  )
    return empty()
  w.receipts = Array.isArray(w.receipts) ? w.receipts.filter((x) => typeof x?.requestId === 'string') : []
  w.publisher = Array.isArray(w.publisher) ? w.publisher.filter((x) => typeof x?.propsId === 'string') : []
  return w
}
if (!store.getItem(walletKey)) store.setItem(walletKey, JSON.stringify(empty()))
export const day = () => new Date(Date.now() + 8 * 3600000).toISOString().slice(0, 10)
// External rewards require a durable receipt. Never acknowledge a volatile credit.
export function change(edit, durable = true) {
  const w = stock()
  if (!edit(w) || !w.counts.every(valid) || !valid(w.videos)) return false
  const raw = JSON.stringify(w)
  if (!durable) store.setItem(walletKey, raw)
  else {
    if (memory.has(walletKey)) return false
    try {
      localStorage.setItem(walletKey, raw)
    } catch {
      return false
    }
  }
  return true
}
