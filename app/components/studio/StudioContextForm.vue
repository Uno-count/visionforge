<script setup lang="ts">
import { Building2Icon, ImagesIcon, PaletteIcon, PenLineIcon, RatioIcon, UsersIcon, WandSparklesIcon } from '@lucide/vue'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { Spinner } from '@/components/ui/spinner'
import { Textarea } from '@/components/ui/textarea'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'

const { form, loading, status, error, generate, angle, history, brandKit, mode } = useStudio()
const modeModel = computed({
  get: () => mode.value,
  set: (v: unknown) => { if (v === 'quick' || v === 'detailed') mode.value = v },
})
const EXAMPLES = ['Launch this product', 'Promote our service', 'Book a free consultation', 'Meet the team', 'Before and after', 'Event recap', 'Christmas post']

const pill = 'h-9 rounded-full border border-input px-3.5 text-sm font-normal hover:border-foreground hover:bg-transparent hover:text-foreground data-[state=on]:border-foreground data-[state=on]:bg-foreground data-[state=on]:text-background'
const colorFields = [
  { key: 'base', label: 'Base' },
  { key: 'text', label: 'Text' },
  { key: 'accent', label: 'Accent' },
] as const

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
    <div class="mb-4 flex flex-wrap items-center gap-3">
      <ToggleGroup v-model="modeModel" type="single" :spacing="2" class="justify-start" aria-label="Brief mode">
        <ToggleGroupItem value="quick" :class="pill">Quick</ToggleGroupItem>
        <ToggleGroupItem value="detailed" :class="pill">Detailed brief</ToggleGroupItem>
      </ToggleGroup>
      <span class="text-[13px] text-muted-foreground">{{ mode === 'quick' ? 'Say what you want; Claude works out the rest.' : 'Every detail, for full control.' }}</span>
    </div>
    <StudioBrandKit />

    <template v-if="mode === 'quick'">
      <div class="grid gap-4 border-t py-6">
        <StudioField v-if="!brandKit" label="Business name" for="q-business"><Input id="q-business" v-model="form.business" class="h-11 text-base" placeholder="e.g. Qahwa House" /></StudioField>
        <StudioField label="What do you want to post?" for="q-brief">
          <Textarea id="q-brief" v-model="form.brief" class="text-base" rows="3" placeholder="e.g. Launch this product, out this Friday. Or: promote our home cleaning service, book now." />
        </StudioField>
        <div class="flex flex-wrap gap-2">
          <Button v-for="ex in EXAMPLES" :key="ex" type="button" variant="outline" class="h-8 rounded-full text-[13px] font-normal" @click="form.brief = ex">{{ ex }}</Button>
        </div>
      </div>
      <StudioFormSection :step="1" title="Photos (product, people, place or your work)" :icon="ImagesIcon">
        <StudioPhotoUploader />
      </StudioFormSection>
      <StudioFormSection id="sizes" :step="2" title="Sizes" :icon="RatioIcon">
        <StudioSizePicker />
      </StudioFormSection>
    </template>

    <template v-else>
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
      <StudioLogoInput v-model="form.logo" />
      <p v-if="brandKit" class="text-[13px] text-muted-foreground">Colours, type and details come from the brand kit above.</p>
      <div v-else class="grid gap-3">
        <label class="flex cursor-pointer items-start gap-3">
          <input v-model="form.brandColors" type="checkbox" class="mt-1 size-4 accent-[var(--color-brand)]">
          <span>
            <span class="text-sm font-medium">Use fixed brand colours</span>
            <span class="block text-[13px] text-muted-foreground">{{ form.brandColors ? 'Claude builds the palette from these and makes sure it works with your photos.' : 'Off: Claude picks the colours from your photos and the content. You can edit them after generating.' }}</span>
          </span>
        </label>
        <div v-if="form.brandColors" class="flex flex-wrap gap-4 pl-7">
          <StudioColorInput v-for="c in colorFields" :key="c.key" v-model="form.colors[c.key]" :label="c.label" />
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
    </template>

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
