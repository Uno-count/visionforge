<script setup lang="ts">
import { AlignLeftIcon, CircleDollarSignIcon, HashIcon, ImageIcon, MessageSquareTextIcon, ScanEyeIcon, SparklesIcon } from '@lucide/vue'

const items = [
  { icon: ImageIcon, title: 'The visual', text: 'Built from the client\'s own photo, in four layouts, at exact pixel sizes. Saved as PNG.' },
  { icon: MessageSquareTextIcon, title: 'Captions per platform', text: 'Professional for LinkedIn, short for Stories and TikTok, under the limit for X.' },
  { icon: AlignLeftIcon, title: 'Description', text: 'A longer write-up of the offer in the brand voice, for a website or a post body.' },
  { icon: HashIcon, title: 'Hashtags', text: 'A relevant set, kept out of the caption so you choose where they go.' },
  { icon: ScanEyeIcon, title: 'Alt text', text: 'A plain description of the finished image, for accessibility.' },
  { icon: SparklesIcon, title: 'Image prompt', text: 'A detailed prompt for a text-to-image model, ready for when you want new photography.' },
  { icon: CircleDollarSignIcon, title: 'Cost per generation', text: 'Tokens and dollars for every run, a monthly total, and an optional budget warning.' },
]
</script>

<template>
  <section id="outputs" class="scroll-mt-6 border-t">
    <div class="mx-auto grid max-w-[1240px] gap-12 px-4 py-20 sm:px-8 lg:grid-cols-[minmax(0,.8fr)_minmax(0,1.2fr)]">
      <div>
        <h2 class="font-display text-[clamp(28px,3.6vw,44px)] font-bold leading-[1.05]">Everything a post needs, in one run</h2>
        <p class="mt-4 max-w-[40ch] text-muted-foreground">Every piece is editable and has its own copy button, so it goes straight into your scheduler.</p>
      </div>
      <ul class="grid gap-x-8 gap-y-7 sm:grid-cols-2">
        <li v-for="it in items" :key="it.title" class="flex gap-4">
          <component :is="it.icon" class="mt-1 size-5 shrink-0 text-brand" />
          <div>
            <h3 class="font-semibold">{{ it.title }}</h3>
            <p class="mt-1 text-[15px] text-muted-foreground">{{ it.text }}</p>
          </div>
        </li>
      </ul>
    </div>
  </section>
</template>
