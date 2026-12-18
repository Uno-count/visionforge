<script setup lang="ts">
import { LoaderCircleIcon, ScissorsIcon, UploadIcon, XIcon } from '@lucide/vue'
import { useDropZone } from '@vueuse/core'

const { photos, heroIndex, addFiles, removePhoto, maxPhotos, toggleCutout } = useStudio()
const zone = ref<HTMLElement>()
const input = ref<HTMLInputElement>()
const { isOverDropZone } = useDropZone(zone, { onDrop: files => files && addFiles(files) })

function onPick(e: Event) {
  const el = e.target as HTMLInputElement
  if (el.files) addFiles(el.files)
  el.value = ''
}
</script>

<template>
  <div>
    <div
      ref="zone"
      role="button"
      tabindex="0"
      aria-label="Upload reference photos"
      class="cursor-pointer rounded-[18px] border-[1.5px] border-dashed border-input p-6 text-center transition-colors hover:border-brand hover:bg-[#1d1714] focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
      :class="{ 'border-brand bg-[#1d1714]': isOverDropZone }"
      @click="input?.click()"
      @keydown.enter.space.prevent="input?.click()"
    >
      <UploadIcon class="mx-auto mb-2 size-6 text-brand" />
      <strong class="block font-semibold">Drop photos here or click to upload</strong>
      <span class="text-[13px] text-muted-foreground">Up to {{ maxPhotos }} images. Claude looks at them, and the chosen one goes into the visual. Tap the scissors to cut a product out of its background.</span>
    </div>
    <input ref="input" type="file" accept="image/png,image/jpeg,image/webp,image/gif" multiple class="sr-only" @change="onPick">

    <div v-if="photos.length" class="mt-3 grid grid-cols-[repeat(auto-fill,minmax(84px,1fr))] gap-2.5">
      <div
        v-for="(p, i) in photos" :key="p.id"
        role="button" tabindex="0"
        :aria-label="`Use photo ${i + 1} in the visual`"
        :aria-pressed="i === heroIndex"
        class="relative aspect-square cursor-pointer overflow-hidden rounded-[14px] border-2 bg-card"
        :class="i === heroIndex ? 'border-brand' : 'border-transparent'"
        @click="heroIndex = i"
        @keydown.enter="heroIndex = i"
      >
        <img v-if="p.cutoutOn && p.cutout" :src="p.cutout.src" alt="" class="size-full bg-[repeating-conic-gradient(#3a3a3a_0_25%,#2a2a2a_0_50%)] bg-[length:12px_12px] object-contain p-1">
        <img v-else :src="p.url" alt="" class="size-full object-cover">
        <button
          type="button"
          class="absolute left-1 top-1 grid size-7 place-items-center rounded-full text-white"
          :class="p.cutoutOn ? 'bg-brand' : 'bg-black/70'"
          :aria-label="p.cutoutOn ? `Use photo ${i + 1} with its background` : `Cut out the background of photo ${i + 1}`"
          :title="p.cutoutOn ? 'Background removed. Click to use the full photo.' : 'Remove the background (free, in your browser; the first time downloads about 40 MB)'"
          :disabled="p.cutting"
          @click.stop="toggleCutout(p.id)"
        >
          <LoaderCircleIcon v-if="p.cutting" class="size-4 animate-spin" />
          <ScissorsIcon v-else class="size-4" />
        </button>
        <button type="button" class="absolute right-1 top-1 grid size-7 place-items-center rounded-full bg-black/70 text-white" :aria-label="`Remove photo ${i + 1}`" @click.stop="removePhoto(p.id)">
          <XIcon class="size-4" />
        </button>
        <span v-if="i === heroIndex" class="absolute bottom-1 left-1 rounded-full bg-brand px-2 text-[11px] font-semibold text-brand-foreground">In visual</span>
      </div>
    </div>
  </div>
</template>
