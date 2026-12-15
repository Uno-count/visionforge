<script setup lang="ts">
import { Button } from '@/components/ui/button'

const studio = useStudio()
</script>

<template>
  <section id="studio" class="border-t pb-16 pt-12">
    <div class="mx-auto max-w-[1240px] px-4 sm:px-8">
      <header class="mb-7 flex flex-wrap items-end justify-between gap-4">
        <h2 class="font-display text-[clamp(30px,4vw,48px)] font-bold leading-none">Studio</h2>
        <div class="flex flex-wrap items-center gap-2 text-[13px] text-muted-foreground">
          <span v-if="studio.form.value.business === SAMPLE_CONTEXT.business">A made-up sample client is loaded so you can try it.</span>
          <Button variant="outline" class="rounded-full" @click="studio.clearForm()">Clear form</Button>
          <Button variant="outline" class="rounded-full" @click="studio.loadSample()">Load sample</Button>
        </div>
      </header>
      <div class="grid items-start gap-7 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
        <StudioContextForm />
        <StudioCreativePreview />
      </div>
    </div>
  </section>
</template>
