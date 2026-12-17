import { createGlobalState, useLocalStorage, watchDebounced } from '@vueuse/core'
import { computed, nextTick, ref, shallowRef, watch } from 'vue'
import { toast } from 'vue-sonner'
import type { ClientContext, Creative, EstimateResponse, GenerateRequest, GenerateResponse, LayoutKey } from '#shared/types/creative'
import type { SavedCreative, SavedCreativeInput, SavedCreativeSummary } from '#shared/types/history'
import type { PhotoRequest, PhotoResponse, PhotoStatus } from '#shared/types/photo'
import { PHOTO_ASPECTS } from '#shared/types/photo'
import { aspectOf } from '#shared/utils/sizes'
import type { AngleKey } from '#shared/utils/sizes'
import type { Backdrop } from '~/utils/canvas'
import { SOCIAL_SIZES } from '#shared/utils/sizes'

export interface Photo {
  id: string
  name: string
  url: string
  img: HTMLImageElement
  /** Made by the image model from Claude's prompt. */
  ai?: boolean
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
  const layout = ref<LayoutKey>(SAMPLE_CREATIVE.designs.length ? 'design-0' : SAMPLE_CREATIVE.layout)
  /** "bg-0" is Claude's main illustration, "bg-1"/"bg-2" its alternatives, "plain" the background colour; older entries may hold a pattern name. */
  const backdrop = ref<string>(SAMPLE_CREATIVE.backgroundSvg ? 'bg-0' : SAMPLE_CREATIVE.backdrop)
  /** The palette Claude chose, so edits in the preview can be reset. */
  const originalPalette = ref({ ...SAMPLE_CREATIVE.palette })

  /** Claude's backgrounds for the current creative. */
  const backgrounds = computed(() => {
    const c = creative.value
    const list = [{ key: 'bg-0', name: c.backgroundName || 'Illustration', svg: c.backgroundSvg }, ...(c.altBackgrounds ?? []).map((b, i) => ({ key: `bg-${i + 1}`, name: b.name || `Background ${i + 2}`, svg: b.svg }))]
    return list.filter(b => b.svg)
  })
  /** Claude's designs for the current creative. */
  const designs = computed(() => (creative.value.designs ?? []).map((d, i) => ({ key: `design-${i}` as LayoutKey, name: d.name })))

  /** The backgrounds, loaded as images. They use Claude's palette; recolour them when the palette is edited. */
  const backgroundImages = shallowRef<Record<string, HTMLImageElement | null>>({})
  if (import.meta.client) {
    watchDebounced([() => backgrounds.value.map(b => b.svg).join('\u0000'), () => ({ ...creative.value.palette })], async () => {
      const entries = await Promise.all(backgrounds.value.map(async b => [b.key, await loadSvgImage(recolorSvg(b.svg, originalPalette.value, creative.value.palette))] as const))
      backgroundImages.value = Object.fromEntries(entries)
      if (backdrop.value.startsWith('bg-') && !backgroundImages.value[backdrop.value])
        backdrop.value = backgroundImages.value['bg-0'] ? 'bg-0' : creative.value.backdrop
    }, { immediate: true, debounce: 80 })
  }
  /** The background image being shown, if any. */
  const illustration = computed(() => backgroundImages.value[backdrop.value] ?? null)

  /** The client's logo, loaded from the form. */
  const logoImage = shallowRef<HTMLImageElement | null>(null)
  if (import.meta.client) {
    watch(() => form.value.logo, async (src) => {
      if (!src) { logoImage.value = null; return }
      const img = new Image()
      img.src = src
      await img.decode().catch(() => undefined)
      if (form.value.logo === src) logoImage.value = img.naturalWidth ? img : null
    }, { immediate: true })
  }
  /** The idea to build the next creative around. */
  const angle = ref<AngleKey>('auto')
  /** Headlines already generated for this client in this session, so the next run goes somewhere new. */
  const history = ref<string[]>([])
  /** Live trend research: Claude searches the web before writing (paid per search). */
  const webSearch = useLocalStorage('visionforge:web-search', false)
  const activeSize = ref(form.value.sizes[0] ?? 'ig-square')
  const seed = ref(hashString(SAMPLE_CREATIVE.headline))
  const loading = ref(false)
  /** The history entry the preview is showing (null for the sample). Edits save to it. */
  const savedId = ref<string | null>(null)
  /** The brief and cost of the creative in the preview, as it was generated. */
  const savedContext = ref<ClientContext | null>(null)
  const savedUsage = ref<SavedCreativeInput['usage']>(null)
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
    const bgKeys = backgrounds.value.length ? [...backgrounds.value.map(b => b.key), 'plain'] : null
    backdrop.value = bgKeys ? bgKeys[(bgKeys.indexOf(backdrop.value) + 1) % bgKeys.length]! : nextBackdrop(backdrop.value as Backdrop, false)
    const keys: LayoutKey[] = designs.value.length ? designs.value.map(d => d.key) : ['overlay', 'split', 'frame', 'poster']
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
      trends: { webSearch: webSearch.value },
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
    watchDebounced([form, photos, angle, history, webSearch], refreshEstimate, { deep: true, debounce: 1200 })

  // A different client starts a fresh history.
  watch(() => form.value.business.trim().toLowerCase(), () => { history.value = [] })

  /** What the canvas draws behind everything for the current choice. */
  function renderBackdrop(img: HTMLImageElement | null): Backdrop {
    if (img) return 'illustration'
    if (backdrop.value === 'plain') return 'plain'
    return backdrop.value.startsWith('bg-') ? creative.value.backdrop : backdrop.value as Backdrop
  }
  function designCompositions() {
    const m = /^design-(\d+)$/.exec(layout.value)
    return m ? creative.value.designs?.[Number(m[1])]?.compositions ?? [] : []
  }

  function renderInput(): RenderInput {
    const c = creative.value
    return { headline: c.headline, subline: c.subline, cta: c.cta, palette: c.palette, layout: layout.value, brand: (savedContext.value ?? form.value).business.trim(), seed: seed.value, backdrop: renderBackdrop(illustration.value), typeface: c.typeface, illustration: illustration.value, photo: heroPhoto.value, ctaStyle: c.ctaStyle, brandMark: c.brandMark, logo: logoImage.value, compositions: designCompositions(), fallbackLayout: c.layout }
  }

  // ---- History: every generated creative is saved on the server, and edits to it are kept.
  const editState = () => JSON.stringify([form.value.logo.length, creative.value, layout.value, backdrop.value, heroIndex.value, activeSize.value, seed.value])
  let lastSaved = ''
  let saveChain: Promise<unknown> = Promise.resolve()

  async function thumbnail(): Promise<string> {
    const size = SOCIAL_SIZES.find(s => s.key === activeSize.value) ?? SOCIAL_SIZES[0]!
    const c = creative.value
    await loadCanvasFonts()
    // Load the background here so the thumbnail never misses it.
    const svg = backgrounds.value.find(b => b.key === backdrop.value)?.svg
    const ill = svg ? await loadSvgImage(recolorSvg(svg, originalPalette.value, c.palette)) : null
    const full = document.createElement('canvas')
    renderCreative(full, size.width, size.height, { ...renderInput(), illustration: ill, backdrop: renderBackdrop(ill) })
    const s = Math.min(1, 480 / Math.max(size.width, size.height))
    const small = document.createElement('canvas')
    small.width = Math.round(size.width * s)
    small.height = Math.round(size.height * s)
    small.getContext('2d')!.drawImage(full, 0, 0, small.width, small.height)
    return small.toDataURL('image/jpeg', 0.82)
  }

  async function saveToHistory(withPhotos: boolean) {
    if (!savedContext.value) return
    const state = editState()
    const body: SavedCreativeInput = {
      context: { ...savedContext.value, logo: form.value.logo },
      creative: creative.value,
      originalPalette: originalPalette.value,
      layout: layout.value,
      backdrop: backdrop.value,
      heroIndex: heroIndex.value,
      activeSize: activeSize.value,
      seed: seed.value,
      thumb: await thumbnail(),
      usage: savedUsage.value,
      ...(withPhotos
        ? { photos: photos.value.filter(p => p.img.naturalWidth).map(p => ({ name: p.name, dataUrl: `data:image/jpeg;base64,${imageToBase64(p.img, 1600)}` })) }
        : {}),
    }
    const id = savedId.value
    const res = id
      ? await $fetch<SavedCreativeSummary>(`/api/creatives/${id}`, { method: 'PUT', body })
      : await $fetch<SavedCreativeSummary>('/api/creatives', { method: 'POST', body })
    savedId.value = res.id
    lastSaved = state
  }

  /** Saves one at a time, so a quick edit never races the first save. */
  function queueSave(withPhotos = false) {
    saveChain = saveChain.then(() => saveToHistory(withPhotos)).catch((e) => { console.error('[history] save failed', e); toast.error('Could not save this creative to history') })
    return saveChain
  }

  if (import.meta.client) {
    watchDebounced([creative, layout, backdrop, heroIndex, activeSize, seed, () => form.value.logo], () => {
      if (savedId.value && !loading.value && editState() !== lastSaved) queueSave()
    }, { deep: true, debounce: 1500 })
  }

  async function openSaved(id: string) {
    const entry = await $fetch<SavedCreative>(`/api/creatives/${id}`)
    for (const p of photos.value) URL.revokeObjectURL(p.url)
    photos.value = await Promise.all(entry.photos.map(async (p) => {
      const img = new Image()
      img.src = p.dataUrl
      await img.decode().catch(() => undefined)
      return { id: crypto.randomUUID(), name: p.name, url: p.dataUrl, img }
    }))
    const context = { ...structuredClone(EMPTY_CONTEXT), ...entry.context }
    form.value = structuredClone(context)
    savedContext.value = context
    savedUsage.value = entry.usage
    originalPalette.value = { ...entry.originalPalette }
    // Entries saved before these choices existed get the old look.
    const old = entry.creative as Creative & { compositions?: Creative['designs'][number]['compositions'] }
    creative.value = {
      ...entry.creative,
      ctaStyle: old.ctaStyle ?? 'pill',
      brandMark: old.brandMark ?? 'dot',
      designs: old.designs ?? (old.compositions?.length ? [{ name: 'Claude\'s design', compositions: old.compositions }] : []),
      backgroundName: old.backgroundName ?? '',
      altBackgrounds: old.altBackgrounds ?? [],
    }
    delete (creative.value as { compositions?: unknown }).compositions
    layout.value = (entry.layout === 'composed' ? 'design-0' : entry.layout) as LayoutKey
    backdrop.value = entry.backdrop === 'illustration' ? 'bg-0' : entry.backdrop
    heroIndex.value = Math.min(entry.heroIndex, Math.max(0, photos.value.length - 1))
    activeSize.value = entry.context.sizes.includes(entry.activeSize) ? entry.activeSize : entry.context.sizes[0]!
    seed.value = entry.seed
    isSample.value = false
    await nextTick() // let the "new client" watcher run first, then seed the headline history
    history.value = [entry.creative.headline]
    savedId.value = entry.id
    lastSaved = editState()
    status.value = ''
    error.value = ''
  }

  // ---- Realistic hero photo from Claude's image prompt (Google's image model).
  const photoStatus = ref<PhotoStatus | null>(null)
  const generatingPhoto = ref(false)
  if (import.meta.client) $fetch<PhotoStatus>('/api/photo').then((s) => { photoStatus.value = s }).catch(() => {})

  /** The aspect the photo will be shown at: the photo box of the current design, else the canvas. */
  function photoAspect(): PhotoRequest['aspect'] {
    const size = SOCIAL_SIZES.find(s => s.key === activeSize.value) ?? SOCIAL_SIZES[0]!
    const box = designCompositions().find(c => c.aspect === aspectOf(size.width, size.height))?.photo
    const r = box && box.w > 0 && box.h > 0
      ? (box.shape === 'circle' ? 1 : (box.w * size.width) / (box.h * size.height))
      : size.width / size.height
    const ratio = (a: string) => { const [w, h] = a.split(':').map(Number); return w! / h! }
    return [...PHOTO_ASPECTS].sort((a, b) => Math.abs(Math.log(ratio(a) / r)) - Math.abs(Math.log(ratio(b) / r)))[0]!
  }

  async function generatePhoto() {
    if (generatingPhoto.value) return
    error.value = ''
    generatingPhoto.value = true
    try {
      await waitForImages()
      const logo = /^data:(image\/(?:png|jpeg|webp));base64,(.+)$/.exec(form.value.logo)
      const references: PhotoRequest['references'] = [
        ...(logo ? [{ mediaType: logo[1] as 'image/png', data: logo[2]! }] : []),
        ...photos.value.filter(p => !p.ai && p.img.naturalWidth).slice(0, 3).map(p => ({ mediaType: 'image/jpeg' as const, data: imageToBase64(p.img) })),
      ].slice(0, 4)
      const res = await $fetch<PhotoResponse>('/api/photo', {
        method: 'POST',
        body: { prompt: creative.value.imagePrompt, aspect: photoAspect(), business: (savedContext.value ?? form.value).business, references } satisfies PhotoRequest,
      })
      const url = `data:${res.mediaType};base64,${res.data}`
      const img = new Image()
      img.src = url
      await img.decode().catch(() => undefined)
      // One AI photo at a time: a new one replaces the last.
      const kept = photos.value.filter(p => !p.ai).slice(0, MAX_PHOTOS - 1)
      photos.value = [...kept, { id: crypto.randomUUID(), name: 'AI photo', url, img, ai: true }]
      heroIndex.value = photos.value.length - 1
      toast.success(`Photo ready (${formatUsd(res.usage.totals.costUsd)})`)
      if (savedId.value) queueSave(true)
    }
    catch (e) {
      error.value = errorText(e, 'Could not make the photo.')
      toast.error(error.value)
    }
    finally {
      generatingPhoto.value = false
      await spend.refresh()
    }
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
      const body = await requestBody()
      status.value = body.images.length ? 'Reading your photos and writing the creative…' : 'Writing the creative…'

      const { creative: result, usage } = await $fetch<GenerateResponse>('/api/generate', { method: 'POST', body })

      // Normalise to #rrggbb so the colour inputs can show it; keep a copy for "Reset".
      const hex6 = (c: string, f: string) => {
        const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(c.trim())
        if (!m) return f
        const h = m[1]!.length === 3 ? m[1]!.split('').map(x => x + x).join('') : m[1]!
        return `#${h.toLowerCase()}`
      }
      result.palette = { bg: hex6(result.palette.bg, '#141416'), ink: hex6(result.palette.ink, '#f2efe9'), accent: hex6(result.palette.accent, '#ff5a1f') }
      originalPalette.value = { ...result.palette }
      creative.value = result
      isSample.value = false
      layout.value = result.designs.length ? 'design-0' : result.layout
      backdrop.value = result.backgroundSvg ? 'bg-0' : result.backdrop
      history.value = [...history.value, result.headline].slice(-8)
      seed.value = hashString(result.headline)
      if (result.photoIndex !== null && result.photoIndex >= 0 && result.photoIndex < photos.value.length)
        heroIndex.value = result.photoIndex
      if (!c.sizes.includes(activeSize.value)) activeSize.value = c.sizes[0]!
      savedContext.value = JSON.parse(JSON.stringify(body.context)) as ClientContext
      savedUsage.value = { id: usage.id, costUsd: usage.totals.costUsd }
      savedId.value = null
      status.value = 'Done. Switch sizes and layouts in the preview.'
      queueSave(true).then(() => { if (savedId.value) status.value = 'Done and saved to history. Switch sizes and layouts in the preview.' })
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
    logoImage,
    form, photos, heroIndex, heroPhoto, creative, isSample, layout, backdrop, illustration, backgrounds, designs, originalPalette, angle, history, activeSize, seed,
    webSearch,
    loading, status, error, orderedSizes, maxPhotos: MAX_PHOTOS,
    estimate, estimating, estimateError, refreshEstimate,
    savedId, renderInput, openSaved, photoStatus, generatingPhoto, generatePhoto,
    addFiles, removePhoto, toggleSize, loadSample, clearForm, nextVariation, generate,
  }
})
