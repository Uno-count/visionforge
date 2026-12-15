<script setup lang="ts">
import { ChevronDownIcon, CircleDollarSignIcon, TriangleAlertIcon } from '@lucide/vue'
import { toast } from 'vue-sonner'
import type { GenerationStatus, ModelPrice } from '#shared/utils/pricing'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'

const spend = useSpend()

const n = (v: number) => v.toLocaleString('en-US')
const secs = (ms: number) => `${(ms / 1000).toFixed(1)} s`
const when = (iso: string) => new Date(iso).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })
const statusLabel: Record<GenerationStatus, string> = { ok: 'OK', refused: 'Refused', incomplete: 'Cut off', failed: 'Failed' }
const statusClass: Record<GenerationStatus, string> = { ok: 'text-muted-foreground', refused: 'text-brand', incomplete: 'text-brand', failed: 'text-destructive' }

const last = computed(() => spend.last.value)
const budget = computed(() => spend.budget.value)
const vsEstimate = computed(() => {
  const u = last.value
  const est = u?.estimate?.costUsd
  if (!u || !est || u.status !== 'ok') return null
  const pct = ((u.totals.costUsd - est) / est) * 100
  return { est, pct }
})

// Budget (server-side, shared)
const budgetDraft = ref('')
watch(budget, (b) => { budgetDraft.value = b?.budgetUsd == null ? '' : String(b.budgetUsd) }, { immediate: true })
async function saveBudget() {
  const v = budgetDraft.value.trim()
  const x = Number.parseFloat(v)
  if (v !== '' && (!Number.isFinite(x) || x < 0)) return toast.error('Enter a number of dollars, or leave it empty for no budget.')
  try {
    await spend.setBudget(v === '' ? null : x)
    toast.success(v === '' ? 'Budget removed' : `Monthly budget set to ${formatUsd(x)}`)
  }
  catch { toast.error('Could not save the budget.') }
}
const barColor = computed(() => ({ ok: 'bg-foreground', warning: 'bg-brand', over: 'bg-destructive', none: 'bg-foreground' })[budget.value?.state ?? 'none'])

// Prices: built-in table, overridable on the server
const configured = computed(() => spend.prices.value?.models.find(m => m.model === spend.prices.value?.configuredModel) ?? null)
const priceDraft = reactive({ inputPerM: '', outputPerM: '' })
watch(configured, (c) => {
  priceDraft.inputPerM = c ? String(c.prices.inputPerM) : ''
  priceDraft.outputPerM = c ? String(c.prices.outputPerM) : ''
}, { immediate: true })
async function savePrice(reset = false) {
  const model = spend.prices.value?.configuredModel
  if (!model) return
  let p: ModelPrice | null = null
  if (!reset) {
    const i = Number.parseFloat(priceDraft.inputPerM)
    const o = Number.parseFloat(priceDraft.outputPerM)
    if (!(i >= 0) || !(o >= 0)) return toast.error('Prices must be numbers of dollars per million tokens.')
    p = { inputPerM: i, outputPerM: o, cacheReadPerM: configured.value?.prices.cacheReadPerM ?? i * 0.05, cacheWritePerM: i * 1.25 }
  }
  try {
    await spend.setPrice(model, p)
    toast.success(reset ? 'Back to the built-in price' : 'Price saved on the server')
  }
  catch { toast.error('Could not save the price.') }
}
</script>

<template>
  <section class="mt-4 rounded-[18px] border bg-background/40 p-4" aria-label="Generation cost">
    <div class="flex flex-wrap items-start justify-between gap-4">
      <div class="min-w-0">
        <h3 class="flex items-center gap-1.5 text-[13px] font-semibold text-muted-foreground">
          <CircleDollarSignIcon class="size-4" /> Last generation
        </h3>
        <template v-if="last">
          <p class="mt-1 font-display text-2xl font-bold">
            {{ formatUsd(last.totals.costUsd) }}<span v-if="last.incomplete" class="text-base text-muted-foreground"> +</span>
            <span v-if="last.status !== 'ok'" class="ml-1 align-middle text-sm font-medium" :class="statusClass[last.status]">{{ statusLabel[last.status] }}</span>
          </p>
          <p class="text-[13px] text-muted-foreground">
            {{ n(last.totals.inputTokens) }} in · {{ n(last.totals.outputTokens) }} out tokens · {{ secs(last.stages.totalMs) }}
            <template v-if="vsEstimate"> · estimated {{ formatUsd(vsEstimate.est) }} ({{ vsEstimate.pct >= 0 ? '+' : '' }}{{ vsEstimate.pct.toFixed(0) }}%)</template>
          </p>
        </template>
        <p v-else class="mt-1 text-[13px] text-muted-foreground">Nothing generated yet. The sample isn't billed.</p>
      </div>

      <div class="min-w-0 text-right">
        <h3 class="text-[13px] font-semibold text-muted-foreground">This month<template v-if="budget"> ({{ budget.month }}, UTC)</template></h3>
        <p class="mt-1 font-display text-2xl font-bold">
          {{ formatUsd(spend.monthUsd.value) }}<span v-if="spend.usage.value?.month.lowerBound" class="text-base text-muted-foreground"> +</span>
        </p>
        <p class="text-[13px] text-muted-foreground">
          {{ budget?.generations ?? 0 }} run{{ budget?.generations === 1 ? '' : 's' }}<template v-if="spend.usage.value?.month.averageUsd"> · avg {{ formatUsd(spend.usage.value.month.averageUsd) }}</template>
        </p>
      </div>
    </div>

    <div v-if="budget?.percentUsed != null" class="mt-3">
      <div class="h-1.5 overflow-hidden rounded-full bg-muted">
        <div class="h-full rounded-full transition-[width]" :class="barColor" :style="{ width: `${Math.min(100, budget.percentUsed)}%` }" />
      </div>
      <p class="mt-1.5 flex items-center gap-1.5 text-[13px]" :class="budget.state === 'over' ? 'text-destructive' : budget.state === 'warning' ? 'text-brand' : 'text-muted-foreground'">
        <TriangleAlertIcon v-if="budget.state !== 'ok'" class="size-3.5" />
        {{ formatUsd(budget.spentUsd) }} of {{ formatUsd(budget.budgetUsd ?? 0) }} budget
        <template v-if="budget.state === 'over'">: over budget. Generating still works.</template>
        <template v-else-if="budget.state === 'warning'">: over {{ WARNING_PERCENT }}%.</template>
      </p>
    </div>

    <p v-if="spend.error.value" class="mt-2 text-[13px] text-destructive">{{ spend.error.value }}</p>

    <details class="group mt-3 border-t pt-3">
      <summary class="flex cursor-pointer list-none items-center gap-1.5 text-[13px] font-medium text-muted-foreground hover:text-foreground">
        <ChevronDownIcon class="size-4 transition-transform group-open:rotate-180" /> Breakdown, history, budget and prices
      </summary>

      <!-- Last generation in detail -->
      <div v-if="last" class="mt-3 grid gap-2 overflow-x-auto">
        <table class="w-full text-left text-[13px]">
          <thead class="text-muted-foreground">
            <tr><th class="py-1 pr-3 font-normal">Model</th><th class="py-1 pr-3 font-normal">Tokens</th><th class="py-1 pr-3 font-normal">Price per 1M</th><th class="py-1 text-right font-normal">Cost</th></tr>
          </thead>
          <tbody>
            <tr v-for="(m, i) in last.models" :key="i" class="border-t">
              <td class="py-1.5 pr-3">{{ m.model }}<span v-if="m.fallback" class="text-brand"> (fallback)</span></td>
              <td class="whitespace-nowrap py-1.5 pr-3">{{ n(m.inputTokens) }} in / {{ n(m.outputTokens) }} out<template v-if="m.cacheReadTokens"> / {{ n(m.cacheReadTokens) }} cached</template></td>
              <td class="whitespace-nowrap py-1.5 pr-3">
                <template v-if="m.prices">${{ m.prices.inputPerM }} / ${{ m.prices.outputPerM }} <span class="text-muted-foreground">({{ m.priceSource === 'settings' ? 'override' : 'table' }})</span></template>
                <template v-else>unknown</template>
              </td>
              <td class="py-1.5 text-right">{{ m.costUsd === null ? 'unknown' : formatUsd(m.costUsd) }}</td>
            </tr>
            <tr v-if="!last.models.length" class="border-t"><td colspan="4" class="py-1.5 text-muted-foreground">No reply from Claude, so nothing was billed. {{ last.error }}</td></tr>
          </tbody>
        </table>
        <p class="text-xs text-muted-foreground">
          Prepare {{ secs(last.stages.prepareMs) }} · Claude {{ secs(last.stages.requestMs) }} · total {{ secs(last.stages.totalMs) }}
          · {{ last.photos }} photo{{ last.photos === 1 ? '' : 's' }}, {{ last.formats }} format{{ last.formats === 1 ? '' : 's' }}
          <template v-if="last.stopReason"> · stop: {{ last.stopReason }}</template>
          <template v-if="last.messageId"> · <span class="font-mono">{{ last.messageId }}</span></template>
        </p>
        <p v-if="last.incomplete" class="text-xs text-muted-foreground">+ A model without a known price answered, so the total is a lower bound. Add its price below or in <code>shared/utils/pricing.ts</code>.</p>
      </div>

      <!-- Month summary -->
      <p v-if="spend.usage.value" class="mt-3 text-[13px] text-muted-foreground">
        This month: {{ spend.usage.value.month.failed }} failed (not billed) · {{ spend.usage.value.month.refused }} refused · {{ spend.usage.value.month.incomplete }} cut off
        <template v-if="spend.usage.value.month.estimateRatio !== null"> · actual cost has been {{ spend.usage.value.month.estimateRatio.toFixed(2) }}× the estimate</template>
      </p>

      <!-- History -->
      <ul v-if="spend.recent.value.length" class="mt-3 grid gap-1 text-[13px]">
        <li v-for="u in spend.recent.value.slice(0, 10)" :key="u.id" class="flex justify-between gap-3 border-t pt-1">
          <span class="min-w-0 truncate text-muted-foreground">
            {{ when(u.at) }} · {{ u.business || 'Untitled' }}
            <span v-if="u.status !== 'ok'" :class="statusClass[u.status]"> · {{ statusLabel[u.status] }}</span>
          </span>
          <span class="shrink-0">{{ formatUsd(u.totals.costUsd) }}<span v-if="u.estimate?.costUsd" class="ml-1 text-muted-foreground">/ est. {{ formatUsd(u.estimate.costUsd) }}</span></span>
        </li>
      </ul>

      <!-- Budget -->
      <form class="mt-4 flex flex-wrap items-center gap-2" @submit.prevent="saveBudget">
        <label for="budget" class="text-[13px] text-muted-foreground">Monthly budget (USD)</label>
        <Input id="budget" v-model="budgetDraft" inputmode="decimal" placeholder="No budget" class="h-9 w-28 text-base" />
        <Button type="submit" variant="outline" size="sm" class="rounded-full">Save</Button>
        <span class="text-xs text-muted-foreground">Warns at {{ WARNING_PERCENT }}%, never blocks. Saved on the server.</span>
      </form>

      <!-- Prices -->
      <div v-if="spend.prices.value" class="mt-4 grid gap-2 text-[13px]">
        <p class="text-muted-foreground">
          Model: <span class="text-foreground">{{ spend.prices.value.modelInfo?.displayName ?? spend.prices.value.configuredModel }}</span>
          <template v-if="spend.prices.value.modelInfo">
            · <span :class="spend.prices.value.modelInfo.lifecycle === 'active' ? '' : 'text-brand'">{{ spend.prices.value.modelInfo.lifecycle }}</span>
            <template v-if="spend.prices.value.modelInfo.retiresAt"> · retires {{ new Date(spend.prices.value.modelInfo.retiresAt).toLocaleDateString() }}</template>
          </template>
          <template v-if="configured"> · price from {{ configured.source === 'settings' ? 'your override' : 'the built-in table' }}</template>
        </p>
        <form class="flex flex-wrap items-center gap-2" @submit.prevent="savePrice()">
          <label for="p-in" class="text-muted-foreground">$ per 1M input</label>
          <Input id="p-in" v-model="priceDraft.inputPerM" inputmode="decimal" class="h-9 w-20 text-base" />
          <label for="p-out" class="text-muted-foreground">output</label>
          <Input id="p-out" v-model="priceDraft.outputPerM" inputmode="decimal" class="h-9 w-20 text-base" />
          <Button type="submit" variant="outline" size="sm" class="rounded-full">Override</Button>
          <Button v-if="configured?.source === 'settings'" type="button" variant="ghost" size="sm" class="rounded-full" @click="savePrice(true)">Use built-in</Button>
        </form>
        <p class="text-xs text-muted-foreground">Anthropic's API doesn't publish prices, so they come from a built-in table that you can override here when prices change. Each record keeps the prices it was costed with.</p>
      </div>
    </details>
  </section>
</template>
