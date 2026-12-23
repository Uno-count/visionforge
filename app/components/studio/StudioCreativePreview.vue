<script setup lang="ts">
import { DownloadIcon, MoveIcon, PenLineIcon, RefreshCwIcon, SparklesIcon } from '@lucide/vue'
import type { Composition } from '#shared/types/creative'
import type { Hit } from '~/utils/canvas'
import { watchDebounced } from '@vueuse/core'
import { toast } from 'vue-sonner'
import type { BrandStyle, LayoutKey } from '#shared/types/creative'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { Spinner } from '@/components/ui/spinner'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'

const { form, creative, layout, backdrop, illustration, backgrounds, designs, originalPalette, activeSize, seed, heroPhoto, photos, loading, orderedSizes, nextVariation, generate, estimate, renderInput, logoImage, polish, polishing } = useStudio()
const paletteEdited = computed(() => (['bg', 'ink', 'accent'] as const).some(k => creative.value.palette[k] !== originalPalette.value[k]))
/** The name's style, as Claude designed it (only used when there is no logo). */
function setNameStyle(key: keyof BrandStyle, v: unknown) {
  const value = key === 'upper' ? v === 'true' : String(v)
  creative.value.brandStyle = { ...creative.value.brandStyle, [key]: value } as BrandStyle
}
function resetPalette() { creative.value.palette = { ...originalPalette.value } }
const newCopyTitle = computed(() => estimate.value?.estimate.costUsd != null ? `Writes a new take with Claude, about ${formatUsd(estimate.value.estimate.costUsd)}` : 'Writes a new take with Claude')
const canvas = ref<HTMLCanvasElement>()
/** Polish needs one of Claude's designs composed for this shape. */
const canPolish = computed(() => {
  const m = /^design-(\d+)$/.exec(layout.value)
  const d = m ? creative.value.designs?.[Number(m[1])] : null
  return !!d?.compositions.some(c => c.aspect === aspectOf(size.value.width, size.value.height))
})
const size = computed(() => sizeByKey(activeSize.value))

const pill = 'h-9 rounded-full border border-input px-3.5 text-[13px] font-normal hover:bg-transparent hover:text-foreground data-[state=on]:border-foreground data-[state=on]:bg-foreground data-[state=on]:text-background'

const caption = computed(() => {
  const list = creative.value.captions
  return list.find(c => c.format === activeSize.value)?.caption ?? list[0]?.caption ?? ''
})
const hashtags = computed(() => creative.value.hashtags.map(h => `#${h.replace(/^#+/, '').replace(/\s+/g, '')}`))

const inputFor = renderInput

async function draw() {
  if (!canvas.value) return
  await loadCanvasFonts()
  if (heroPhoto.value) await heroPhoto.value.decode().catch(() => undefined)
  hits.value = renderCreative(canvas.value, size.value.width, size.value.height, inputFor())
}

/** Hand editing: what was drawn where, and the composition for the shape on screen. */
const hits = shallowRef<Hit[]>([])
const editing = ref(false)
const selected = ref<string | null>(null)
const shapeNames = { square: 'square and 4:5 sizes', tall: 'Story, Reel and other tall sizes', wide: 'wide sizes such as LinkedIn and Facebook links' }
const shape = computed(() => aspectOf(size.value.width, size.value.height))
const editable = computed<Composition | null>({
  get: () => {
    const m = /^design-(\d+)$/.exec(layout.value)
    return (m ? creative.value.designs?.[Number(m[1])]?.compositions.find(c => c.aspect === shape.value) : null) ?? null
  },
  set: (v) => {
    const m = /^design-(\d+)$/.exec(layout.value)
    const d = m ? creative.value.designs?.[Number(m[1])] : null
    const i = d ? d.compositions.findIndex(c => c.aspect === shape.value) : -1
    if (d && i >= 0 && v) d.compositions.splice(i, 1, v)
  },
})
watch([layout, activeSize], () => { selected.value = null })
watch(editable, (v) => { if (!v) editing.value = false })

onMounted(draw)
watchDebounced([creative, layout, backdrop, illustration, activeSize, seed, heroPhoto, photos, () => form.value.business, logoImage], draw, { deep: true, debounce: 60 })

const layoutModel = computed({
  get: () => layout.value,
  set: (v: unknown) => { if (typeof v === 'string' && v) layout.value = v as LayoutKey },
})

function slug(s: string) {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'visionforge'
}
async function savePng() {
  const c = document.createElement('canvas')
  renderCreative(c, size.value.width, size.value.height, inputFor())
  const blob = await new Promise<Blob | null>(r => c.toBlob(r, 'image/png'))
  if (!blob) return toast.error('Could not render the image')
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = `${slug(form.value.business)}-${size.value.key}.png`
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 2000)
}
</script>

<template>
  <aside class="rounded-[26px] border bg-card p-4 lg:sticky lg:top-20" aria-label="Generated content">
    <Tabs v-model="activeSize">
      <TabsList class="h-auto w-full justify-start gap-1.5 overflow-x-auto bg-transparent p-0">
        <TabsTrigger
          v-for="s in orderedSizes" :key="s.key" :value="s.key"
          class="h-9 flex-none rounded-full border border-input px-3.5 text-[13px] font-normal data-[state=active]:border-foreground data-[state=active]:bg-foreground data-[state=active]:text-background"
        >
          {{ s.name }}
        </TabsTrigger>
      </TabsList>
    </Tabs>

    <div class="relative my-3 grid min-h-60 place-items-center rounded-[18px] bg-[#0e0e10] p-4" :class="{ 'animate-pulse': loading }">
      <div class="relative max-w-full">
        <canvas ref="canvas" class="block h-auto max-h-[62vh] w-auto max-w-full rounded-md shadow-[0_10px_40px_rgba(0,0,0,.5)]" :aria-label="creative.altText || 'Generated creative'" />
        <StudioPosterEditor v-if="editing && editable" v-model="editable" v-model:selected="selected" :hits="hits" :width="size.width" :height="size.height" />
      </div>
      <span class="absolute bottom-2.5 right-3.5 text-xs text-muted-foreground">{{ size.width }} × {{ size.height }}</span>
    </div>
    <p v-if="editing" class="-mt-1 mb-3 text-[12px] text-muted-foreground">
      Editing the layout for {{ shapeNames[shape] }} only. Drag to move, pull the corner to resize, arrow keys nudge, Delete removes a detail, Cmd/Ctrl+Z undoes. What you place stays put, even after Polish. Free, no Claude call.
    </p>

    <div class="flex flex-wrap items-center justify-between gap-2">
      <ToggleGroup v-model="layoutModel" type="single" :spacing="2" class="flex-wrap justify-start" aria-label="Layout">
        <ToggleGroupItem v-for="l in (designs.length ? designs : LAYOUTS)" :key="l.key" :value="l.key" :class="pill">{{ l.name }}</ToggleGroupItem>
      </ToggleGroup>
      <div class="flex flex-wrap gap-2">
        <NativeSelect v-model="backdrop" aria-label="Background" class="h-10 w-44 rounded-full text-[13px]">
          <template v-if="backgrounds.length">
            <NativeSelectOption v-for="b in backgrounds" :key="b.key" :value="b.key">{{ b.name }}</NativeSelectOption>
            <NativeSelectOption value="plain">Plain colour</NativeSelectOption>
          </template>
          <template v-else>
            <NativeSelectOption v-for="b in BACKDROPS" :key="b.key" :value="b.key">{{ b.name }}</NativeSelectOption>
            <NativeSelectOption value="plain">Plain colour</NativeSelectOption>
          </template>
        </NativeSelect>
        <Button variant="outline" class="h-10 rounded-full" title="Free: changes layout, background and pattern" @click="nextVariation"><RefreshCwIcon /> Shuffle look</Button>
        <Button variant="outline" class="h-10 rounded-full" :disabled="loading" :title="newCopyTitle" @click="generate"><Spinner v-if="loading" /><PenLineIcon v-else /> New copy</Button>
        <Button v-if="editable" :variant="editing ? 'default' : 'outline'" class="h-10 rounded-full" title="Free: drag elements, resize from the corner, Delete removes a detail, Cmd/Ctrl+Z undoes" @click="editing = !editing; selected = null"><MoveIcon /> {{ editing ? 'Done editing' : 'Edit layout' }}</Button>
        <Button v-if="canPolish" variant="outline" class="h-10 rounded-full" :disabled="polishing || loading" title="Claude looks at this poster with your request and inspiration and fixes the placement, about $0.08" @click="canvas && polish(canvas, size.width, size.height)"><Spinner v-if="polishing" /><SparklesIcon v-else /> Polish with Claude</Button>
        <Button class="h-10 rounded-full font-semibold" @click="savePng"><DownloadIcon /> Save PNG</Button>
      </div>
    </div>

    <div class="mt-3 flex flex-wrap items-end gap-x-4 gap-y-2 rounded-2xl border p-3">
      <span class="w-full text-[13px] font-semibold text-muted-foreground">Colours and details <span class="font-normal">{{ paletteEdited ? '(edited)' : '(picked by Claude)' }}</span></span>
      <StudioColorInput v-model="creative.palette.bg" label="Background" size="sm" />
      <StudioColorInput v-model="creative.palette.ink" label="Text" size="sm" />
      <StudioColorInput v-model="creative.palette.accent" label="Accent" size="sm" />
      <Button v-if="paletteEdited" variant="ghost" size="sm" class="rounded-full" @click="resetPalette">Reset</Button>
      <div class="ml-auto flex flex-wrap gap-3">
        <label class="grid gap-1 text-xs text-muted-foreground">Button style
          <NativeSelect v-model="creative.ctaStyle" class="h-9 w-32 rounded-full text-[13px]">
            <NativeSelectOption v-for="b in CTA_STYLES" :key="b.key" :value="b.key">{{ b.name }}</NativeSelectOption>
          </NativeSelect>
        </label>
      </div>
      <div v-if="!form.logo && creative.brandStyle" class="flex w-full flex-wrap items-end gap-3">
        <span class="text-[13px] font-semibold text-muted-foreground">Business name</span>
        <label v-for="f in NAME_FIELDS" :key="f.key" class="grid gap-1 text-xs text-muted-foreground">{{ f.label }}
          <NativeSelect :model-value="String(creative.brandStyle[f.key])" class="h-9 w-28 rounded-full text-[13px]" @update:model-value="setNameStyle(f.key, $event)">
            <NativeSelectOption v-for="o in f.options" :key="String(o.value)" :value="String(o.value)">{{ o.name }}</NativeSelectOption>
          </NativeSelect>
        </label>
      </div>
    </div>

    <div class="mt-3 grid gap-2 sm:grid-cols-[1.3fr_1.6fr_.8fr]">
      <StudioField label="Headline" for="e-headline"><Input id="e-headline" v-model="creative.headline" class="h-11 text-base" /></StudioField>
      <StudioField label="Subline" for="e-subline"><Input id="e-subline" v-model="creative.subline" class="h-11 text-base" /></StudioField>
      <StudioField label="Button" for="e-cta"><Input id="e-cta" v-model="creative.cta" class="h-11 text-base" /></StudioField>
    </div>

    <StudioCostPanel />

    <div class="mt-4 grid gap-2.5">
      <StudioCopyBlock
        v-if="caption"
        :title="`Caption · ${size.platform}`"
        :text="caption"
        :extra="{ label: 'Copy with hashtags', text: `${caption}\n\n${hashtags.join(' ')}` }"
      />
      <StudioCopyBlock v-if="hashtags.length" title="Hashtags" :text="hashtags.join(' ')">
        <div class="flex flex-wrap gap-x-2 gap-y-1 text-[13px] text-brand">
          <span v-for="h in hashtags" :key="h">{{ h }}</span>
        </div>
      </StudioCopyBlock>
      <StudioCopyBlock v-if="creative.description" title="Description" :text="creative.description" />
      <StudioCopyBlock v-if="creative.altText" title="Alt text" :text="creative.altText" />
      <StudioCopyBlock v-if="creative.imagePrompt" title="Image prompt" :text="creative.imagePrompt" />
    </div>
    <p class="mt-3 text-[13px] text-muted-foreground">{{ creative.rationale }}</p>
    <p v-if="creative.trendNotes" class="mt-1.5 flex gap-1.5 text-[13px] text-muted-foreground"><span class="text-brand">Trends:</span> {{ creative.trendNotes }}</p>
  </aside>
</template>
