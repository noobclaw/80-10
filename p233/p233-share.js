import { sdk, restricted, epoch, ensureReady, timed, platform } from './p233-sdk'
export async function share(text, show, toast) {
  const id = epoch
  if ((await ensureReady()) && id === epoch) {
    try {
      const result = await timed(sdk.openSharePopup({ copyToClipboard: true }), 30000)
      if (restricted || epoch !== id) return
      if (result === undefined && platform === 'inside') return show(text)
      if (result?.copied === true) {
        toast('平台分享文案已复制')
        return show(text)
      }
      if (result?.shareText) text += '\n' + result.shareText
    } catch {}
  }
  if (id === epoch && !restricted) show(text)
}
