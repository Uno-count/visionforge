<script setup lang="ts">
import { InfoIcon, RadarIcon } from '@lucide/vue'
import type { HashtagCheckResponse, HashtagPlatform, HashtagRating, HashtagStat } from '#shared/types/hashtags'
import { Button } from '@/components/ui/button'
import { Spinner } from '@/components/ui/spinner'

const props = defineProps<{ hashtags: string[] }>()

const checking = ref(false)
const error = ref('')
const unavailable = ref(false)
const stats = ref<HashtagStat[]>([])

// A new creative means new tags: drop the old counts.
watch(() => props.hashtags.join(' '), () => {
  stats.value = []
  error.value = ''
})

const PLATFORM: Record<HashtagPlatform, string> = { tiktok: 'TikTok', instagram: 'IG' }
const RATING: Record<HashtagRating, { label: string, class: string }> = {
  good: { label: 'Good reach', class: 'text-emerald-400' },
  crowded: { label: 'Crowded', class: 'text-amber-400' },
  niche: { label: 'Very small', class: 'text-sky-400' },
  unused: { label: 'Unused', class: 'text-muted-foreground' },
  unknown: { label: 'Unknown', class: 'text-muted-foreground' },
}

function statsFor(tag: string) {
  const t = normalizeTag(tag)
  return stats.value.filter(s => s.tag === t)
}

/** Overall verdict for a tag: the best rating across platforms that answered. */
function verdict(tag: string): HashtagRating | null {
  const list = statsFor(tag)
  if (!list.length) return null
  const order: HashtagRating[] = ['good', 'crowded', 'niche', 'unused', 'unknown']
  return order.find(r => list.some(s => s.rating === r)) ?? 'unknown'
}

const summary = computed(() => {
  if (!stats.value.length) return ''
  const v = props.hashtags.map(verdict)
  const n = (r: HashtagRating) => v.filter(x => x === r).length
  const parts = [`${n('good')} good`, n('crowded') && `${n('crowded')} crowded`, (n('niche') + n('unused')) && `${n('niche') + n('unused')} too small`, n('unknown') && `${n('unknown')} unknown`]
  return parts.filter(Boolean).join(' · ')
})

const failures = computed(() => [...new Set(stats.value.filter(s => s.error).map(s => `${PLATFORM[s.platform]}: ${s.error}`))])

async function check() {
  checking.value = true
  error.value = ''
  try {
    const res = await $fetch<HashtagCheckResponse>('/api/hashtags', { method: 'POST', body: { tags: props.hashtags } })
    unavailable.value = !res.available
    stats.value = res.results
  }
  catch (err) {
    error.value = (err as { data?: { statusMessage?: string } }).data?.statusMessage ?? 'Could not check hashtags'
  }
  finally {
    checking.value = false
  }
}
</script>

<template>
  <div>
    <ul v-if="stats.length" class="grid gap-1.5">
      <li v-for="h in hashtags" :key="h" class="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 text-[13px]">
        <span class="text-brand">{{ h }}</span>
        <span class="flex flex-wrap items-baseline gap-x-3 text-muted-foreground">
          <span v-for="s in statsFor(h)" :key="s.platform" :title="s.error ?? `${s.cached ? 'Checked' : 'Just checked'} ${new Date(s.checkedAt).toLocaleString()}`">
            {{ PLATFORM[s.platform] }} <span class="text-foreground">{{ formatCount(s.posts) }}</span>
            <template v-if="s.views !== null"> · {{ formatCount(s.views) }} views</template>
          </span>
          <span v-if="verdict(h)" class="w-20 text-right font-medium" :class="RATING[verdict(h)!].class">{{ RATING[verdict(h)!].label }}</span>
        </span>
      </li>
    </ul>
    <div v-else class="flex flex-wrap gap-x-2 gap-y-1 text-[13px] text-brand">
      <span v-for="h in hashtags" :key="h">{{ h }}</span>
    </div>

    <div class="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1.5">
      <Button variant="outline" size="xs" class="rounded-full" :disabled="checking" @click="check">
        <Spinner v-if="checking" /><RadarIcon v-else /> {{ stats.length ? 'Check again' : 'Check usage' }}
      </Button>
      <span v-if="checking" class="text-[12px] text-muted-foreground">Asking TikTok and Instagram. The first check can take a minute.</span>
      <span v-else-if="summary" class="text-[12px] text-muted-foreground">{{ summary }}. Posts per hashtag, free lookup, cached 24 h.</span>
      <span v-else-if="unavailable" class="flex items-center gap-1 text-[12px] text-muted-foreground">
        <InfoIcon class="size-3.5" /> Hashtag counts are off. Start <code>hashtag-service</code> and set <code>NUXT_HASHTAG_SERVICE_URL</code>.
      </span>
      <span v-else-if="error" class="text-[12px] text-destructive">{{ error }}</span>
      <span v-else class="text-[12px] text-muted-foreground">Free: see how many TikTok and Instagram posts use each tag.</span>
    </div>
    <p v-if="failures.length" class="mt-1 text-[12px] text-muted-foreground">Some lookups failed and will be retried next time: {{ failures.join('; ') }}</p>
  </div>
</template>
