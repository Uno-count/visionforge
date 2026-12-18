<script setup lang="ts">
import { PencilIcon, PlusIcon, SaveIcon, SparklesIcon, SwatchBookIcon, Trash2Icon } from '@lucide/vue'
import type { BrandStyle } from '#shared/types/creative'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { Spinner } from '@/components/ui/spinner'
import { Textarea } from '@/components/ui/textarea'

const { brandKit, brandKits, proposing, useBrandKit, newBrandKit, saveBrandKit, deleteBrandKit, proposeBrandKit } = useStudio()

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
/** A saved kit stays folded away; a new or just-proposed one opens for review. */
const editing = ref(false)
watch(proposing, (v) => { if (!v) editing.value = true })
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
    <p v-if="!brandKit" class="mt-2 text-[13px] text-muted-foreground">
      A brand kit keeps a client's posts consistent: their concept, what they want to show, and fixed colours, type and details. Pick one, start one, or let Claude propose one from the brief, photos and logo.
    </p>

    <div v-else-if="open" class="mt-4 grid gap-4">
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
          <NativeSelect v-model="brandKit.system.ctaStyle" :class="select" class="w-32">
            <NativeSelectOption v-for="b in CTA_STYLES" :key="b.key" :value="b.key">{{ b.name }}</NativeSelectOption>
          </NativeSelect>
        </label>
        <label class="grid gap-1 text-xs text-muted-foreground">Background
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
