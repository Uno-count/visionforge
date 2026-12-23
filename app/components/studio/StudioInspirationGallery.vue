<script setup lang="ts">
import { CheckIcon, ImagePlusIcon, XIcon } from '@lucide/vue'
import { useLocalStorage, watchDebounced } from '@vueuse/core'
import type { Inspiration } from '#shared/utils/inspirations'

const { inspiration, photos, brandKit, form, myInspirations, pickedOwn, addInspirations, removeInspiration } = useStudio()
const fileInput = ref<HTMLInputElement>()
function onFiles(e: Event) {
  const el = e.target as HTMLInputElement
  if (el.files) addInspirations(Array.from(el.files)).finally(() => (el.value = ''))
}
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
/** Sample looks stay folded away: the client's own inspiration comes first. */
const showSamples = useLocalStorage('visionforge:show-samples', false, { initOnMounted: true })
watch(showSamples, v => v && nextTick(draw))
const pickedSample = computed(() => inspirationByKey(inspiration.value))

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
    <p class="mb-3 text-[13px] text-muted-foreground">Upload posters or screenshots the client likes. Claude follows the one you pick.</p>
    <div class="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
      <ClientOnly>
      <div
        v-for="(m, i) in myInspirations" :key="m.id"
        class="group relative grid gap-1.5 rounded-[14px] border-2 p-1.5 text-left transition"
        :class="inspiration === `mine:${m.id}` ? 'border-brand' : 'border-transparent hover:border-input'"
      >
        <button type="button" class="grid gap-1.5 text-left" :aria-pressed="inspiration === `mine:${m.id}`" @click="pick(`mine:${m.id}`)">
          <img :src="m.src" alt="" class="aspect-square w-full rounded-[10px] bg-muted object-cover">
          <span class="px-0.5 text-[13px] font-medium leading-tight">Your inspiration {{ i + 1 }}</span>
          <span class="px-0.5 text-[11px] leading-tight text-muted-foreground">Uploaded by you</span>
        </button>
        <span v-if="inspiration === `mine:${m.id}`" class="pointer-events-none absolute right-3 top-3 grid size-6 place-items-center rounded-full bg-brand text-brand-foreground"><CheckIcon class="size-4" /></span>
        <button type="button" class="absolute left-3 top-3 grid size-6 place-items-center rounded-full bg-black/70 text-white opacity-80 hover:opacity-100" :aria-label="`Remove your inspiration ${i + 1}`" @click="removeInspiration(m.id)"><XIcon class="size-3.5" /></button>
      </div>
      <button
        v-if="myInspirations.length < 8" type="button"
        class="grid gap-1.5 rounded-[14px] border-2 border-transparent p-1.5 text-left"
        aria-label="Upload your own inspiration"
        @click="fileInput?.click()"
      >
        <span class="grid aspect-square w-full place-items-center rounded-[10px] border border-dashed text-muted-foreground transition hover:border-foreground hover:text-foreground">
          <span class="grid justify-items-center gap-1.5 text-[12px]"><ImagePlusIcon class="size-6" />Upload your own</span>
        </span>
        <span class="px-0.5 text-[13px] font-medium leading-tight">Your inspiration</span>
        <span class="px-0.5 text-[11px] leading-tight text-muted-foreground">A poster or screenshot you like</span>
      </button>
      </ClientOnly>
      <input ref="fileInput" type="file" accept="image/png,image/jpeg,image/webp" multiple class="hidden" data-inspiration-upload @change="onFiles">
    </div>
    <p class="mt-2 text-[12px] text-muted-foreground">
      <template v-if="pickedOwn">Claude follows the layout, layering and type of your design, in your brand kit's colours and fonts, and never copies its text, logos or people. Sending it adds about $0.003.<template v-if="brandKit?.system.references?.length"> Your pick leads; the kit's style references only set the mood.</template></template>
      <template v-else-if="pickedSample">Claude builds the first design in the sample look "{{ pickedSample.name }}" and two variations, in your brand kit's colours and fonts.</template>
      <template v-else>Optional. Pick one of your uploads, or leave it and Claude chooses the best three designs for your request.</template>
    </p>

    <div class="mt-4 flex flex-wrap items-center gap-3 border-t pt-4">
      <button type="button" role="switch" :aria-checked="showSamples" class="flex items-center gap-2.5 text-[13px]" @click="showSamples = !showSamples">
        <span class="relative h-5 w-9 rounded-full transition-colors" :class="showSamples ? 'bg-brand' : 'bg-input'">
          <span class="absolute top-0.5 size-4 rounded-full bg-white shadow transition-all" :class="showSamples ? 'left-[18px]' : 'left-0.5'" />
        </span>
        Show sample inspiration
      </button>
      <span v-if="pickedSample && !showSamples" class="inline-flex items-center gap-1.5 rounded-full border border-brand px-3 py-1 text-[12px]">
        Using sample: {{ pickedSample.name }}
        <button type="button" class="text-muted-foreground hover:text-foreground" aria-label="Stop using this sample" @click="inspiration = null"><XIcon class="size-3.5" /></button>
      </span>
    </div>
    <div v-if="showSamples" class="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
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
  </div>
</template>
