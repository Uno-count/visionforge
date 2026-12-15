<script setup lang="ts">
import { ClipboardListIcon, LayersIcon, WandSparklesIcon } from '@lucide/vue'

const steps = [
  { icon: ClipboardListIcon, title: 'Describe the client', text: 'Business, offer, brand voice and colours, audience, goal and the brief. Upload their photos so the visuals look like them, not like stock.' },
  { icon: WandSparklesIcon, title: 'Claude does the creative direction', text: 'It reads the context and the photos, picks the strongest image, and writes the headline, captions, description, hashtags and alt text.' },
  { icon: LayersIcon, title: 'Every size, ready to post', text: 'Each format is composed at its exact pixel size in the brand palette. Switch layouts, edit the words, save the PNG.' },
]
</script>

<template>
  <section id="how" class="scroll-mt-6 border-t">
    <div class="mx-auto max-w-[1240px] px-4 py-20 sm:px-8">
      <h2 class="max-w-[18ch] font-display text-[clamp(28px,3.6vw,44px)] font-bold leading-[1.05]">From a client brief to a week of posts</h2>
      <ol class="mt-12 grid gap-5 md:grid-cols-3">
        <li v-for="(s, i) in steps" :key="s.title" class="relative rounded-3xl border bg-card p-7">
          <div class="flex items-center justify-between">
            <span class="grid size-12 place-items-center rounded-2xl bg-brand/15 text-brand"><component :is="s.icon" class="size-6" /></span>
            <span class="font-display text-5xl font-bold text-dim">{{ i + 1 }}</span>
          </div>
          <h3 class="mt-6 text-xl font-semibold">{{ s.title }}</h3>
          <p class="mt-2 text-muted-foreground">{{ s.text }}</p>
        </li>
      </ol>
    </div>
  </section>
</template>
