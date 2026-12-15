<script setup lang="ts">
const BOX = 120
function dims(w: number, h: number) {
  const s = BOX / Math.max(w, h)
  return { width: `${Math.round(w * s)}px`, height: `${Math.round(h * s)}px` }
}
</script>

<template>
  <section id="formats" class="scroll-mt-6 border-t bg-card/40">
    <div class="mx-auto max-w-[1240px] px-4 py-20 sm:px-8">
      <div class="flex flex-wrap items-end justify-between gap-6">
        <h2 class="max-w-[16ch] font-display text-[clamp(28px,3.6vw,44px)] font-bold leading-[1.05]">Sized for every feed</h2>
        <p class="max-w-[44ch] text-muted-foreground">Pick as many as you need. One generation covers all of them, with a caption written for each network.</p>
      </div>
      <ul class="mt-12 grid grid-cols-[repeat(auto-fill,minmax(150px,1fr))] gap-4">
        <li v-for="s in SOCIAL_SIZES" :key="s.key" class="rounded-2xl border bg-background p-4">
          <div class="grid h-[132px] place-items-center">
            <div class="rounded-md border-2 border-brand/70 bg-brand/10" :style="dims(s.width, s.height)" />
          </div>
          <p class="mt-3 font-semibold leading-tight">{{ s.name }}</p>
          <p class="text-[13px] text-muted-foreground">{{ s.ratio }} · {{ s.width }}×{{ s.height }}</p>
        </li>
      </ul>
    </div>
  </section>
</template>
