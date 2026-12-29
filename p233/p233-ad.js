import { restricted, epoch } from './p233-sdk'
import { stock, day, change } from './p233-storage'
export const placements = [
  ['reroll_2', 2, '逆天改命', '+2 命运重掷券'],
  ['blessing_1', 1, '领黄金起点祝福', '+1 祝福卡，初始健康、幸福、学识各 +8'],
  ['explore_1', 1, '领星空探索卡', '+1 探索卡，8 岁解锁专属抉择'],
]
export const cap = 30
export function count() {
  const w = stock()
  return w.day === day() ? w.today : 0
}
let supported = false,
  active,
  probeId = 0
const notify = () => window.dispatchEvent(new Event('ads233'))
export const available = () => supported && !restricted
export const watching = () => !!active
function probe() {
  if (active) return
  const id = ++probeId,
    api = window.MetaH5Ad
  supported = false
  notify()
  if (!api?.isAdSupport || !api.showAd || restricted) return
  let settled = false
  const timer = setTimeout(() => finish(null), 5000)
  function finish(r) {
    if (settled || id !== probeId) return
    settled = true
    clearTimeout(timer)
    supported = !restricted && r?.code === 0 && r?.data === 1 && api === window.MetaH5Ad
    notify()
  }
  try {
    api.isAdSupport(1, finish)
  } catch {
    finish(null)
  }
}
export function initAds() {
  // Refresh the allowance at midnight in China, including after a background suspension.
  function midnight() {
    const date = new Date(Date.now() + 8 * 3600000)
    date.setUTCHours(24, 0, 0, 0)
    setTimeout(
      () => {
        notify()
        midnight()
      },
      Math.max(1, date.getTime() - 8 * 3600000 - Date.now()),
    )
  }
  midnight()
  window.addEventListener('playrestriction', () => {
    if (restricted) active?.(null)
    probe()
  })
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) probe()
  })
  if (window.MetaH5Ad) probe()
  else document.getElementById('ad233').addEventListener('load', probe, { once: true })
}
export function watch(i, toast) {
  if (active || !available() || !placements[i]) return
  if (count() >= cap) return toast('今日视频奖励已达上限')
  const id = epoch,
    requestId = crypto.randomUUID(),
    [rewardCode, qty, , benefit] = placements[i]
  const timer = setTimeout(() => finish(null), 90000)
  function finish(r) {
    if (active !== finish) return
    const valid = r?.code === 0 && r.adType === 1,
      status = r?.data?.status
    if (valid && (status === 0 || status === 3)) return
    clearTimeout(timer)
    active = null
    if (id === epoch && !restricted) {
      if (valid && status === 4) {
        const key = String(r.requestId || r.data.requestId || requestId)
        const ok = change((w) => {
          if (w.receipts.some((x) => x.requestId === key)) return false
          if (w.day !== day()) {
            w.day = day()
            w.today = 0
          }
          if (w.today >= cap) return false
          w.receipts.push({ requestId: key, rewardCode })
          w.counts[i] += qty
          w.videos++
          w.today++
          return true
        })
        toast(
          ok
            ? (stock().videos === 3 ? '已解锁烫金手账人生档案 · ' : '已到账 · ') + benefit
            : '回执重复或本机保存失败，未新增奖励',
        )
      } else toast('视频未完成，未发放奖励')
    }
    notify()
  }
  active = finish
  notify()
  try {
    window.MetaH5Ad.showAd(1, finish)
  } catch {
    finish(null)
  }
}
