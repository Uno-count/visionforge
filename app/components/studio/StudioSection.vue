<script setup lang="ts">
import { Button } from '@/components/ui/button'

const studio = useStudio()
const spend = useSpend()
onMounted(() => {
  spend.refresh()
  spend.loadPrices()
  studio.refreshEstimate()
})
</script>

<template>
  <section class="mx-auto max-w-[1400px] px-4 pb-16 pt-8 sm:px-6">
    <header class="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 class="font-display text-[clamp(26px,3vw,36px)] font-bold leading-none">New creative</h1>
        <p class="mt-2 text-sm text-muted-foreground">Say what you want to post, add photos, pick a look if you like, then generate.</p>
      </div>
      <div class="flex flex-wrap items-center gap-2 text-[13px] text-muted-foreground">
        <NuxtLink v-if="studio.savedId.value" to="/history" class="underline-offset-4 hover:underline">Saved to history. Edits save automatically.</NuxtLink>
        <span v-else-if="studio.form.value.business === SAMPLE_CONTEXT.business">A made-up sample client is loaded.</span>
        <Button variant="outline" class="rounded-full" @click="studio.clearForm()">Clear form</Button>
        <Button variant="outline" class="rounded-full" @click="studio.loadSample()">Load sample</Button>
      </div>
    </header>
    <div class="grid items-start gap-7 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
      <StudioContextForm />
      <StudioCreativePreview />
    </div>
  </section>
</template>
