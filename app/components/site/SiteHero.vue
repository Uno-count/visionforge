<script setup lang="ts">
import { ArrowUpRightIcon } from '@lucide/vue'
import { useIntervalFn, usePreferredReducedMotion } from '@vueuse/core'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'

const tags = [
  { label: 'Brand voice', on: false },
  { label: 'Audience', on: false },
  { label: 'Reference photos', on: false },
  { label: 'Social sizes', on: true },
  { label: 'Captions', on: true },
  { label: 'Image prompts', on: false },
]
const words = ['Context', 'Generate', 'Describe', 'Resize', 'Caption', 'Publish', 'Powered by AI']
const active = ref(1)
const motion = usePreferredReducedMotion()
useIntervalFn(() => {
  if (motion.value !== 'reduce') active.value = (active.value + 1) % words.length
}, 1800)

const canvas = ref<HTMLCanvasElement>()
async function drawHero() {
  if (!canvas.value) return
  await loadCanvasFonts()
  renderCreative(canvas.value, 1080, 1080, {
    ...SAMPLE_CREATIVE,
    layout: 'overlay',
    brand: 'Ember & Oak',
    seed: 11,
  })
}
onMounted(drawHero)
</script>

<template>
  <section class="relative grid grid-cols-1 gap-6 pt-9 sm:grid-cols-2 lg:grid-cols-[0.8fr_1.5fr_1fr]">
    <div class="hidden font-medium leading-relaxed lg:block">
      Context<br>Generate<br>Publish
      <div class="mt-12 grid size-13 place-items-center rounded-full border-[5px] border-foreground font-display text-xl font-bold" aria-hidden="true">C</div>
    </div>
    <div>
      <div class="flex flex-wrap gap-2">
        <Badge
          v-for="t in tags" :key="t.label"
          :variant="t.on ? 'default' : 'outline'"
          class="rounded-full px-3 py-1 text-[13px] font-normal"
        >
          {{ t.label }}
        </Badge>
      </div>
      <div class="relative z-10 mt-4 aspect-square max-w-[340px] overflow-hidden rounded-[22px] bg-card">
        <canvas ref="canvas" width="1080" height="1080" class="block size-full" aria-label="Example creative made by ContextCraft" />
      </div>
    </div>
    <div class="hidden text-[clamp(22px,2.6vw,30px)] font-semibold leading-tight text-[#5d5b59] sm:block" aria-hidden="true">
      <div v-for="(w, i) in words" :key="w" class="transition-colors duration-500" :class="{ 'text-foreground': i === active }">{{ w }}</div>
    </div>
  </section>

  <p class="pointer-events-none relative z-20 -mt-4 whitespace-nowrap font-display text-[clamp(30px,8.6vw,112px)] font-bold leading-[.9] tracking-tight sm:-mt-7" aria-hidden="true">
    CONTEXT<span class="text-dim">CRAFT</span>
  </p>

  <div class="flex flex-wrap items-end justify-between gap-6 pb-14 pt-7">
    <div>
      <h1 class="max-w-[20ch] text-[clamp(22px,2.2vw,28px)] font-semibold leading-tight">Your client's context, turned into content.</h1>
      <p class="mt-2 max-w-[46ch] text-muted-foreground">Give it the business, the brand and the brief. Get on-brand visuals and copy, sized for every feed.</p>
    </div>
    <Button as="a" href="#studio" size="lg" class="h-12 rounded-full px-6 text-base font-semibold">
      Start creating <ArrowUpRightIcon />
    </Button>
  </div>
</template>
