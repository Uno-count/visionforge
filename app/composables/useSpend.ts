import { createGlobalState, useLocalStorage } from '@vueuse/core'
import { computed } from 'vue'
import type { GenerationUsage } from '#shared/utils/pricing'

/** One generation in the spend log: its usage, and the client it was for. */
export interface SpendEntry {
  business: string
  usage: GenerationUsage
}

const MAX_ENTRIES = 500
/** From this share of the budget, the state is `warning`. */
const WARN_AT = 0.8

export type BudgetState = 'none' | 'ok' | 'warning' | 'over'

/** `2026-12` for a date, in the viewer's local time. */
const monthOf = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`

/**
 * Cost of every generation, kept in this browser, and an optional monthly budget.
 * The budget only warns: it never blocks a generation.
 */
export const useSpend = createGlobalState(() => {
  const log = useLocalStorage<SpendEntry[]>('visionforge:spend:v1', [], { initOnMounted: true })
  const budgetUsd = useLocalStorage<number | null>('visionforge:budget:v1', null, {
    initOnMounted: true,
    serializer: { read: v => (v === '' || v === 'null' ? null : Number(v)), write: v => (v === null ? '' : String(v)) },
  })

  const last = computed(() => log.value.at(-1) ?? null)
  const month = computed(() => monthOf(new Date()))
  const thisMonth = computed(() => log.value.filter(e => monthOf(new Date(e.usage.at)) === month.value))
  const monthUsd = computed(() => thisMonth.value.reduce((n, e) => n + e.usage.totals.costUsd, 0))
  const monthIncomplete = computed(() => thisMonth.value.some(e => e.usage.incomplete))
  const averageUsd = computed(() => (thisMonth.value.length ? monthUsd.value / thisMonth.value.length : 0))

  const budgetState = computed<BudgetState>(() => {
    const b = budgetUsd.value
    if (b === null || !Number.isFinite(b)) return 'none'
    if (monthUsd.value >= b) return 'over'
    if (monthUsd.value >= b * WARN_AT) return 'warning'
    return 'ok'
  })
  const budgetPercent = computed(() => {
    const b = budgetUsd.value
    return b && b > 0 ? Math.min(100, (monthUsd.value / b) * 100) : null
  })

  function record(business: string, usage: GenerationUsage) {
    log.value = [...log.value, { business, usage }].slice(-MAX_ENTRIES)
  }
  function clear() {
    log.value = []
  }

  return { log, last, month, thisMonth, monthUsd, monthIncomplete, averageUsd, budgetUsd, budgetState, budgetPercent, record, clear }
})
