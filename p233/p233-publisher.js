import { canPublish, sdk, timed, expired, epoch } from './p233-sdk'
import { change, stock } from './p233-storage'
let activity = null,
  queue = Promise.resolve()
export const hasActivity = () => !!activity
const active = (id) => id === epoch && canPublish() && id === epoch
const filled = (v) => typeof v === 'string' && v.trim().length > 0
export async function openActivity() {
  if (!activity || !canPublish()) return
  try {
    await timed(sdk.openActivity(activity))
  } catch (e) {
    expired(e)
  }
}
async function load(id) {
  if (!active(id)) return
  try {
    const info = await timed(sdk.getParticipableInfo())
    if (
      active(id) &&
      filled(info?.jumpUrl) &&
      (filled(info.jumpType) || Number.isSafeInteger(info.jumpType)) &&
      typeof sdk.openActivity === 'function'
    ) {
      activity = info
      window.dispatchEvent(new Event('activity233'))
    }
  } catch (e) {
    expired(e)
  }
}
async function claim(id, r) {
  const { propsId, propsCode, quantity, status } = r || {}
  const code = typeof propsCode === 'string' && /^[1-9][0-9]*$/.test(propsCode) ? Number(propsCode) : propsCode
  if (
    !filled(propsId) ||
    !(propsCode === 'reroll_ticket' || (Number.isSafeInteger(code) && code > 0)) ||
    !Number.isSafeInteger(quantity) ||
    quantity < 1 ||
    !['PENDING', 'CLAIMING'].includes(status)
  )
    return
  const prior = (w) => w.publisher.find((x) => x.propsId === propsId)
  const receipt = prior(stock())
  if (receipt?.granted) return
  if (!receipt) {
    if (!Number.isSafeInteger(stock().counts[0] + quantity)) return
    const locked = await timed(
      status === 'PENDING' ? sdk.updatePropsStatus(propsId, 'CLAIMING') : sdk.checkPropsClaiming(propsId),
    )
    if (locked !== true || !active(id)) return
    if (
      !change((w) => {
        if (prior(w)) return false
        w.counts[0] += quantity
        w.publisher.push({ propsId, quantity, granted: false })
        return true
      })
    )
      return
    window.dispatchEvent(new CustomEvent('reward233', { detail: quantity }))
  }
  if (active(id) && (await timed(sdk.updatePropsStatus(propsId, 'GRANTED'))) === true && id === epoch) {
    change((w) => {
      const item = prior(w)
      if (!item) return false
      item.granted = true
      return true
    })
  }
}
async function rewards(id) {
  if (!active(id)) return
  try {
    const list = await timed(sdk.getPendingRewards())
    if (!Array.isArray(list)) return
    for (const r of list) {
      if (!active(id)) break
      try {
        await claim(id, r)
      } catch (e) {
        expired(e)
      }
    }
  } catch (e) {
    expired(e)
  }
}
export function initPublisher() {
  function refresh() {
    const id = epoch
    if (active(id)) queue = queue.then(() => rewards(id))
  }
  function reset() {
    activity = null
    window.dispatchEvent(new Event('activity233'))
    void load(epoch)
    refresh()
  }
  window.addEventListener('session233', reset)
  window.addEventListener('playrestriction', reset)
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) refresh()
  })
}
