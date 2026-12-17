<script setup lang="ts">
import { Building2Icon, ImagesIcon, PaletteIcon, PenLineIcon, RatioIcon, UsersIcon, WandSparklesIcon } from '@lucide/vue'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { Spinner } from '@/components/ui/spinner'
import { Textarea } from '@/components/ui/textarea'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'

const { form, loading, status, error, generate, angle, history } = useStudio()

const pill = 'h-9 rounded-full border border-input px-3.5 text-sm font-normal hover:border-foreground hover:bg-transparent hover:text-foreground data-[state=on]:border-foreground data-[state=on]:bg-foreground data-[state=on]:text-background'
const colorFields = [
  { key: 'base', label: 'Base' },
  { key: 'text', label: 'Text' },
  { key: 'accent', label: 'Accent' },
] as const

/** Accepts "#e63b2e", "e63b2e" or "#e3e" typed or pasted; anything else reverts to the current colour. */
function setHex(key: (typeof colorFields)[number]['key'], el: HTMLInputElement, pasted?: string) {
  const raw = (pasted ?? el.value).trim().replace(/^#/, '')
  const full = /^[0-9a-f]{3}$/i.test(raw) ? raw.split('').map(ch => ch + ch).join('') : raw
  if (/^[0-9a-f]{6}$/i.test(full)) form.value.colors[key] = `#${full.toLowerCase()}`
  el.value = form.value.colors[key]
}
const angleModel = computed({
  get: () => angle.value,
  set: (v: unknown) => { angle.value = (ANGLES.find(a => a.key === v)?.key) ?? 'auto' },
})
const angleHint = computed(() => ANGLES.find(a => a.key === angle.value)?.hint ?? '')
const goal = computed({
  get: () => form.value.goal,
  set: (v: unknown) => { form.value.goal = typeof v === 'string' ? v : '' },
})
const voice = computed({
  get: () => form.value.voice,
  set: (v: unknown) => { form.value.voice = Array.isArray(v) ? v.map(String) : [] },
})
</script>

<template>
  <form class="min-w-0" autocomplete="off" @submit.prevent="generate">
    <StudioFormSection :step="1" title="Business" :icon="Building2Icon">
      <div class="grid gap-3 sm:grid-cols-2">
        <StudioField label="Business name" for="business"><Input id="business" v-model="form.business" class="h-11 text-base" placeholder="e.g. Northwind Studio" /></StudioField>
        <StudioField label="Industry" for="industry"><Input id="industry" v-model="form.industry" class="h-11 text-base" placeholder="e.g. Specialty coffee" /></StudioField>
      </div>
      <StudioField label="What the business does" for="about"><Textarea id="about" v-model="form.about" class="text-base" rows="2" placeholder="Products, services, what makes them different" /></StudioField>
      <StudioField label="Offer or topic for this content" for="offer"><Textarea id="offer" v-model="form.offer" class="text-base" rows="2" placeholder="Launch, promotion, event, announcement…" /></StudioField>
    </StudioFormSection>

    <StudioFormSection :step="2" title="Brand" :icon="PaletteIcon">
      <StudioField label="Voice (pick any)">
        <ToggleGroup v-model="voice" type="multiple" :spacing="2" class="flex-wrap justify-start">
          <ToggleGroupItem v-for="v in VOICES" :key="v" :value="v" :class="pill">{{ v }}</ToggleGroupItem>
        </ToggleGroup>
      </StudioField>
      <div class="flex flex-wrap gap-4">
        <div v-for="c in colorFields" :key="c.key" class="flex items-center gap-2">
          <input v-model="form.colors[c.key]" type="color" :aria-label="`${c.label} colour picker`" class="size-11 shrink-0 cursor-pointer rounded-full border bg-transparent p-0.5 [&::-webkit-color-swatch]:rounded-full [&::-webkit-color-swatch]:border-0 [&::-webkit-color-swatch-wrapper]:p-0.5">
          <label class="flex flex-col text-[12px] text-muted-foreground">
            {{ c.label }}
            <input
              :value="form.colors[c.key]"
              class="w-[5.5rem] rounded-md border bg-transparent px-2 py-1 font-mono text-[13px] text-foreground uppercase outline-none focus-visible:border-ring"
              maxlength="7"
              spellcheck="false"
              placeholder="#000000"
              @change="setHex(c.key, ($event.target as HTMLInputElement))"
              @paste.prevent="setHex(c.key, ($event.target as HTMLInputElement), $event.clipboardData?.getData('text'))"
            >
          </label>
        </div>
      </div>
      <StudioField label="Brand keywords" for="keywords"><Input id="keywords" v-model="form.keywords" class="h-11 text-base" placeholder="e.g. handcrafted, warm, honest" /></StudioField>
    </StudioFormSection>

    <StudioFormSection :step="3" title="Audience & goal" :icon="UsersIcon">
      <StudioField label="Who it's for" for="audience"><Textarea id="audience" v-model="form.audience" class="text-base" rows="2" placeholder="Age, interests, what they care about" /></StudioField>
      <StudioField label="Goal">
        <ToggleGroup v-model="goal" type="single" :spacing="2" class="flex-wrap justify-start">
          <ToggleGroupItem v-for="g in GOALS" :key="g" :value="g" :class="pill">{{ g }}</ToggleGroupItem>
        </ToggleGroup>
      </StudioField>
    </StudioFormSection>

    <StudioFormSection :step="4" title="Creative requirements" :icon="PenLineIcon">
      <StudioField label="Brief" for="brief"><Textarea id="brief" v-model="form.brief" class="text-base" rows="3" placeholder="What should this piece say and feel like?" /></StudioField>
      <div class="grid gap-3 sm:grid-cols-2">
        <StudioField label="Call to action" for="cta"><Input id="cta" v-model="form.cta" class="h-11 text-base" placeholder="e.g. Book now" /></StudioField>
        <StudioField label="Language" for="language">
          <NativeSelect id="language" v-model="form.language" class="h-11 w-full text-base">
            <NativeSelectOption v-for="l in LANGUAGES" :key="l" :value="l">{{ l }}</NativeSelectOption>
          </NativeSelect>
        </StudioField>
      </div>
      <StudioField label="Avoid" for="avoid"><Input id="avoid" v-model="form.avoid" class="h-11 text-base" placeholder="Words, styles or claims to stay away from" /></StudioField>
      <StudioField label="Creative angle">
        <ToggleGroup v-model="angleModel" type="single" :spacing="2" class="flex-wrap justify-start">
          <ToggleGroupItem v-for="a in ANGLES" :key="a.key" :value="a.key" :class="pill">{{ a.name }}</ToggleGroupItem>
        </ToggleGroup>
        <p class="mt-1.5 text-[13px] text-muted-foreground">{{ angleHint }}</p>
      </StudioField>
      <StudioField label="Current trends">
        <StudioTrends />
      </StudioField>
    </StudioFormSection>

    <StudioFormSection :step="5" title="Reference photos" :icon="ImagesIcon">
      <StudioPhotoUploader />
    </StudioFormSection>

    <StudioFormSection id="sizes" :step="6" title="Sizes" :icon="RatioIcon">
      <StudioSizePicker />
    </StudioFormSection>

    <div class="flex flex-wrap items-center gap-3 border-t pt-5">
      <StudioEstimate />
      <Button type="submit" size="lg" :disabled="loading" class="h-12 rounded-full bg-brand px-6 text-base font-semibold text-brand-foreground hover:bg-brand/90">
        <Spinner v-if="loading" />
        <WandSparklesIcon v-else />
        {{ history.length ? 'Generate a new take' : 'Generate content' }}
      </Button>
      <span role="status" class="text-sm" :class="error ? 'text-destructive' : 'text-muted-foreground'">{{ error || status }}</span>
      <span v-if="history.length && !loading && !error" class="basis-full text-[13px] text-muted-foreground">The next run steers away from {{ history.length === 1 ? 'the last headline' : `the last ${history.length} headlines` }}.</span>
    </div>
  </form>
</template>
