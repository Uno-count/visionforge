<script setup lang="ts">
import { ArrowLeftIcon, CircleDollarSignIcon } from '@lucide/vue'
import { Button } from '@/components/ui/button'

const spend = useSpend()
</script>

<template>
  <header class="sticky top-0 z-30 border-b bg-background/85 backdrop-blur">
    <div class="mx-auto flex h-16 max-w-[1400px] items-center justify-between gap-4 px-4 sm:px-6">
      <div class="flex min-w-0 items-center gap-3">
        <NuxtLink to="/" class="font-display text-base font-bold tracking-wide">VISIONFORGE<span class="text-brand">.</span></NuxtLink>
        <span class="hidden h-5 w-px bg-border sm:block" />
        <span class="hidden text-sm text-muted-foreground sm:block">Studio</span>
      </div>
      <div class="flex items-center gap-2">
        <span class="flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[13px]" :title="`Spent in ${spend.budget.value?.month ?? 'this month'} (UTC), recorded on the server`">
          <CircleDollarSignIcon class="size-4 text-brand" />
          {{ formatUsd(spend.monthUsd.value) }} <span class="hidden text-muted-foreground sm:inline">this month</span>
        </span>
        <!-- Sign-in goes here once accounts exist. -->
        <Button as-child variant="ghost" size="sm" class="rounded-full">
          <NuxtLink to="/"><ArrowLeftIcon /> <span class="hidden sm:inline">Home</span></NuxtLink>
        </Button>
      </div>
    </div>
  </header>
</template>
