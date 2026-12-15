<script setup lang="ts">
import { ArrowRightIcon } from '@lucide/vue'
import { Button } from '@/components/ui/button'

const links = [
  { label: 'How it works', href: '#how' },
  { label: 'Formats', href: '#formats' },
  { label: 'What you get', href: '#outputs' },
]
</script>

<template>
  <header class="mx-auto flex max-w-[1240px] items-center justify-between gap-4 px-4 py-5 sm:px-8">
    <NuxtLink to="/" class="font-display text-lg font-bold tracking-wide">VISIONFORGE<span class="text-brand">.</span></NuxtLink>
    <nav class="hidden gap-8 text-sm font-medium md:flex" aria-label="Sections">
      <a v-for="l in links" :key="l.href" :href="l.href" class="text-muted-foreground transition-colors hover:text-foreground">{{ l.label }}</a>
    </nav>
    <Button as-child class="h-10 rounded-full px-5 font-semibold">
      <NuxtLink to="/studio">Open studio <ArrowRightIcon /></NuxtLink>
    </Button>
  </header>
</template>
