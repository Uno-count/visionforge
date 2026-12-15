<script setup lang="ts">
import { ArrowRightIcon, CircleDollarSignIcon, RatioIcon, TypeIcon } from '@lucide/vue'
import { Button } from '@/components/ui/button'

const [story, square, wide] = SHOWCASE
const facts = [
  { icon: RatioIcon, text: '9 social formats from one brief' },
  { icon: TypeIcon, text: 'A caption written for each platform' },
  { icon: CircleDollarSignIcon, text: 'Cost shown for every generation' },
]
</script>

<template>
  <section class="relative overflow-hidden">
    <!-- soft ember glow behind the showcase -->
    <div class="pointer-events-none absolute -right-40 top-10 size-[720px] rounded-full bg-[radial-gradient(circle,rgba(255,90,31,.22),transparent_62%)]" aria-hidden="true" />
    <div class="relative mx-auto grid max-w-[1240px] items-center gap-12 px-4 pb-20 pt-10 sm:px-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] lg:pt-16">
      <div>
        <h1 class="font-display text-[clamp(34px,4.3vw,54px)] font-bold leading-[1.02] tracking-tight">
          Brand context in.<br><span class="text-brand">Ready-to-post</span> creatives out.
        </h1>
        <p class="mt-6 max-w-[48ch] text-lg text-[#c9c5bf]">
          Tell VisionForge about the business, the brand, the audience and the brief. Add the client's photos.
          Get on-brand visuals and copy, sized for every feed you post to.
        </p>
        <div class="mt-8 flex flex-wrap gap-3">
          <Button as-child size="lg" class="h-12 rounded-full bg-brand px-6 text-base font-semibold text-brand-foreground hover:bg-brand/90">
            <NuxtLink to="/studio">Open the studio <ArrowRightIcon /></NuxtLink>
          </Button>
          <Button as-child size="lg" variant="outline" class="h-12 rounded-full px-6 text-base">
            <a href="#how">See how it works</a>
          </Button>
        </div>
        <ul class="mt-10 grid gap-3 text-sm text-muted-foreground sm:grid-cols-3 lg:grid-cols-1 xl:grid-cols-3">
          <li v-for="f in facts" :key="f.text" class="flex items-start gap-2">
            <component :is="f.icon" class="mt-0.5 size-4 shrink-0 text-brand" />{{ f.text }}
          </li>
        </ul>
      </div>

      <!-- One brief, three formats: a fanned stack of real renders -->
      <div class="relative mx-auto grid w-full max-w-[600px] grid-cols-[0.62fr_1fr] items-end gap-4">
        <SiteCreativeCard :item="story!" class="-rotate-3 self-start" />
        <div class="grid gap-4">
          <SiteCreativeCard :item="square!" class="rotate-1" />
          <SiteCreativeCard :item="wide!" class="-rotate-1" />
        </div>
      </div>
    </div>
  </section>
</template>
