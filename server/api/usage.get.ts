import type { UsageResponse } from '#shared/types/creative'
import { monthOf } from '#shared/utils/pricing'

function median(xs: number[]): number | null {
  if (!xs.length) return null
  const s = [...xs].sort((a, b) => a - b)
  const m = Math.floor(s.length / 2)
  return s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2
}

/** This month's spend against the budget, and the latest generations. */
export default defineEventHandler(async (): Promise<UsageResponse> => {
  const month = await usageForMonth(monthOf(new Date()))
  const billed = month.filter(u => u.status !== 'failed')
  const withEstimate = month.filter(u => u.status === 'ok' && u.estimate?.costUsd)
  return {
    budget: await currentBudget(),
    recent: await recentUsage(25),
    month: {
      failed: month.filter(u => u.status === 'failed').length,
      refused: month.filter(u => u.status === 'refused').length,
      incomplete: month.filter(u => u.status === 'incomplete').length,
      averageUsd: billed.length ? billed.reduce((n, u) => n + u.totals.costUsd, 0) / billed.length : 0,
      estimateRatio: median(withEstimate.map(u => u.totals.costUsd / u.estimate!.costUsd!)),
      lowerBound: month.some(u => u.incomplete),
    },
  }
})
