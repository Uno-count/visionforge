import { createGlobalState, StorageSerializers, useLocalStorage, watchDebounced } from '@vueuse/core'
import { computed, nextTick, ref, shallowRef, watch } from 'vue'
import { toast } from 'vue-sonner'
import type { BrandStyle, ClientContext, Creative, EstimateResponse, GenerateRequest, GenerateResponse, LayoutKey } from '#shared/types/creative'
import type { SavedCreative, SavedCreativeInput, SavedCreativeSummary } from '#shared/types/history'
import type { AngleKey } from '#shared/utils/sizes'
import type { Backdrop } from '~/utils/canvas'
import { SOCIAL_SIZES } from '#shared/utils/sizes'
import { DEFAULT_BRAND_STYLE } from '#shared/types/creative'
import type { BrandKit, BrandKitInput, BrandProfile } from '#shared/types/brand'
import { DEFAULT_BRAND_SYSTEM } from '#shared/types/brand'

/** The brand kit in use: a saved one (with its id) or a new one not saved yet. */
export type BrandKitDraft = BrandKitInput & { id?: string }
export interface BrandDirectionOption { name: string, rationale: string, system: BrandKitInput['system'] }

const PROFILE_KEYS = ['business', 'industry', 'about', 'voice', 'keywords', 'audience', 'avoid', 'language', 'logo'] as const

export interface Photo {
  id: string
  name: string
  url: string
  img: HTMLImageElement
  /** The product cut out of its background (made on request, in the browser). */
  cutout?: HTMLImageElement | null
  /** Use the cutout instead of the photo. */
  cutoutOn?: boolean
  cutting?: boolean
}

const MAX_PHOTOS = 6

export const useStudio = createGlobalState(() => {
  const spend = useSpend()
  const form = useLocalStorage<ClientContext>('visionforge:form:v1', structuredClone(SAMPLE_CONTEXT), {
    initOnMounted: true,
    mergeDefaults: true,
  })
  const photos = shallowRef<Photo[]>([])

  // ---- Brand kits: a client's concept, content and fixed visual rules, so their posts look like one series.
  const brandKit = useLocalStorage<BrandKitDraft | null>('visionforge:brand-kit:v1', null, { initOnMounted: true, serializer: StorageSerializers.object })
  const brandKits = ref<BrandKit[]>([])
  const proposing = ref(false)
  /** Claude's proposed directions, shown until one is picked. */
  const proposals = ref<BrandDirectionOption[]>([])
  function pickDirection(i: number) {
    const d = proposals.value[i]
    if (!d) return
    const prev = brandKit.value
    brandKit.value = { ...(prev ?? { name: form.value.business.trim() || 'New brand', profile: profileFromForm() }), system: { ...toRawValue(d.system), references: prev?.system.references ?? [] } }
    proposals.value = []
  }

  async function loadBrandKits() {
    try { brandKits.value = await $fetch<BrandKit[]>('/api/brands') }
    catch (e) { console.error('[brands] could not load', e) }
  }
  const profileFromForm = (): BrandProfile => Object.fromEntries(PROFILE_KEYS.map(k => [k, structuredClone(toRawValue(form.value[k]))])) as BrandProfile
  const toRawValue = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T

  /** Uses a saved kit, filling the brief's client details from it. */
  function useBrandKit(id: string | null) {
    if (!id) { brandKit.value = null; return }
    const kit = brandKits.value.find(k => k.id === id)
    if (!kit) return
    brandKit.value = toRawValue({ id: kit.id, name: kit.name, system: { ...DEFAULT_BRAND_SYSTEM, ...kit.system }, profile: kit.profile })
    const p = kit.profile
    form.value = { ...form.value, ...Object.fromEntries(PROFILE_KEYS.filter(k => p[k] !== undefined).map(k => [k, toRawValue(p[k])])), brandColors: false }
  }
  /** Starts a new kit from the brief. */
  function newBrandKit() {
    brandKit.value = { name: form.value.business.trim() || 'New brand', system: structuredClone(DEFAULT_BRAND_SYSTEM), profile: profileFromForm() }
  }
  async function saveBrandKit() {
    const k = brandKit.value
    if (!k) return
    const body: BrandKitInput = { name: k.name.trim() || form.value.business.trim() || 'Brand', system: k.system, profile: profileFromForm() }
    try {
      const saved = k.id
        ? await $fetch<BrandKit>(`/api/brands/${k.id}`, { method: 'PUT', body })
        : await $fetch<BrandKit>('/api/brands', { method: 'POST', body })
      brandKit.value = { id: saved.id, name: saved.name, system: saved.system, profile: saved.profile }
      await loadBrandKits()
      toast.success(`Saved brand kit "${saved.name}"`)
    }
    catch (e) { toast.error(errorText(e, 'Could not save the brand kit.')) }
  }
  async function deleteBrandKit() {
    const id = brandKit.value?.id
    if (id) await $fetch(`/api/brands/${id}`, { method: 'DELETE' }).catch(() => undefined)
    brandKit.value = null
    await loadBrandKits()
  }
  /** Claude proposes the concept, content and visual rules from the brief, photos and logo. */
  async function proposeBrandKit() {
    if (!form.value.business.trim() && !form.value.about.trim()) {
      toast.error('Add at least the business name or what it does.')
      return
    }
    proposing.value = true
    try {
      const { images } = await requestBody()
      const res = await $fetch<{ directions: BrandDirectionOption[], costUsd: number }>('/api/brands/propose', { method: 'POST', body: { context: form.value, images } })
      proposals.value = res.directions
      toast.success(`${res.directions.length} brand directions proposed (${formatUsd(res.costUsd)}). Pick one, then save.`)
    }
    catch (e) { toast.error(errorText(e, 'Could not propose a brand kit.')) }
    finally {
      proposing.value = false
      await spend.refresh()
    }
  }
  if (import.meta.client) {
    loadBrandKits()
    // Kits saved before newer fields existed get their defaults.
    watch(brandKit, (k) => {
      if (k && (k.system.style === undefined || k.system.references === undefined || k.system.designNotes === undefined))
        brandKit.value = { ...k, system: { ...DEFAULT_BRAND_SYSTEM, ...k.system, style: k.system.style ?? 'editorial', references: k.system.references ?? [], designNotes: k.system.designNotes ?? '' } }
    }, { immediate: true })
  }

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
  /** The look picked in the inspiration gallery, or null to let Claude decide. */
  const inspiration = useLocalStorage<string | null>('visionforge:inspiration', null, { serializer: StorageSerializers.object, initOnMounted: true })
  /** The client's own inspiration designs (uploaded posters or screenshots), kept in this browser. Picked as "mine:<id>". */
  const myInspirations = useLocalStorage<{ id: string, src: string }[]>('visionforge:my-inspirations:v1', [], { initOnMounted: true })
  const pickedOwn = computed(() => {
    const id = inspiration.value?.startsWith('mine:') ? inspiration.value.slice(5) : null
    return id ? myInspirations.value.find(m => m.id === id) ?? null : null
  })
  /** Adds uploaded designs to the gallery, downscaled so they stay light, and picks the last one. */
  async function addInspirations(files: File[]) {
    for (const file of files) {
      if (myInspirations.value.length >= 8) break
      const url = URL.createObjectURL(file)
      try {
        const img = new Image()
        img.src = url
        await img.decode()
        const k = Math.min(1, 768 / Math.max(img.naturalWidth, img.naturalHeight))
        const c = document.createElement('canvas')
        c.width = Math.max(1, Math.round(img.naturalWidth * k))
        c.height = Math.max(1, Math.round(img.naturalHeight * k))
        c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height)
        const id = crypto.randomUUID().slice(0, 8)
        myInspirations.value = [...myInspirations.value, { id, src: c.toDataURL('image/jpeg', 0.85) }]
        inspiration.value = `mine:${id}`
      }
      catch { /* not an image the browser can read */ }
      finally { URL.revokeObjectURL(url) }
    }
  }
  function removeInspiration(id: string) {
    myInspirations.value = myInspirations.value.filter(m => m.id !== id)
    if (inspiration.value === `mine:${id}`) inspiration.value = null
  }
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

  const heroPhoto = computed(() => {
    const p = photos.value[heroIndex.value]
    return p ? (p.cutoutOn && p.cutout ? p.cutout : p.img) : null
  })
  const heroCutout = computed(() => !!(photos.value[heroIndex.value]?.cutoutOn && photos.value[heroIndex.value]?.cutout))

  const patchPhoto = (id: string, patch: Partial<Photo>) => { photos.value = photos.value.map(p => (p.id === id ? { ...p, ...patch } : p)) }
  /** Turns the product cutout on or off for one photo, making it the first time. */
  async function toggleCutout(id: string, on?: boolean) {
    const p = photos.value.find(x => x.id === id)
    if (!p || p.cutting) return
    const want = on ?? !p.cutoutOn
    if (!want || p.cutout) { patchPhoto(id, { cutoutOn: want }); return }
    patchPhoto(id, { cutting: true })
    try {
      await p.img.decode().catch(() => undefined)
      const cutout = await cutOutBackground(p.img)
      patchPhoto(id, { cutout, cutoutOn: true, cutting: false })
    }
    catch (e) {
      console.error('[cutout]', e)
      patchPhoto(id, { cutting: false })
      toast.error('Could not remove the background from this photo.')
    }
  }
  const orderedSizes = computed(() => SOCIAL_SIZES.filter(s => form.value.sizes.includes(s.key)))

  function addFiles(files: FileList | File[]) {
    const next = [...photos.value]
    for (const file of Array.from(files)) {
      if (!file.type.startsWith('image/') || next.length >= MAX_PHOTOS) continue
      const url = URL.createObjectURL(file)
      const img = new Image()
      img.src = url
      const id = crypto.randomUUID()
      next.push({ id, name: file.name, url, img })
      // A product on a plain background is cut out straight away (no model needed); the scissors undo it.
      img.decode().then(() => plainBackgroundCutout(img)).then((cutout) => {
        if (cutout) patchPhoto(id, { cutout, cutoutOn: true })
      }).catch(() => undefined)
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
  /** Starts over: empty brief, no photos, no brand kit (saved kits stay saved). */
  function clearForm() {
    form.value = { ...structuredClone(EMPTY_CONTEXT), sizes: form.value.sizes }
    for (const p of photos.value) URL.revokeObjectURL(p.url)
    photos.value = []
    heroIndex.value = 0
    brandKit.value = null
    proposals.value = []
    inspiration.value = null
    angle.value = 'auto'
    error.value = ''
    status.value = ''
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
      // The studio asks for one request line: offer, goal and button text are left for Claude to work out.
      context: { ...form.value, offer: '', goal: '', cta: '' },
      inspiration: inspirationByKey(inspiration.value)?.key ?? null,
      inspirationImage: pickedOwn.value?.src ?? null,
      images,
      direction: { angle: angle.value, avoid: history.value.slice(-8) },
      cutouts: photos.value.filter(p => p.img.naturalWidth).flatMap((p, i) => (p.cutoutOn ? [i] : [])),
      trends: { webSearch: webSearch.value },
      brand: brandKit.value ? toRawValue(brandKit.value.system) : null,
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
    if (!c.business.trim() && !c.about.trim() && !c.brief.trim()) {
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
    watchDebounced([form, photos, angle, history, webSearch, brandKit, inspiration], refreshEstimate, { deep: true, debounce: 1200 })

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
    return { headline: c.headline, subline: c.subline, cta: c.cta, palette: c.palette, layout: layout.value, brand: (savedContext.value ?? form.value).business.trim(), seed: seed.value, backdrop: renderBackdrop(illustration.value), typeface: c.typeface, illustration: illustration.value, photo: heroPhoto.value, ctaStyle: c.ctaStyle, brandStyle: c.brandStyle, logo: logoImage.value, compositions: designCompositions(), fallbackLayout: c.layout, headlineCase: c.headlineCase, photoCutout: heroCutout.value, photos: photos.value.filter(p => p.img.naturalWidth).map(p => ({ img: p.img, cutout: p.cutoutOn && p.cutout ? p.cutout : null })) }
  }

  // ---- History: every generated creative is saved on the server, and edits to it are kept.
  const editState = () => JSON.stringify([form.value.logo.length, photos.value.map(p => !!p.cutoutOn).join(), creative.value, layout.value, backdrop.value, heroIndex.value, activeSize.value, seed.value])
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
        ? { photos: photos.value.filter(p => p.img.naturalWidth).map(p => ({ name: p.name, dataUrl: `data:image/jpeg;base64,${imageToBase64(p.img, 1600)}`, cutout: !!p.cutoutOn })) }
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
      return { id: crypto.randomUUID(), name: p.name, url: p.dataUrl, img, cutoutOn: false }
    }))
    // Cutouts aren't stored; make them again (the model is cached after the first time).
    entry.photos.forEach((p, i) => { if (p.cutout && photos.value[i]) void toggleCutout(photos.value[i]!.id, true) })
    const context = { ...structuredClone(EMPTY_CONTEXT), ...entry.context }
    form.value = structuredClone(context)
    savedContext.value = context
    savedUsage.value = entry.usage
    originalPalette.value = { ...entry.originalPalette }
    // Entries saved before these choices existed get the old look.
    const old = entry.creative as Creative & { compositions?: Creative['designs'][number]['compositions'], brandMark?: string }
    // Older entries had a fixed brand mark; map it to the closest name style.
    const fromMark: Record<string, Partial<BrandStyle>> = {
      wordmark: { font: 'headline' },
      boxed: { upper: true, spacing: 'wide', frame: 'boxed', weight: 'regular' },
      bar: { upper: true, spacing: 'wide', frame: 'bar' },
      monogram: { frame: 'monogram' },
    }
    creative.value = {
      ...entry.creative,
      ctaStyle: old.ctaStyle ?? 'pill',
      brandStyle: old.brandStyle ?? { ...DEFAULT_BRAND_STYLE, ...fromMark[old.brandMark ?? ''] },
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

  /** Claude looks at the poster as rendered, with the request and inspiration, and fixes its layout. */
  const polishing = ref(false)
  const lastPolish = ref<{ costUsd: number, problems: string } | null>(null)
  async function polish(canvas: HTMLCanvasElement, width: number, height: number, quiet = false) {
    const m = /^design-(\d+)$/.exec(layout.value)
    const design = m ? creative.value.designs?.[Number(m[1])] : null
    const i = design ? design.compositions.findIndex(c => c.aspect === aspectOf(width, height)) : -1
    if (!design || i < 0) return
    polishing.value = true
    try {
      // A smaller copy is plenty for checking placement and keeps the request light.
      const k = Math.min(1, 800 / Math.max(width, height))
      const small = document.createElement('canvas')
      small.width = Math.round(width * k)
      small.height = Math.round(height * k)
      small.getContext('2d')!.drawImage(canvas, 0, 0, small.width, small.height)
      const res = await $fetch<{ composition: Composition, idea: string, problems: string, costUsd: number }>('/api/polish', {
        method: 'POST',
        body: {
          render: small.toDataURL('image/jpeg', 0.85),
          composition: design.compositions[i],
          width, height,
          business: (savedContext.value ?? form.value).business,
          request: (savedContext.value ?? form.value).brief,
          headline: creative.value.headline,
          subline: creative.value.subline,
          inspiration: inspirationByKey(inspiration.value)?.key ?? null,
          inspirationImage: pickedOwn.value?.src ?? null,
        },
      })
      // Anything the client placed by hand stays where they put it.
      design.compositions.splice(i, 1, keepLocked(design.compositions[i]!, res.composition))
      if (!quiet) toast.success(`Polished for ${formatUsd(res.costUsd)}. ${res.problems}`.slice(0, 220))
      lastPolish.value = { costUsd: res.costUsd, problems: res.problems }
    }
    catch (e) {
      toast.error(errorText(e, 'Could not polish this poster.'))
    }
    finally {
      polishing.value = false
    }
  }

  async function generate() {
    error.value = ''
    const c = form.value
    if (!c.business.trim() && !c.about.trim() && !c.brief.trim()) {
      error.value = 'Say what you want to post, or add the business name.'
      return
    }
    loading.value = true
    try {
      // A picked look built on a free-standing subject needs a cutout: make one for the first photo if none is on.
      const wantsCut = !!pickedOwn.value || !!inspirationByKey(inspiration.value)?.needs.cutout
      const first = photos.value.find(p => p.img.naturalWidth)
      if (wantsCut && first && !photos.value.some(p => p.cutoutOn)) {
        status.value = 'Cutting out the subject for this look…'
        await toggleCutout(first.id, true)
      }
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
      // A flat brand starts on its plain colour; the drawn variant is one click away.
      backdrop.value = result.flat ? 'plain' : result.backgroundSvg ? 'bg-0' : result.backdrop
      history.value = [...history.value, result.headline].slice(-8)
      seed.value = hashString(result.headline)
      if (result.photoIndex !== null && result.photoIndex >= 0 && result.photoIndex < photos.value.length)
        heroIndex.value = result.photoIndex
      if (!c.sizes.includes(activeSize.value)) activeSize.value = c.sizes[0]!
      savedContext.value = JSON.parse(JSON.stringify(body.context)) as ClientContext
      savedUsage.value = { id: usage.id, costUsd: usage.totals.costUsd }
      savedId.value = null
      // Claude checks the first design as rendered (with the request and inspiration) and fixes its placement.
      if (result.designs.length) {
        status.value = 'Polishing the layout…'
        await nextTick()
        await loadCanvasFonts()
        await new Promise(r => setTimeout(r, 400)) // let the background illustration load
        if (illustration.value) await illustration.value.decode().catch(() => undefined)
        const size = sizeByKey(activeSize.value)
        const c0 = document.createElement('canvas')
        renderCreative(c0, size.width, size.height, renderInput())
        await polish(c0, size.width, size.height, true)
      }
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
    polish, polishing, lastPolish, inspiration, myInspirations, pickedOwn, addInspirations, removeInspiration, brandKit, brandKits, proposing, proposals, pickDirection, loadBrandKits, useBrandKit, newBrandKit, saveBrandKit, deleteBrandKit, proposeBrandKit,
    form, photos, heroIndex, heroPhoto, heroCutout, toggleCutout, creative, isSample, layout, backdrop, illustration, backgrounds, designs, originalPalette, angle, history, activeSize, seed,
    webSearch,
    loading, status, error, orderedSizes, maxPhotos: MAX_PHOTOS,
    estimate, estimating, estimateError, refreshEstimate,
    savedId, renderInput, openSaved,
    addFiles, removePhoto, toggleSize, loadSample, clearForm, nextVariation, generate,
  }
})
