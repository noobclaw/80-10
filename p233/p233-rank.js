import { sdk, canRank, config, expired, timed, epoch, login } from './p233-sdk'
let board = config.leaderboardId
async function findBoard() {
  if (!canRank()) return
  if (!board) {
    const groups = await timed(sdk.listLeaderboards())
    for (const g of groups) {
      const b = g.boards?.find((v) => v.leaderboardId)
      if (b) {
        board = b.leaderboardId
        break
      }
    }
  }
  return board
}
export async function submit(score) {
  if (!Number.isSafeInteger(score) || score <= 0 || !canRank()) return
  const id = epoch
  try {
    const leaderboardId = await findBoard()
    if (id === epoch && leaderboardId && canRank()) await timed(sdk.submitScore({ leaderboardId, score }))
  } catch (e) {
    expired(e)
  }
}
export async function ranks(scope, current) {
  const id = epoch
  try {
    if (!(await login()) || !current() || id !== epoch) return
    const leaderboardId = await findBoard()
    if (!leaderboardId || id !== epoch || !current() || !canRank()) return
    if (!scope && sdk.openLeaderboard) {
      await sdk.openLeaderboard(leaderboardId)
      return { official: true }
    }
    return await timed(
      sdk.getLeaderboardData({ leaderboardId, scope: scope || 1, period: 1, pageSize: 20, includeSelf: true }),
    )
  } catch (e) {
    expired(e)
  }
}
