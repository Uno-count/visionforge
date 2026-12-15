<script setup lang="ts">
import { MenuIcon } from '@lucide/vue'
import { Button } from '@/components/ui/button'

const links = [
  { label: 'Studio', href: '#studio' },
  { label: 'Brand context', href: '#studio' },
  { label: 'Formats', href: '#sizes' },
  { label: 'How it works', href: '#how' },
]
</script>

<template>
  <nav class="flex items-center justify-between gap-4 border-b py-5">
    <a href="#top" id="top" class="font-display text-lg font-bold tracking-wide">
      CONTEXTCRAFT<span class="text-brand">.</span>AI
    </a>
    <div class="hidden gap-7 text-sm font-medium md:flex">
      <a v-for="l in links" :key="l.label" :href="l.href" class="opacity-80 transition-opacity hover:opacity-100">{{ l.label }}</a>
    </div>
    <Button variant="ghost" size="icon-lg" as="a" href="#studio" aria-label="Jump to the studio">
      <MenuIcon class="size-7" />
    </Button>
  </nav>
</template>
