export function allowed(hostname, local = false) {
  if (typeof hostname !== 'string') return false
  const host = hostname.toLowerCase()
  return host === 'crazygames.com' ||
    (host.endsWith('.crazygames.com') && host.split('.').every(part => /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/.test(part))) ||
    (local && (host === 'localhost' || host === '127.0.0.1'))
}
export function guard() {
  if (allowed(location.hostname, ALLOW_LOCALHOST)) return true
  document.documentElement.replaceChildren()
  const body = document.createElement('body')
  body.style.cssText = 'margin:0;height:100vh;display:grid;place-items:center;background:#183937;color:#ffedc0;font:600 24px Georgia'
  body.textContent = 'Available only on CrazyGames'
  document.documentElement.append(body)
  return false
}
