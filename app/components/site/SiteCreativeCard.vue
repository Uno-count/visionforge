<script setup lang="ts">
import type { Showcase } from '~/utils/showcase'

const props = defineProps<{ item: Showcase }>()
const canvas = ref<HTMLCanvasElement>()

onMounted(async () => {
  await loadCanvasFonts()
  if (canvas.value) renderCreative(canvas.value, props.item.width, props.item.height, props.item)
})
</script>

<template>
  <figure class="m-0">
    <div class="overflow-hidden rounded-2xl border border-white/10 bg-card shadow-[0_24px_60px_rgba(0,0,0,.55)]" :style="{ aspectRatio: `${item.width} / ${item.height}` }">
      <canvas ref="canvas" :width="item.width" :height="item.height" class="block size-full" :aria-label="`${item.brand}: ${item.headline}`" />
    </div>
    <figcaption class="mt-2 text-xs text-muted-foreground">{{ item.label }}</figcaption>
  </figure>
</template>
