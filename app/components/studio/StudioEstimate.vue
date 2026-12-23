<script setup lang="ts">
import { CalculatorIcon, TriangleAlertIcon } from '@lucide/vue'
import { Spinner } from '@/components/ui/spinner'
import { POLISH_ESTIMATE_USD } from '#shared/utils/pricing'

const { estimate, estimating, estimateError } = useStudio()
const n = (v: number) => v.toLocaleString('en-US')
</script>

<template>
  <div class="w-full rounded-2xl border bg-card px-4 py-3 text-[13px]" aria-live="polite">
    <div class="flex flex-wrap items-center gap-x-3 gap-y-1">
      <span class="flex items-center gap-1.5 font-medium text-muted-foreground">
        <Spinner v-if="estimating" class="size-3.5" /><CalculatorIcon v-else class="size-3.5" />
        Estimated cost
      </span>
      <template v-if="estimate">
        <span class="font-display text-base font-bold">
          ≈ {{ estimate.estimate.costUsd === null ? 'unknown' : formatUsd(estimate.estimate.costUsd + POLISH_ESTIMATE_USD) }}
        </span>
        <span class="text-muted-foreground">
          {{ n(estimate.estimate.inputTokens) }} input tokens counted + ~{{ n(estimate.estimate.outputTokens) }} output assumed<template v-if="estimate.estimate.webSearch"> + ~{{ estimate.estimate.webSearch.searches }} web searches</template> + ~{{ formatUsd(POLISH_ESTIMATE_USD) }} layout polish
          <template v-if="estimate.estimate.calibrationSamples >= 3"> (×{{ estimate.estimate.calibration.toFixed(2) }} from your last {{ estimate.estimate.calibrationSamples }} runs)</template>
        </span>
      </template>
      <span v-else-if="estimateError" class="text-destructive">{{ estimateError }}</span>
      <span v-else class="text-muted-foreground">Fill in the business to see an estimate. Counting tokens is free.</span>
    </div>
    <p v-if="estimate && (estimate.budget.state === 'warning' || estimate.budget.state === 'over')" class="mt-1.5 flex items-center gap-1.5" :class="estimate.budget.state === 'over' ? 'text-destructive' : 'text-brand'">
      <TriangleAlertIcon class="size-3.5 shrink-0" />
      With this run, the month comes to {{ formatUsd(estimate.budget.committedUsd) }} of your {{ formatUsd(estimate.budget.budgetUsd ?? 0) }} budget{{ estimate.budget.state === 'over' ? ', which is over budget' : '' }}. You can still generate.
    </p>
  </div>
</template>
