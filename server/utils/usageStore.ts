import type { GenerationUsage, ModelPrice } from '#shared/utils/pricing'
import { budgetStatus, monthOf, USAGE_VERSION } from '#shared/utils/pricing'

/**
 * Permanent usage records and settings, in Nitro storage. In development and on a
 * Node server this is files under `.data/kv/`. To share records across servers
 * (or in serverless hosting), mount the `data` storage on a database or Redis
 * driver in nuxt.config.ts: no code here changes.
 */
const store = () => useStorage('data')

const usageKey = (u: GenerationUsage) => `usage:${monthOf(u.at)}:${u.at.replace(/[^0-9]/g, '')}-${u.id}`

export async function saveUsage(u: GenerationUsage) {
  await store().setItem(usageKey(u), u)
}

/** Every record of a month (UTC), oldest first. */
export async function usageForMonth(month: string): Promise<GenerationUsage[]> {
  const keys = (await store().getKeys(`usage:${month}`)).sort()
  const items = await Promise.all(keys.map(k => store().getItem<GenerationUsage>(k)))
  return items.filter((u): u is GenerationUsage => !!u && u.version === USAGE_VERSION)
}

/** The latest `limit` records across months, newest first. */
export async function recentUsage(limit: number): Promise<GenerationUsage[]> {
  const keys = (await store().getKeys('usage')).sort().reverse().slice(0, limit)
  const items = await Promise.all(keys.map(k => store().getItem<GenerationUsage>(k)))
  return items.filter((u): u is GenerationUsage => !!u && u.version === USAGE_VERSION)
}

export async function getBudget(): Promise<number | null> {
  const v = await store().getItem<number | null>('settings:budget')
  return typeof v === 'number' && Number.isFinite(v) ? v : null
}
export async function setBudget(v: number | null) {
  await store().setItem('settings:budget', v)
}

export async function getPriceOverrides(): Promise<Record<string, ModelPrice>> {
  return (await store().getItem<Record<string, ModelPrice>>('settings:prices')) ?? {}
}
export async function setPriceOverride(model: string, prices: ModelPrice | null) {
  const all = await getPriceOverrides()
  if (prices) all[model] = prices
  else delete all[model]
  await store().setItem('settings:prices', all)
}

/** The current month against the budget; `pendingUsd` adds a not-yet-run estimate. */
export async function currentBudget(pendingUsd = 0) {
  const month = monthOf(new Date())
  const records = await usageForMonth(month)
  const spent = records.reduce((n, u) => n + u.totals.costUsd, 0)
  return budgetStatus(await getBudget(), month, spent, records.length, pendingUsd)
}
