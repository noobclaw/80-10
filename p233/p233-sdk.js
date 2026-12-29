export const config = window.game233
export let sdk,
  platform,
  restricted = false,
  loggedIn = false,
  epoch = 0
export const profile = { name: '', avatar: '', friends: false }
const messages = {
  REAL_NAME_REQUIRED: '请在 233 乐园完成实名认证后继续。',
  PLAY_TIME_LIMIT: '当前不可游玩，请在允许的时段再来。',
  PLAY_TIME_CHECK_PENDING: '正在确认剩余游戏时间，请稍候。',
  PLAY_TIME_CHECK_FAILED: '暂时无法确认游戏时间，请检查网络，等待平台恢复。',
}
let client,
  initializing,
  loginTask,
  auto = false,
  phase = 'unbound',
  lastStatus = 0
const emit = (name) => window.dispatchEvent(new Event(name))
export function authHint() {
  if (loggedIn) return '头像与昵称已同步，人生进度保存在本机。'
  if (phase === 'unbound') return '账号服务尚未绑定，可直接游玩。'
  if (phase === 'loading' || loginTask) return '正在连接 233 乐园…'
  return '未同步账号，可稍后重试。人生进度保存在本机。'
}
export function timed(p, ms = 6000) {
  let id
  return Promise.race([
    p,
    new Promise((_, reject) => {
      id = setTimeout(() => reject(Error('timeout')), ms)
    }),
  ]).finally(() => clearTimeout(id))
}
export function expired(e) {
  if (e?.code !== 'SESSION_EXPIRED' || !loggedIn) return
  epoch++
  loggedIn = false
  Object.assign(profile, { name: '', avatar: '', friends: false })
  emit('session233')
}
function status(v) {
  lastStatus++
  expired({ code: v?.reason })
  const message = messages[v?.reason]
  if (!message && v?.allowed !== true) return
  const changed = restricted !== !!message
  restricted = !!message
  const panel = document.getElementById('playLimit')
  panel.querySelector('p').textContent = message || ''
  panel.hidden = !restricted
  if (!changed) return
  epoch++
  if (restricted) {
    try {
      Promise.resolve(client?.closeComponentPopup?.()).catch(() => {})
    } catch {}
    panel.focus()
  }
  emit('playrestriction')
  if (!restricted && sdk && !loggedIn) void syncSession()
}
function check() {
  if (restricted || !sdk) return false
  try {
    const version = lastStatus,
      v = sdk.getPlayStatus()
    if (version !== lastStatus) return false
    status(v)
    return !restricted && v?.allowed === true
  } catch {
    return false
  }
}
export const canRank = () => loggedIn && check() && loggedIn
export const canPublish = () => platform === 'inside' && canRank()
export const canOpenCreatorInfo = () => !restricted && typeof sdk?.openCreatorInfo === 'function'
function identify(info) {
  const name = String(info?.userName || '').trim()
  const url = String(info?.userIcon || '')
    .trim()
    .replace(/^http:/i, 'https:')
  if (name) profile.name = Array.from(name).slice(0, 14).join('')
  if (/^https:\/\//i.test(url)) profile.avatar = url
  if (Array.isArray(info?.permissionKeyList)) profile.friends = info.permissionKeyList.includes('friend')
  emit('identity233')
}
async function session(info) {
  loggedIn = true
  identify(info)
  emit('session233')
  const id = epoch
  if (canRank() && sdk.fetchUserInfo) {
    try {
      const extra = await timed(sdk.fetchUserInfo(['user_info', 'friend', 'realname']), 15000)
      if (id !== epoch) return false
      expired(extra)
      if (extra?.status === 'success' && canRank()) identify(extra.userInfo)
    } catch (e) {
      if (id === epoch) expired(e)
    }
  }
  return id === epoch && canRank()
}
async function authenticate() {
  const id = epoch
  if (!(await ensureReady()) || restricted || id !== epoch) return false
  if (loggedIn) return canRank()
  try {
    const result = await timed(sdk.login(), 30000)
    if (id !== epoch || restricted) return false
    check()
    if (id !== epoch || result?.status !== 'success') return false
    return await session(result.userInfo)
  } catch (e) {
    expired(e)
    return false
  }
}
export function login() {
  if (restricted) return Promise.resolve(false)
  if (!loginTask)
    loginTask = authenticate().finally(() => {
      loginTask = null
      emit('identity233')
    })
  return loginTask
}
async function syncSession() {
  if (!sdk || restricted || loggedIn) return
  let user
  try {
    user = sdk.getUserInfo?.()
  } catch {}
  if (user?.uid && check()) await session(user)
  else if (auto && check()) await login()
}
async function initialize() {
  const { gameId, appKey, cpId, gamePackageName } = config
  if (!Number.isSafeInteger(+gameId) || +gameId < 1 || !appKey || !cpId || !gamePackageName) return
  phase = 'loading'
  try {
    if (!window['233DS'] && document.readyState !== 'complete') {
      await timed(
        new Promise((done) => {
          const script = document.getElementById('ds233')
          script.addEventListener('load', done, { once: true })
          script.addEventListener('error', done, { once: true })
          window.addEventListener('load', done, { once: true })
        }),
        16000,
      )
    }
    client = window['233DS']
    client.onPlayStatusChange(status)
    // A host may immediately deliver a stop status from the subscription itself.
    while (restricted)
      await new Promise((resolve) => window.addEventListener('playrestriction', resolve, { once: true }))
    const info = await timed(client.init({ gameId: +gameId, appKey, cpId, gamePackageName }), 18000)
    sdk = client
    platform = info?.platform
    auto = platform === 'inside' && info?.canAutoLogin === true
    phase = 'ready'
    check()
  } catch {
    phase = 'failed'
  }
  emit('identity233')
}
export function init233() {
  initializing = initialize()
  initializing.then(syncSession)
}
export async function ensureReady() {
  await initializing
  return !!sdk && !restricted
}
