<script setup lang="ts">
import { CheckIcon } from '@lucide/vue'
import { watchDebounced } from '@vueuse/core'
import type { Inspiration } from '#shared/utils/inspirations'

const { inspiration, photos, brandKit, form } = useStudio()
const canvases = ref<Record<string, HTMLCanvasElement | null>>({})
const SIZE = 540

/** The kit's colours, or a neutral default, so the samples look like this client. */
const palette = computed(() => {
  const p = brandKit.value?.system.palette
  return p ? { bg: p.bg, ink: p.ink, accent: p.accent } : { bg: '#efe8dc', ink: '#2a211b', accent: '#c4532f' }
})

async function draw() {
  if (!import.meta.client) return
  await loadCanvasFonts()
  const ph = await inspirationPlaceholders()
  const user = photos.value.filter(p => p.img.naturalWidth)
  const pal = palette.value
  const kit = brandKit.value?.system
  const vibrantBg = await loadSvgImage(vibrantSampleSvg(pal.bg, pal.accent, pal.ink))
  for (const item of INSPIRATIONS) {
    const c = canvases.value[item.key]
    const sample = INSPIRATION_SAMPLES[item.key]
    if (!c || !sample) continue
    // The client's photos when there are enough; otherwise neutral placeholders.
    const list = [0, 1, 2].map(i => user[i] ? { img: user[i]!.img, cutout: user[i]!.cutoutOn && user[i]!.cutout ? user[i]!.cutout! : null } : { img: ph.photos[i]!, cutout: null })
    const wantsCut = !!item.needs.cutout
    const heroCut = wantsCut ? (list[0]!.cutout ?? (user[0] ? null : ph.cutout)) : null
    renderCreative(c, SIZE, SIZE, {
      headline: sample.headline,
      subline: sample.subline,
      cta: '',
      palette: pal,
      layout: 'design-0',
      brand: form.value.business.trim() || sample.brand,
      seed: 1,
      backdrop: sample.vibrant ? 'illustration' : 'plain',
      illustration: sample.vibrant ? vibrantBg : null,
      typeface: kit?.typeface ?? 'grotesk',
      headlineCase: kit?.headlineCase ?? 'sentence',
      ctaStyle: 'none',
      brandStyle: kit?.brandStyle,
      logo: null,
      photo: heroCut ?? list[0]!.img,
      photoCutout: !!heroCut,
      photos: list,
      compositions: [sample.comp],
    })
  }
}

if (import.meta.client) watchDebounced([() => photos.value.map(p => `${p.id}${p.cutoutOn ? 'c' : ''}${p.cutout ? 'x' : ''}`).join(), palette, () => brandKit.value?.system.typeface, () => brandKit.value?.system.headlineCase], draw, { debounce: 150 })
onMounted(() => nextTick(draw))

const photoCount = computed(() => photos.value.length)
function needsNote(i: Inspiration) {
  if (i.needs.photos > photoCount.value) return i.needs.photos === 1 ? 'Best with a photo' : `Best with ${i.needs.photos}+ photos`
  return ''
}
function pick(key: string) {
  inspiration.value = inspiration.value === key ? null : key
}
</script>

<template>
  <div>
    <div class="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
      <button
        v-for="item in INSPIRATIONS" :key="item.key" type="button"
        class="group relative grid gap-1.5 rounded-[14px] border-2 p-1.5 text-left transition"
        :class="inspiration === item.key ? 'border-brand' : 'border-transparent hover:border-input'"
        :aria-pressed="inspiration === item.key"
        @click="pick(item.key)"
      >
        <canvas :ref="el => (canvases[item.key] = el as HTMLCanvasElement | null)" class="aspect-square w-full rounded-[10px]" />
        <span v-if="inspiration === item.key" class="absolute right-3 top-3 grid size-6 place-items-center rounded-full bg-brand text-brand-foreground"><CheckIcon class="size-4" /></span>
        <span class="px-0.5 text-[13px] font-medium leading-tight">{{ item.name }}</span>
        <span class="px-0.5 text-[11px] leading-tight text-muted-foreground">{{ needsNote(item) || item.blurb }}</span>
      </button>
    </div>
    <p class="mt-2 text-[12px] text-muted-foreground">
      {{ inspiration ? 'Claude builds the first design in this look and two variations, in your brand kit\'s colours and fonts. Tap it again to let Claude choose.' : 'Optional. Pick a look, or leave it and Claude chooses the best three for your request.' }}
    </p>
  </div>
</template>
