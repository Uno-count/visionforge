<script setup lang="ts">
import { GlobeIcon } from '@lucide/vue'

const { webSearch, estimate } = useStudio()

const webCost = computed(() => {
  const w = estimate.value?.estimate.webSearch
  return w ? `about ${formatUsd(w.costUsd)} more` : 'about $0.10 more per run'
})
</script>

<template>
  <label class="flex cursor-pointer items-start gap-3 rounded-2xl border p-4">
    <input v-model="webSearch" type="checkbox" class="mt-1 size-4 accent-[var(--color-brand)]">
    <span>
      <span class="flex flex-wrap items-center gap-1.5 text-sm font-medium"><GlobeIcon class="size-4 text-brand" /> Research trends on the web <span class="text-xs font-normal text-muted-foreground">{{ webCost }}</span></span>
      <span class="block text-[13px] text-muted-foreground">Before writing, Claude searches what's trending right now for this audience and market (formats, seasonal moments, phrases) and picks hashtags that are actively used.</span>
    </span>
  </label>
</template>
