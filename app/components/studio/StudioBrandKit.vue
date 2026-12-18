<script setup lang="ts">
import { ImagePlusIcon, PencilIcon, PlusIcon, SaveIcon, SparklesIcon, SwatchBookIcon, Trash2Icon } from '@lucide/vue'
import type { BrandStyle } from '#shared/types/creative'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { Spinner } from '@/components/ui/spinner'
import { Textarea } from '@/components/ui/textarea'
import { contrastRatio } from '#shared/utils/brand'
import { TYPEFACES } from '~/utils/canvas'

const { brandKit, brandKits, proposing, proposals, pickDirection, useBrandKit, newBrandKit, saveBrandKit, deleteBrandKit, proposeBrandKit } = useStudio()

const PALETTE_FIELDS = [
  { key: 'bg', label: 'Background' },
  { key: 'alt', label: 'Second bg' },
  { key: 'ink', label: 'Text' },
  { key: 'accent', label: 'Accent' },
] as const

const selected = computed({
  get: () => brandKit.value?.id ?? (brandKit.value ? 'draft' : ''),
  set: (v: unknown) => {
    if (v === 'draft') return
    if (v === 'new') newBrandKit()
    else useBrandKit(typeof v === 'string' && v ? v : null)
  },
})

function setNameStyle(key: keyof BrandStyle, v: unknown) {
  if (!brandKit.value) return
  const value = key === 'upper' ? v === 'true' : String(v)
  brandKit.value.system.brandStyle = { ...brandKit.value.system.brandStyle, [key]: value } as BrandStyle
}
const select = 'h-9 rounded-full text-[13px]'
const refInput = ref<HTMLInputElement>()
/** Adds posters the client likes, downscaled so they stay light. */
async function addReferences(e: Event) {
  const el = e.target as HTMLInputElement
  const kit = brandKit.value
  if (!kit || !el.files) return
  for (const file of Array.from(el.files)) {
    if ((kit.system.references ??= []).length >= 3) break
    const url = URL.createObjectURL(file)
    try {
      const img = new Image()
      img.src = url
      await img.decode()
      const s = Math.min(1, 768 / Math.max(img.naturalWidth, img.naturalHeight))
      const c = document.createElement('canvas')
      c.width = Math.max(1, Math.round(img.naturalWidth * s))
      c.height = Math.max(1, Math.round(img.naturalHeight * s))
      c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height)
      kit.system.references.push(c.toDataURL('image/jpeg', 0.85))
    }
    catch { /* not an image the browser can read */ }
    finally { URL.revokeObjectURL(url) }
  }
  el.value = ''
}
/** A saved kit stays folded away; a new or just-proposed one opens for review. */
const editing = ref(false)
const fontName = (k: string) => TYPEFACE_OPTIONS.find(t => t.key === k)?.name ?? k
function pick(i: number) { pickDirection(i); editing.value = true }
/** Readability of the kit's colours: text on both backgrounds. */
const warnings = computed(() => {
  const p = brandKit.value?.system.palette
  if (!p) return []
  const out: string[] = []
  if (contrastRatio(p.ink, p.bg) < 4.5) out.push('Text is hard to read on the background.')
  if (contrastRatio(p.ink, p.alt) < 4.5 && contrastRatio(p.bg, p.alt) < 4.5) out.push('Neither the text colour nor the background reads well on the second background.')
  if (contrastRatio(p.accent, p.bg) < 1.6) out.push('The accent barely shows on the background.')
  return out
})
watch(() => brandKit.value?.id, () => { editing.value = false })
const open = computed(() => !!brandKit.value && (!brandKit.value.id || editing.value))
</script>

<template>
  <section class="mb-2 rounded-[18px] border bg-background/40 p-4" aria-label="Brand kit">
    <div class="flex flex-wrap items-center gap-2">
      <span class="flex items-center gap-2 font-display text-[15px] font-medium"><SwatchBookIcon class="size-4 text-muted-foreground" /> Brand kit</span>
      <NativeSelect v-model="selected" aria-label="Brand kit" class="h-9 w-56 rounded-full text-[13px]">
        <NativeSelectOption value="">No kit (Claude designs freely)</NativeSelectOption>
        <NativeSelectOption v-for="k in brandKits" :key="k.id" :value="k.id">{{ k.name }}</NativeSelectOption>
        <NativeSelectOption v-if="brandKit && !brandKit.id" value="draft">{{ brandKit.name }} (not saved)</NativeSelectOption>
        <NativeSelectOption value="new">+ New kit from this brief</NativeSelectOption>
      </NativeSelect>
      <Button type="button" variant="outline" class="h-9 rounded-full" :disabled="proposing" title="Claude reads the brief, photos and logo and proposes a brand system (about $0.03)" @click="proposeBrandKit">
        <Spinner v-if="proposing" /><SparklesIcon v-else /> {{ brandKit ? 'Re-propose' : 'Let Claude propose' }}
      </Button>
      <Button v-if="brandKit?.id" type="button" variant="ghost" class="h-9 rounded-full" @click="editing = !editing"><PencilIcon /> {{ editing ? 'Hide kit' : 'Edit kit' }}</Button>
      <span v-if="brandKit && !open" class="flex items-center gap-1" aria-hidden="true">
        <span v-for="c in Object.values(brandKit.system.palette)" :key="c" class="size-4 rounded-full border" :style="{ background: c }" />
      </span>
    </div>
    <div v-if="proposals.length" class="mt-4 grid gap-3 sm:grid-cols-3">
      <button v-for="(d, i) in proposals" :key="i" type="button" class="grid gap-2 rounded-[14px] border p-3 text-left hover:border-foreground" @click="pick(i)">
        <span class="flex overflow-hidden rounded-[10px] border">
          <span class="flex h-20 flex-1 items-end p-2" :style="{ background: d.system.palette.bg, color: d.system.palette.ink }">
            <span class="text-[20px] leading-none" :style="{ fontFamily: `'${TYPEFACES[d.system.typeface]?.family}'`, fontWeight: TYPEFACES[d.system.typeface]?.weight }">{{ d.system.headlineCase === 'upper' ? 'AA' : 'Aa' }}</span>
          </span>
          <span class="w-8" :style="{ background: d.system.palette.alt }" />
          <span class="w-4" :style="{ background: d.system.palette.accent }" />
        </span>
        <span class="text-sm font-medium">{{ d.name }}</span>
        <span class="text-[12px] text-muted-foreground">{{ fontName(d.system.typeface) }} · {{ d.system.style === 'vibrant' ? 'vibrant' : d.system.background === 'flat' ? 'flat colour' : 'illustrated' }}</span>
        <span class="line-clamp-3 text-[12px] text-muted-foreground">{{ d.system.concept }}</span>
      </button>
      <p class="text-[12px] text-muted-foreground sm:col-span-3">Pick a direction to use and edit it.</p>
    </div>
    <p v-if="!brandKit && !proposals.length" class="mt-2 text-[13px] text-muted-foreground">
      A brand kit keeps a client's posts consistent: their concept, what they want to show, and fixed colours, type and details. Pick one, start one, or let Claude propose one from the brief, photos and logo.
    </p>

    <div v-if="brandKit && open" class="mt-4 grid gap-4">
      <StudioField label="Kit name" for="kit-name"><Input id="kit-name" v-model="brandKit.name" class="h-10" /></StudioField>
      <StudioField label="Concept: what the brand stands for and the world its posts live in" for="kit-concept">
        <Textarea id="kit-concept" v-model="brandKit.system.concept" rows="2" placeholder="e.g. Modern Saudi coffee culture, warm and social, made for sharing" />
      </StudioField>
      <StudioField label="What they want in their content" for="kit-wants">
        <Textarea id="kit-wants" v-model="brandKit.system.contentWants" rows="2" placeholder="e.g. Product shots held in hand, new flavours, cafe moments; no discounts or stock imagery" />
      </StudioField>

      <div>
        <p class="mb-2 text-[13px] text-muted-foreground">Colours (every post uses only these)</p>
        <div class="flex flex-wrap gap-4">
          <StudioColorInput v-for="c in PALETTE_FIELDS" :key="c.key" v-model="brandKit.system.palette[c.key]" :label="c.label" size="sm" />
        </div>
      </div>

      <p v-for="w in warnings" :key="w" class="-mt-2 text-[12px] text-destructive">{{ w }}</p>
      <StudioField label="Brand guidelines: photography, layout and details, one rule per line" for="kit-notes">
        <Textarea id="kit-notes" v-model="brandKit.system.designNotes" rows="3" placeholder="e.g. Product held in hand on the flat background&#10;Headline top left, product bottom right&#10;One small pill tag per post, never stickers" />
      </StudioField>

      <div class="flex flex-wrap items-end gap-3">
        <label class="grid gap-1 text-xs text-muted-foreground">Style
          <NativeSelect v-model="brandKit.system.style" :class="select" class="w-64">
            <NativeSelectOption value="editorial">Editorial: flat, calm, premium</NativeSelectOption>
            <NativeSelectOption value="vibrant">Vibrant: gradient, props, bold poster</NativeSelectOption>
          </NativeSelect>
        </label>
      </div>
      <div>
        <p class="mb-2 text-[13px] text-muted-foreground">Style references: up to 3 posters with the vibe you want (Claude matches their look, about $0.003 each per post)</p>
        <div class="flex flex-wrap gap-2">
          <div v-for="(r, i) in brandKit.system.references ?? []" :key="i" class="relative size-20 overflow-hidden rounded-xl border">
            <img :src="r" alt="" class="size-full object-cover">
            <button type="button" class="absolute right-1 top-1 rounded-full bg-black/70 px-1.5 text-xs text-white" :aria-label="`Remove reference ${i + 1}`" @click="brandKit.system.references.splice(i, 1)">×</button>
          </div>
          <button v-if="(brandKit.system.references ?? []).length < 3" type="button" class="grid size-20 place-items-center rounded-xl border border-dashed text-muted-foreground hover:border-foreground" aria-label="Add style references" @click="refInput?.click()">
            <ImagePlusIcon class="size-5" />
          </button>
          <input ref="refInput" type="file" accept="image/png,image/jpeg,image/webp,image/avif" multiple class="sr-only" @change="addReferences">
        </div>
      </div>

      <div class="flex flex-wrap items-end gap-3">
        <label class="grid gap-1 text-xs text-muted-foreground">Headline font
          <NativeSelect v-model="brandKit.system.typeface" :class="select" class="w-56">
            <NativeSelectOption v-for="t in TYPEFACE_OPTIONS" :key="t.key" :value="t.key">{{ t.name }}</NativeSelectOption>
          </NativeSelect>
        </label>
        <label class="grid gap-1 text-xs text-muted-foreground">Headline case
          <NativeSelect v-model="brandKit.system.headlineCase" :class="select" class="w-36">
            <NativeSelectOption v-for="c in HEADLINE_CASES" :key="c.key" :value="c.key">{{ c.name }}</NativeSelectOption>
          </NativeSelect>
        </label>
        <label class="grid gap-1 text-xs text-muted-foreground">Button
          <NativeSelect v-model="brandKit.system.ctaStyle" :class="select" class="w-40">
            <NativeSelectOption value="auto">Let Claude decide</NativeSelectOption>
            <NativeSelectOption v-for="b in CTA_STYLES" :key="b.key" :value="b.key">{{ b.name }}</NativeSelectOption>
          </NativeSelect>
        </label>
        <label v-if="brandKit.system.style !== 'vibrant'" class="grid gap-1 text-xs text-muted-foreground">Background
          <NativeSelect v-model="brandKit.system.background" :class="select" class="w-36">
            <NativeSelectOption value="flat">Flat colour</NativeSelectOption>
            <NativeSelectOption value="illustrated">Illustrated</NativeSelectOption>
          </NativeSelect>
        </label>
      </div>

      <div class="flex flex-wrap items-end gap-3">
        <span class="w-full text-[13px] text-muted-foreground">Business name (used when there's no logo)</span>
        <label v-for="f in NAME_FIELDS" :key="f.key" class="grid gap-1 text-xs text-muted-foreground">{{ f.label }}
          <NativeSelect :model-value="String(brandKit.system.brandStyle[f.key])" :class="select" class="w-28" @update:model-value="setNameStyle(f.key, $event)">
            <NativeSelectOption v-for="o in f.options" :key="String(o.value)" :value="String(o.value)">{{ o.name }}</NativeSelectOption>
          </NativeSelect>
        </label>
      </div>

      <div class="flex flex-wrap gap-2">
        <Button type="button" class="h-9 rounded-full" @click="saveBrandKit"><SaveIcon /> Save kit</Button>
        <Button type="button" variant="outline" class="h-9 rounded-full" @click="newBrandKit"><PlusIcon /> New kit</Button>
        <Button type="button" variant="ghost" class="h-9 rounded-full text-muted-foreground" @click="deleteBrandKit"><Trash2Icon /> {{ brandKit.id ? 'Delete kit' : 'Discard' }}</Button>
      </div>
      <p class="text-[12px] text-muted-foreground">Saving also keeps the client details from the brief (name, about, voice, audience, logo), so picking this kit later fills them in.</p>
    </div>
  </section>
</template>
