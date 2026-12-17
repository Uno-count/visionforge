<script setup lang="ts">
import { ImageUpIcon, XIcon } from '@lucide/vue'
import { toast } from 'vue-sonner'
import { Button } from '@/components/ui/button'

/** The logo as a data URL ('' for none). */
const logo = defineModel<string>({ required: true })
const input = ref<HTMLInputElement>()
const dragging = ref(false)

/** Downscales to at most 600px and keeps transparency (PNG), so it stays small enough to save with the form. */
async function read(file: File | undefined) {
  if (!file) return
  if (!/^image\/(png|jpeg|webp|svg\+xml)$/.test(file.type)) return toast.error('Use a PNG, JPG, WebP or SVG logo')
  const url = URL.createObjectURL(file)
  try {
    const img = new Image()
    img.src = url
    await img.decode()
    const w0 = img.naturalWidth || 600
    const h0 = img.naturalHeight || 600
    const s = Math.min(1, 600 / Math.max(w0, h0))
    const c = document.createElement('canvas')
    c.width = Math.max(1, Math.round(w0 * s))
    c.height = Math.max(1, Math.round(h0 * s))
    c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height)
    let data = c.toDataURL('image/png')
    if (data.length > 1_400_000) data = c.toDataURL('image/webp', 0.9)
    logo.value = data
  }
  catch {
    toast.error('Could not read that image')
  }
  finally {
    URL.revokeObjectURL(url)
  }
}

function onDrop(e: DragEvent) {
  dragging.value = false
  read(e.dataTransfer?.files[0])
}
</script>

<template>
  <div class="flex items-center gap-3">
    <button
      type="button"
      class="relative grid size-20 flex-none place-items-center overflow-hidden rounded-2xl border border-dashed bg-[repeating-conic-gradient(#2a2a2e_0%_25%,#1f1f22_0%_50%)] bg-[length:14px_14px] transition hover:border-foreground"
      :class="{ 'border-foreground': dragging }"
      aria-label="Upload logo"
      @click="input?.click()"
      @dragover.prevent="dragging = true"
      @dragleave="dragging = false"
      @drop.prevent="onDrop"
    >
      <img v-if="logo" :src="logo" alt="Logo" class="max-h-[85%] max-w-[85%] object-contain">
      <ImageUpIcon v-else class="size-6 text-muted-foreground" />
    </button>
    <div class="grid gap-1 text-[13px]">
      <span class="font-medium text-foreground">Logo <span class="font-normal text-muted-foreground">(optional)</span></span>
      <span class="text-muted-foreground">{{ logo ? 'Shown on the creative instead of the name. Claude also takes colour cues from it.' : 'PNG with a transparent background works best. Drop it here or click.' }}</span>
      <div class="flex gap-2">
        <Button variant="outline" size="sm" class="h-8 rounded-full" @click="input?.click()">{{ logo ? 'Replace' : 'Upload' }}</Button>
        <Button v-if="logo" variant="ghost" size="sm" class="h-8 rounded-full" @click="logo = ''"><XIcon /> Remove</Button>
      </div>
    </div>
    <input ref="input" type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" class="hidden" @change="read(($event.target as HTMLInputElement).files?.[0]); ($event.target as HTMLInputElement).value = ''">
  </div>
</template>
