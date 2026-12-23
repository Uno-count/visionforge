<script setup lang="ts">
import { ImagesIcon, LayoutTemplateIcon, RatioIcon, SlidersHorizontalIcon, WandSparklesIcon } from '@lucide/vue'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { Spinner } from '@/components/ui/spinner'
import { Textarea } from '@/components/ui/textarea'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'

const { form, loading, status, error, generate, angle, history, brandKit } = useStudio()
const EXAMPLES = ['Launch this product', 'Promote our service', 'Book a free consultation', 'Meet the team', 'Before and after', 'Event recap', 'Christmas post']

const pill = 'h-9 rounded-full border border-input px-3.5 text-sm font-normal hover:border-foreground hover:bg-transparent hover:text-foreground data-[state=on]:border-foreground data-[state=on]:bg-foreground data-[state=on]:text-background'

const angleModel = computed({
  get: () => angle.value,
  set: (v: unknown) => { angle.value = (ANGLES.find(a => a.key === v)?.key) ?? 'auto' },
})
const angleHint = computed(() => ANGLES.find(a => a.key === angle.value)?.hint ?? '')
</script>

<template>
  <!-- Only the Generate button starts a (paid) run: Enter in a field or another button never submits. -->
  <form class="min-w-0" autocomplete="off" @submit.prevent>
    <StudioBrandKit />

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

    <StudioFormSection :step="2" title="Inspiration (optional)" :icon="LayoutTemplateIcon">
      <StudioInspirationGallery />
    </StudioFormSection>

    <StudioFormSection id="sizes" :step="3" title="Sizes" :icon="RatioIcon">
      <StudioSizePicker />
    </StudioFormSection>

    <details class="group border-t py-4">
      <summary class="flex cursor-pointer list-none items-center gap-2.5 text-[14px] text-muted-foreground hover:text-foreground">
        <SlidersHorizontalIcon class="size-4" /> More options
        <span class="text-[12px]">(language, words to avoid, angle, trends{{ brandKit ? '' : ', logo, about the business' }})</span>
      </summary>
      <div class="mt-4 grid gap-4">
        <template v-if="!brandKit">
          <StudioLogoInput v-model="form.logo" />
          <StudioField label="What the business does (optional)" for="about"><Textarea id="about" v-model="form.about" class="text-base" rows="2" placeholder="Products, services, what makes them different" /></StudioField>
        </template>
        <div class="grid gap-3 sm:grid-cols-2">
          <StudioField label="Language" for="language">
            <NativeSelect id="language" v-model="form.language" class="h-11 w-full text-base">
              <NativeSelectOption v-for="l in LANGUAGES" :key="l" :value="l">{{ l }}</NativeSelectOption>
            </NativeSelect>
          </StudioField>
          <StudioField label="Avoid" for="avoid"><Input id="avoid" v-model="form.avoid" class="h-11 text-base" placeholder="Words, styles or claims to stay away from" /></StudioField>
        </div>
        <StudioField label="Creative angle">
          <ToggleGroup v-model="angleModel" type="single" :spacing="2" class="flex-wrap justify-start">
            <ToggleGroupItem v-for="a in ANGLES" :key="a.key" :value="a.key" :class="pill">{{ a.name }}</ToggleGroupItem>
          </ToggleGroup>
          <p class="mt-1.5 text-[13px] text-muted-foreground">{{ angleHint }}</p>
        </StudioField>
        <StudioField label="Current trends">
          <StudioTrends />
        </StudioField>
      </div>
    </details>

    <div class="flex flex-wrap items-center gap-3 border-t pt-5">
      <StudioEstimate />
      <Button type="button" size="lg" :disabled="loading" @click="generate" class="h-12 rounded-full bg-brand px-6 text-base font-semibold text-brand-foreground hover:bg-brand/90">
        <Spinner v-if="loading" />
        <WandSparklesIcon v-else />
        {{ history.length ? 'Generate a new take' : 'Generate content' }}
      </Button>
      <span role="status" class="text-sm" :class="error ? 'text-destructive' : 'text-muted-foreground'">{{ error || status }}</span>
      <span v-if="history.length && !loading && !error" class="basis-full text-[13px] text-muted-foreground">The next run steers away from {{ history.length === 1 ? 'the last headline' : `the last ${history.length} headlines` }}.</span>
    </div>
  </form>
</template>
