import { createGlobalState } from '@vueuse/core'
import { computed, ref } from 'vue'
import type { PricesResponse, UsageResponse } from '#shared/types/creative'
import type { BudgetStatus, ModelPrice } from '#shared/utils/pricing'

/**
 * Spend as the server records it: usage per generation, the monthly budget (UTC months)
 * and the prices in effect. Everything here is permanent and the same for every browser.
 */
export const useSpend = createGlobalState(() => {
  const usage = ref<UsageResponse | null>(null)
  const prices = ref<PricesResponse | null>(null)
  const error = ref('')

  const budget = computed<BudgetStatus | null>(() => usage.value?.budget ?? null)
  const recent = computed(() => usage.value?.recent ?? [])
  const last = computed(() => recent.value[0] ?? null)
  const monthUsd = computed(() => budget.value?.spentUsd ?? 0)

  async function refresh() {
    try {
      usage.value = await $fetch<UsageResponse>('/api/usage')
      error.value = ''
    }
    catch {
      error.value = 'Could not load usage from the server.'
    }
  }

  async function loadPrices() {
    try {
      prices.value = await $fetch<PricesResponse>('/api/prices')
    }
    catch {}
  }

  async function setBudget(budgetUsd: number | null) {
    await $fetch('/api/budget', { method: 'PUT', body: { budgetUsd } })
    await refresh()
  }

  async function setPrice(model: string, p: ModelPrice | null) {
    await $fetch('/api/prices', { method: 'PUT', body: { model, prices: p } })
    await loadPrices()
  }

  return { usage, prices, error, budget, recent, last, monthUsd, refresh, loadPrices, setBudget, setPrice }
})
