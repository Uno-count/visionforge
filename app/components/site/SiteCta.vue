<script setup lang="ts">
import { ArrowRightIcon } from '@lucide/vue'
import { Button } from '@/components/ui/button'
</script>

<template>
  <section class="bg-brand text-brand-foreground">
    <div class="mx-auto flex max-w-[1240px] flex-wrap items-center justify-between gap-8 px-4 py-16 sm:px-8">
      <h2 class="max-w-[20ch] font-display text-[clamp(28px,3.6vw,46px)] font-bold leading-[1.05]">Turn your next brief into a week of posts.</h2>
      <Button as-child size="lg" class="h-13 rounded-full bg-background px-7 text-base font-semibold text-foreground hover:bg-background/90">
        <NuxtLink to="/studio">Open the studio <ArrowRightIcon /></NuxtLink>
      </Button>
    </div>
  </section>
</template>
