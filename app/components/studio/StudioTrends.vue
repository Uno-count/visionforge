<script setup lang="ts">
import { GlobeIcon, TrendingUpIcon } from '@lucide/vue'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Spinner } from '@/components/ui/spinner'

const { useTrendPosts, trendData, trendsLoading, trendsError, webSearch, suggestedSeeds, fetchTrends, estimate } = useStudio()

const seedText = ref('')
const seeds = computed(() => [...new Set(seedText.value.split(/[\s,]+/).map(normalizeTag).filter(Boolean))].slice(0, 5))

watch(useTrendPosts, (on) => {
  if (on && !seedText.value) seedText.value = suggestedSeeds().map(t => `#${t}`).join(' ')
  if (on && !trendData.value?.posts.length && seeds.value.length) fetchTrends(seeds.value)
})

const webCost = computed(() => {
  const w = estimate.value?.estimate.webSearch
  return w ? `about ${formatUsd(w.costUsd)} more` : 'about $0.10 more per run'
})
const checked = computed(() => trendData.value?.checkedAt ? new Date(trendData.value.checkedAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : '')
</script>

<template>
  <div class="grid gap-3 rounded-2xl border p-4">
    <label class="flex cursor-pointer items-start gap-3">
      <input v-model="useTrendPosts" type="checkbox" class="mt-1 size-4 accent-[var(--color-brand)]">
      <span>
        <span class="flex items-center gap-1.5 text-sm font-medium"><TrendingUpIcon class="size-4 text-brand" /> Learn from top posts <span class="text-xs font-normal text-muted-foreground">free</span></span>
        <span class="block text-[13px] text-muted-foreground">Reads the top TikTok and Instagram posts for a few hashtags, then uses their hooks and tags as inspiration.</span>
      </span>
    </label>

    <div v-if="useTrendPosts" class="grid gap-2.5 pl-7">
      <div class="flex gap-2">
        <Input v-model="seedText" class="h-10 text-sm" placeholder="#coffee #nochebuena" aria-label="Hashtags to study" />
        <Button type="button" variant="outline" class="h-10 rounded-full" :disabled="trendsLoading || !seeds.length" @click="fetchTrends(seeds)">
          <Spinner v-if="trendsLoading" /> {{ trendData?.posts.length ? 'Refresh' : 'Find' }}
        </Button>
      </div>
      <p v-if="trendsLoading" class="text-[12px] text-muted-foreground">Reading top posts. The first lookup can take a minute.</p>
      <p v-else-if="trendsError" class="text-[12px] text-muted-foreground">{{ trendsError }}</p>
      <template v-if="trendData?.posts.length && !trendsLoading">
        <p class="text-[12px] text-muted-foreground">{{ trendData.posts.length }} top posts found{{ checked ? `, checked ${checked}` : '' }}. They go into the next generation.</p>
        <div v-if="trendData.hashtags.length" class="flex flex-wrap gap-x-2 gap-y-1 text-[13px]">
          <span class="text-muted-foreground">Tags with them:</span>
          <span v-for="h in trendData.hashtags.slice(0, 10)" :key="h.tag" class="text-brand">#{{ h.tag }}</span>
        </div>
        <div v-if="trendData.sounds.length" class="text-[13px] text-muted-foreground">Sounds: {{ trendData.sounds.map(s => s.name).join(' · ') }}</div>
        <ul class="grid gap-1.5">
          <li v-for="p in trendData.posts.slice(0, 3)" :key="p.url ?? p.caption" class="truncate text-[13px] text-muted-foreground">
            <span class="text-foreground">{{ p.platform === 'tiktok' ? 'TikTok' : 'IG' }} · {{ p.views !== null ? `${formatCount(p.views)} views` : `${formatCount(p.likes)} likes` }}</span>
            <a v-if="p.url" :href="p.url" target="_blank" rel="noopener" class="ml-1.5 hover:underline">{{ p.caption || '(no caption)' }}</a>
            <span v-else class="ml-1.5">{{ p.caption }}</span>
          </li>
        </ul>
      </template>
    </div>

    <label class="flex cursor-pointer items-start gap-3 border-t pt-3">
      <input v-model="webSearch" type="checkbox" class="mt-1 size-4 accent-[var(--color-brand)]">
      <span>
        <span class="flex items-center gap-1.5 text-sm font-medium"><GlobeIcon class="size-4 text-brand" /> Research trends on the web <span class="text-xs font-normal text-muted-foreground">{{ webCost }}</span></span>
        <span class="block text-[13px] text-muted-foreground">Claude searches the web for what's trending right now for this audience and market before writing.</span>
      </span>
    </label>
  </div>
</template>
