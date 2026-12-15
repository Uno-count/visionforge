<script setup lang="ts">
const { form, toggleSize } = useStudio()

function glyph(w: number, h: number) {
  const r = w / h
  return r >= 1 ? { width: '26px', height: `${Math.round(26 / r)}px` } : { width: `${Math.round(26 * r)}px`, height: '26px' }
}
</script>

<template>
  <div class="grid grid-cols-[repeat(auto-fill,minmax(150px,1fr))] gap-2">
    <button
      v-for="s in SOCIAL_SIZES" :key="s.key"
      type="button"
      :aria-pressed="form.sizes.includes(s.key)"
      class="flex min-h-14 items-center gap-2.5 rounded-[14px] border bg-card px-3 py-2.5 text-left transition-colors focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none aria-pressed:border-brand aria-pressed:bg-[#221713]"
      @click="toggleSize(s.key)"
    >
      <i class="block flex-none rounded-[3px] border-[1.5px] border-current opacity-70" :class="{ 'border-brand opacity-100': form.sizes.includes(s.key) }" :style="glyph(s.width, s.height)" />
      <span class="min-w-0">
        <b class="block text-sm font-semibold leading-tight">{{ s.name }}</b>
        <small class="text-xs text-muted-foreground">{{ s.ratio }} · {{ s.width }}×{{ s.height }}</small>
      </span>
    </button>
  </div>
</template>
