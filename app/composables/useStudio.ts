import { createGlobalState, useLocalStorage, watchDebounced } from '@vueuse/core'
import { computed, ref, shallowRef, watch } from 'vue'
import type { ClientContext, Creative, EstimateResponse, GenerateRequest, GenerateResponse, LayoutKey } from '#shared/types/creative'
import type { AngleKey } from '#shared/utils/sizes'
import type { TrendsResponse } from '#shared/types/hashtags'
import type { Backdrop } from '~/utils/canvas'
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
  const backdrop = ref<Backdrop>(SAMPLE_CREATIVE.backdrop)
  /** Claude's background illustration for the current creative, loaded as an image. */
  const illustration = shallowRef<HTMLImageElement | null>(null)
  if (import.meta.client) {
    watch(() => creative.value.backgroundSvg, async (svg) => {
      illustration.value = svg ? await loadSvgImage(svg) : null
      if (!illustration.value && backdrop.value === 'illustration') backdrop.value = creative.value.backdrop
    }, { immediate: true })
  }
  /** The idea to build the next creative around. */
  const angle = ref<AngleKey>('auto')
  /** Headlines already generated for this client in this session, so the next run goes somewhere new. */
  const history = ref<string[]>([])
  /** Trend inputs: top posts for chosen hashtags (free), and live web research by Claude (paid). */
  const useTrendPosts = ref(false)
  const trendData = ref<TrendsResponse | null>(null)
  const trendsLoading = ref(false)
  const trendsError = ref('')
  const webSearch = useLocalStorage('visionforge:web-search', false)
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
    backdrop.value = nextBackdrop(backdrop.value, !!illustration.value)
    const keys: LayoutKey[] = ['overlay', 'split', 'frame', 'poster']
    layout.value = keys[(keys.indexOf(layout.value) + 1) % keys.length]!
    if (photos.value.length > 1) heroIndex.value = (heroIndex.value + 1) % photos.value.length
  }

  async function waitForImages() {
    await Promise.all(photos.value.map(p => p.img.decode().catch(() => undefined)))
  }

  async function requestBody(): Promise<GenerateRequest> {
    await waitForImages()
    const images: GenerateRequest['images'] = photos.value
      .filter(p => p.img.naturalWidth)
      .map(p => ({ mediaType: 'image/jpeg', data: imageToBase64(p.img) }))
    return {
      context: form.value,
      images,
      direction: { angle: angle.value, avoid: history.value.slice(-8) },
      trends: { signals: useTrendPosts.value ? (trendData.value?.summary ?? '') : '', webSearch: webSearch.value },
    }
  }

  /** Hashtags to look up trends for: the current creative's first tags, else the brand keywords. */
  function suggestedSeeds(): string[] {
    const fromCreative = isSample.value ? [] : creative.value.hashtags
    const fromKeywords = form.value.keywords.split(',')
    return [...new Set([...fromCreative, ...fromKeywords].map(normalizeTag).filter(t => t.length > 2))].slice(0, 3)
  }

  async function fetchTrends(seeds: string[]) {
    trendsLoading.value = true
    trendsError.value = ''
    try {
      trendData.value = await $fetch<TrendsResponse>('/api/trends', { method: 'POST', body: { seeds } })
      if (!trendData.value.available) trendsError.value = 'Trend lookups are off. Start hashtag-service and set NUXT_HASHTAG_SERVICE_URL.'
      else if (!trendData.value.posts.length) trendsError.value = trendData.value.errors[0] ?? 'No posts found for these hashtags.'
    }
    catch (e) {
      trendsError.value = errorText(e, 'Could not load trends.')
    }
    finally {
      trendsLoading.value = false
    }
  }

  const errorText = (e: unknown, fallback: string) => {
    const err = e as { statusMessage?: string, data?: { statusMessage?: string }, message?: string }
    return err.data?.statusMessage || err.statusMessage || err.message || fallback
  }

  // Estimate before spending: token counting is free, so it refreshes as the brief changes.
  const estimate = ref<EstimateResponse | null>(null)
  const estimating = ref(false)
  const estimateError = ref('')
  let estimateSeq = 0

  async function refreshEstimate() {
    const c = form.value
    if (!c.business.trim() && !c.about.trim()) {
      estimate.value = null
      return
    }
    const seq = ++estimateSeq
    estimating.value = true
    try {
      const res = await $fetch<EstimateResponse>('/api/estimate', { method: 'POST', body: await requestBody() })
      if (seq === estimateSeq) {
        estimate.value = res
        estimateError.value = ''
      }
    }
    catch (e) {
      if (seq === estimateSeq) estimateError.value = errorText(e, 'Could not estimate the cost.')
    }
    finally {
      if (seq === estimateSeq) estimating.value = false
    }
  }

  if (import.meta.client)
    watchDebounced([form, photos, angle, history, useTrendPosts, trendData, webSearch], refreshEstimate, { deep: true, debounce: 1200 })

  // A different client starts a fresh history.
  watch(() => form.value.business.trim().toLowerCase(), () => { history.value = [] })

  async function generate() {
    error.value = ''
    const c = form.value
    if (!c.business.trim() && !c.about.trim()) {
      error.value = 'Add at least the business name or what it does.'
      return
    }
    loading.value = true
    try {
      const body = await requestBody()
      status.value = body.images.length ? 'Reading your photos and writing the creative…' : 'Writing the creative…'

      const { creative: result } = await $fetch<GenerateResponse>('/api/generate', { method: 'POST', body })

      creative.value = result
      isSample.value = false
      layout.value = result.layout
      backdrop.value = result.backgroundSvg ? 'illustration' : result.backdrop
      history.value = [...history.value, result.headline].slice(-8)
      seed.value = hashString(result.headline)
      if (result.photoIndex !== null && result.photoIndex >= 0 && result.photoIndex < photos.value.length)
        heroIndex.value = result.photoIndex
      if (!c.sizes.includes(activeSize.value)) activeSize.value = c.sizes[0]!
      status.value = 'Done. Switch sizes and layouts in the preview.'
    }
    catch (e: unknown) {
      error.value = errorText(e, 'Generation failed.')
      status.value = ''
    }
    finally {
      loading.value = false
      // The server records every attempt (failed and refused ones too): reload the totals.
      await spend.refresh()
    }
  }

  return {
    form, photos, heroIndex, heroPhoto, creative, isSample, layout, backdrop, illustration, angle, history, activeSize, seed,
    useTrendPosts, trendData, trendsLoading, trendsError, webSearch, suggestedSeeds, fetchTrends,
    loading, status, error, orderedSizes, maxPhotos: MAX_PHOTOS,
    estimate, estimating, estimateError, refreshEstimate,
    addFiles, removePhoto, toggleSize, loadSample, clearForm, nextVariation, generate,
  }
})
