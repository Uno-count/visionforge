<script setup lang="ts">
import { BuildingIcon, LayersIcon, WandSparklesIcon } from '@lucide/vue'

const steps = [
  { icon: BuildingIcon, title: 'Context in', text: 'Business details, brand voice and colours, audience, goal and brief, plus the client\'s own photos.' },
  { icon: WandSparklesIcon, title: 'Creative direction', text: 'Claude reads the context and the photos, picks the strongest photo, and writes the headline, captions per platform, description, hashtags, alt text and an image prompt.' },
  { icon: LayersIcon, title: 'Every format', text: 'The visual is composed at exact pixel sizes for each network you picked, in the brand palette, ready to save and post.' },
]
</script>

<template>
  <section id="how" class="border-t py-14">
    <div class="mx-auto max-w-[1240px] px-4 sm:px-8">
      <h2 class="font-display text-[clamp(30px,4vw,48px)] font-bold leading-none">How it works</h2>
      <div class="mt-7 grid gap-7 md:grid-cols-3">
        <div v-for="s in steps" :key="s.title">
          <div class="grid size-11 place-items-center rounded-full bg-brand text-brand-foreground">
            <component :is="s.icon" class="size-5" />
          </div>
          <h3 class="mb-2 mt-3.5 font-display text-xl font-medium">{{ s.title }}</h3>
          <p class="text-muted-foreground">{{ s.text }}</p>
        </div>
      </div>
      <div class="mt-10 grid gap-6 rounded-[22px] border bg-card p-6 md:grid-cols-[1fr_1.4fr]">
        <h3 class="text-[22px] font-semibold leading-tight">About the images in this MVP</h3>
        <p class="text-[#c9c5bf]">
          Visuals are composed in the browser from the uploaded photos, brand colours and generated copy. With no photo, a branded abstract background is drawn instead.
          Each result also includes a detailed image prompt, and <code class="text-brand">server/utils/imageProvider.ts</code> defines the interface for plugging in a text-to-image model later.
        </p>
      </div>
    </div>
  </section>
</template>
