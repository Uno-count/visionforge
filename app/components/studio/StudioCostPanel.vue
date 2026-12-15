<script setup lang="ts">
import { ChevronDownIcon, CircleDollarSignIcon, TriangleAlertIcon } from '@lucide/vue'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'

const { isSample } = useStudio()
const spend = useSpend()

const n = (v: number) => v.toLocaleString('en-US')
const secs = (ms: number) => `${(ms / 1000).toFixed(1)} s`
const when = (iso: string) => new Date(iso).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })

const last = computed(() => (isSample.value ? null : spend.last.value?.usage ?? null))
const recent = computed(() => [...spend.log.value].reverse().slice(0, 8))

const budgetText = computed({
  get: () => (spend.budgetUsd.value === null ? '' : String(spend.budgetUsd.value)),
  set: (v: string) => {
    const x = Number.parseFloat(v)
    spend.budgetUsd.value = v.trim() === '' || !Number.isFinite(x) || x < 0 ? null : x
  },
})
const barColor = computed(() => ({ ok: 'bg-foreground', warning: 'bg-brand', over: 'bg-destructive', none: 'bg-foreground' })[spend.budgetState.value])
</script>

<template>
  <section class="mt-4 rounded-[18px] border bg-background/40 p-4" aria-label="Generation cost">
    <div class="flex flex-wrap items-start justify-between gap-4">
      <div class="min-w-0">
        <h3 class="flex items-center gap-1.5 text-[13px] font-semibold text-muted-foreground">
          <CircleDollarSignIcon class="size-4" /> This generation
        </h3>
        <template v-if="last">
          <p class="mt-1 font-display text-2xl font-bold">
            {{ formatUsd(last.totals.costUsd) }}<span v-if="last.incomplete" class="text-base text-muted-foreground"> +</span>
          </p>
          <p class="text-[13px] text-muted-foreground">
            {{ n(last.totals.inputTokens) }} in · {{ n(last.totals.outputTokens) }} out tokens · {{ secs(last.durationMs) }} · {{ last.photos }} photo{{ last.photos === 1 ? '' : 's' }}
          </p>
        </template>
        <p v-else class="mt-1 text-[13px] text-muted-foreground">The sample isn't billed. Your cost shows here after you generate.</p>
      </div>

      <div class="min-w-0 text-right">
        <h3 class="text-[13px] font-semibold text-muted-foreground">This month ({{ spend.month.value }})</h3>
        <p class="mt-1 font-display text-2xl font-bold">
          {{ formatUsd(spend.monthUsd.value) }}<span v-if="spend.monthIncomplete.value" class="text-base text-muted-foreground"> +</span>
        </p>
        <p class="text-[13px] text-muted-foreground">
          {{ spend.thisMonth.value.length }} generation{{ spend.thisMonth.value.length === 1 ? '' : 's' }}<template v-if="spend.thisMonth.value.length"> · avg {{ formatUsd(spend.averageUsd.value) }}</template>
        </p>
      </div>
    </div>

    <div v-if="spend.budgetPercent.value !== null" class="mt-3">
      <div class="h-1.5 overflow-hidden rounded-full bg-muted">
        <div class="h-full rounded-full transition-[width]" :class="barColor" :style="{ width: `${spend.budgetPercent.value}%` }" />
      </div>
      <p v-if="spend.budgetState.value !== 'ok'" class="mt-1.5 flex items-center gap-1.5 text-[13px]" :class="spend.budgetState.value === 'over' ? 'text-destructive' : 'text-brand'">
        <TriangleAlertIcon class="size-3.5" />
        {{ spend.budgetState.value === 'over' ? 'Over this month\'s budget.' : 'Over 80% of this month\'s budget.' }} Generating still works.
      </p>
    </div>

    <p v-if="last?.incomplete" class="mt-2 text-[13px] text-muted-foreground">
      + A model without a known price answered, so this is a lower bound. Add it to <code>shared/utils/pricing.ts</code>.
    </p>

    <details class="group mt-3 border-t pt-3">
      <summary class="flex cursor-pointer list-none items-center gap-1.5 text-[13px] font-medium text-muted-foreground hover:text-foreground">
        <ChevronDownIcon class="size-4 transition-transform group-open:rotate-180" /> Breakdown, budget and history
      </summary>

      <div v-if="last" class="mt-3 overflow-x-auto">
        <table class="w-full text-left text-[13px]">
          <thead class="text-muted-foreground">
            <tr><th class="py-1 pr-3 font-normal">Model</th><th class="py-1 pr-3 font-normal">Tokens</th><th class="py-1 pr-3 font-normal">Price per 1M</th><th class="py-1 text-right font-normal">Cost</th></tr>
          </thead>
          <tbody>
            <tr v-for="(m, i) in last.models" :key="i" class="border-t">
              <td class="py-1.5 pr-3">{{ m.model }}<span v-if="m.fallback" class="text-brand"> (fallback)</span></td>
              <td class="py-1.5 pr-3 whitespace-nowrap">{{ n(m.inputTokens) }} in / {{ n(m.outputTokens) }} out<template v-if="m.cacheReadTokens"> / {{ n(m.cacheReadTokens) }} cached</template></td>
              <td class="py-1.5 pr-3 whitespace-nowrap">{{ m.prices ? `$${m.prices.inputPerM} in / $${m.prices.outputPerM} out` : 'unknown' }}</td>
              <td class="py-1.5 text-right">{{ m.costUsd === null ? 'unknown' : formatUsd(m.costUsd) }}</td>
            </tr>
          </tbody>
        </table>
        <p class="mt-1 text-xs text-muted-foreground">Cost = input tokens × input price + output tokens × output price, from the token counts Claude's API reports. Images count as input tokens.</p>
      </div>

      <div class="mt-3 flex flex-wrap items-center gap-2">
        <label for="budget" class="text-[13px] text-muted-foreground">Monthly budget (USD)</label>
        <Input id="budget" v-model="budgetText" inputmode="decimal" placeholder="No budget" class="h-9 w-28 text-base" />
        <span class="text-xs text-muted-foreground">Warns at 80%, never blocks.</span>
      </div>

      <ul v-if="recent.length" class="mt-3 grid gap-1 text-[13px]">
        <li v-for="(e, i) in recent" :key="i" class="flex justify-between gap-3 border-t pt-1">
          <span class="min-w-0 truncate text-muted-foreground">{{ when(e.usage.at) }} · {{ e.business || 'Untitled' }}</span>
          <span class="shrink-0">{{ formatUsd(e.usage.totals.costUsd) }}</span>
        </li>
      </ul>
      <Button v-if="recent.length" variant="ghost" size="xs" class="mt-2 text-muted-foreground" @click="spend.clear()">Clear history</Button>
      <p class="mt-2 text-xs text-muted-foreground">History and budget are saved in this browser only. Prices live in <code>shared/utils/pricing.ts</code>.</p>
    </details>
  </section>
</template>
