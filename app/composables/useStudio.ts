import { createGlobalState, useLocalStorage } from '@vueuse/core'
import { computed, ref, shallowRef } from 'vue'
import type { ClientContext, Creative, GenerateRequest, GenerateResponse, LayoutKey } from '#shared/types/creative'
import type { GenerationUsage } from '#shared/utils/pricing'
import { SOCIAL_SIZES } from '#shared/utils/sizes'

export interface Photo {
  id: string
  name: string
  url: string
  img: HTMLImageElement
}

const MAX_PHOTOS = 6

export const useStudio = createGlobalState(() => {
  const spend = useSpend()
  const form = useLocalStorage<ClientContext>('visionforge:form:v1', structuredClone(SAMPLE_CONTEXT), {
    initOnMounted: true,
    mergeDefaults: true,
  })
  const photos = shallowRef<Photo[]>([])
  const heroIndex = ref(0)
  const creative = ref<Creative>(structuredClone(SAMPLE_CREATIVE))
  const isSample = ref(true)
  const layout = ref<LayoutKey>(SAMPLE_CREATIVE.layout)
  const activeSize = ref(form.value.sizes[0] ?? 'ig-square')
  const seed = ref(hashString(SAMPLE_CREATIVE.headline))
  const loading = ref(false)
  const status = ref('')
  const error = ref('')

  const heroPhoto = computed(() => photos.value[heroIndex.value]?.img ?? null)
  const orderedSizes = computed(() => SOCIAL_SIZES.filter(s => form.value.sizes.includes(s.key)))

  function addFiles(files: FileList | File[]) {
    const next = [...photos.value]
    for (const file of Array.from(files)) {
      if (!file.type.startsWith('image/') || next.length >= MAX_PHOTOS) continue
      const url = URL.createObjectURL(file)
      const img = new Image()
      img.src = url
      next.push({ id: crypto.randomUUID(), name: file.name, url, img })
    }
    photos.value = next
  }

  function removePhoto(id: string) {
    const p = photos.value.find(x => x.id === id)
    if (p) URL.revokeObjectURL(p.url)
    photos.value = photos.value.filter(x => x.id !== id)
    if (heroIndex.value >= photos.value.length) heroIndex.value = 0
  }

  function toggleSize(key: string) {
    const has = form.value.sizes.includes(key)
    if (has && form.value.sizes.length === 1) return
    form.value.sizes = has
      ? form.value.sizes.filter(k => k !== key)
      : SOCIAL_SIZES.map(s => s.key).filter(k => k === key || form.value.sizes.includes(k))
    if (!form.value.sizes.includes(activeSize.value)) activeSize.value = form.value.sizes[0]!
  }

  function loadSample() {
    form.value = structuredClone(SAMPLE_CONTEXT)
  }
  function clearForm() {
    form.value = { ...structuredClone(EMPTY_CONTEXT), sizes: form.value.sizes }
  }

  function nextVariation() {
    seed.value = (seed.value * 7919 + 17) >>> 0
    const keys: LayoutKey[] = ['overlay', 'split', 'frame', 'poster']
    layout.value = keys[(keys.indexOf(layout.value) + 1) % keys.length]!
    if (photos.value.length > 1) heroIndex.value = (heroIndex.value + 1) % photos.value.length
  }

  async function waitForImages() {
    await Promise.all(photos.value.map(p => p.img.decode().catch(() => undefined)))
  }

  async function generate() {
    error.value = ''
    const c = form.value
    if (!c.business.trim() && !c.about.trim()) {
      error.value = 'Add at least the business name or what it does.'
      return
    }
    loading.value = true
    try {
      await waitForImages()
      const images: GenerateRequest['images'] = photos.value
        .filter(p => p.img.naturalWidth)
        .map(p => ({ mediaType: 'image/jpeg', data: imageToBase64(p.img) }))
      status.value = images.length ? 'Reading your photos and writing the creative…' : 'Writing the creative…'

      const { creative: result, usage } = await $fetch<GenerateResponse>('/api/generate', {
        method: 'POST',
        body: { context: c, images } satisfies GenerateRequest,
      })
      spend.record(c.business, usage)

      creative.value = result
      isSample.value = false
      layout.value = result.layout
      seed.value = hashString(result.headline)
      if (result.photoIndex !== null && result.photoIndex >= 0 && result.photoIndex < photos.value.length)
        heroIndex.value = result.photoIndex
      if (!c.sizes.includes(activeSize.value)) activeSize.value = c.sizes[0]!
      status.value = 'Done. Switch sizes and layouts in the preview.'
    }
    catch (e: unknown) {
      const err = e as { statusMessage?: string, data?: { statusMessage?: string, data?: { usage?: GenerationUsage } }, message?: string }
      // A refused or cut-off answer is still billed: keep its cost in the log.
      const usage = err.data?.data?.usage
      if (usage) spend.record(c.business, usage)
      error.value = err.data?.statusMessage || err.statusMessage || err.message || 'Generation failed.'
      status.value = ''
    }
    finally {
      loading.value = false
    }
  }

  return {
    form, photos, heroIndex, heroPhoto, creative, isSample, layout, activeSize, seed,
    loading, status, error, orderedSizes, maxPhotos: MAX_PHOTOS,
    addFiles, removePhoto, toggleSize, loadSample, clearForm, nextVariation, generate,
  }
})
