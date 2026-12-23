import type { BrandStyle, Composition, CtaStyle, HeadlineCase, LayoutKey, TemplateKey, TypefaceKey } from '#shared/types/creative'
import { headlineInCase } from '#shared/utils/brand'
import { aspectOf } from '#shared/utils/sizes'

export interface Palette { bg: string, ink: string, accent: string }
export interface RenderInput {
  headline: string
  subline: string
  cta: string
  palette: Palette
  layout: LayoutKey
  brand: string
  seed: number
  backdrop?: Backdrop
  typeface?: TypefaceKey
  /** Claude's background illustration, already loaded. */
  illustration?: HTMLImageElement | null
  photo?: HTMLImageElement | null
  ctaStyle?: CtaStyle
  /** How the business name is drawn when there is no logo. */
  brandStyle?: BrandStyle
  /** Claude's own compositions, one per canvas shape, used by the "composed" layout. */
  compositions?: Composition[]
  /** Template layout used when the chosen design has no composition for this shape. */
  fallbackLayout?: TemplateKey
  /** The client's logo, already loaded. Replaces the brand mark. */
  logo?: HTMLImageElement | null
  /** The brand kit's headline case; overrides each design's own. */
  headlineCase?: HeadlineCase
  /** The photo is a product cutout (transparent background): drawn whole, standing free. */
  photoCutout?: boolean
  /** All uploaded photos, for designs that use more than one (cutout set when its cutout is on). */
  photos?: { img: HTMLImageElement, cutout: HTMLImageElement | null }[]
}

type Ctx = CanvasRenderingContext2D
/** Headline typefaces Claude chooses from (all loaded from Google Fonts in nuxt.config). */
export const TYPEFACES: Record<TypefaceKey, { family: string, weight: number, leading: number, track: number }> = {
  modern: { family: 'Unbounded', weight: 700, leading: 1.04, track: -0.02 },
  editorial: { family: 'Fraunces', weight: 700, leading: 1.0, track: -0.02 },
  friendly: { family: 'Fredoka', weight: 600, leading: 1.0, track: -0.01 },
  classic: { family: 'Playfair Display', weight: 700, leading: 1.04, track: -0.01 },
  condensed: { family: 'Anton', weight: 400, leading: 1.02, track: 0 },
  grotesk: { family: 'Bricolage Grotesque', weight: 800, leading: 0.94, track: -0.035 },
  display: { family: 'DM Serif Display', weight: 400, leading: 0.98, track: -0.02 },
  heavy: { family: 'Archivo Black', weight: 400, leading: 0.98, track: -0.03 },
}
// Set per render from the creative's typeface.
let HEAD = `"${TYPEFACES.modern.family}"`
let HEAD_W = TYPEFACES.modern.weight
let HEAD_LH = TYPEFACES.modern.leading
let HEAD_TR = TYPEFACES.modern.track
let HEAD_CASE: HeadlineCase | undefined
const setTracking = (ctx: Ctx, px: number) => { if ('letterSpacing' in ctx) (ctx as Ctx & { letterSpacing: string }).letterSpacing = `${px}px` }
const BODY = '"Inter Tight"'
/** Script accent for big words, paired with the heavy headline face. */
const SCRIPT = '"Great Vibes"'

export const isHex = (c: unknown): c is string => typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c)
const hexOr = (c: unknown, f: string) => (isHex(c) ? c : f)

function lum(h: string) {
  const v = [1, 3, 5].map((i) => {
    const c = Number.parseInt(h.slice(i, i + 2), 16) / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * v[0]! + 0.7152 * v[1]! + 0.0722 * v[2]!
}
const contrast = (a: string, b: string) => {
  const x = lum(a)
  const y = lum(b)
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05)
}
export const textOn = (bg: string) => (lum(bg) > 0.4 ? '#141416' : '#ffffff')

export function hashString(s: string) {
  let h = 2166136261
  for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619)
  return h >>> 0
}
function rng(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6D2B79F5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function wrap(ctx: Ctx, text: string, w: number) {
  const out: string[] = []
  let line = ''
  for (const word of (text || '').split(/\s+/).filter(Boolean)) {
    const t = line ? `${line} ${word}` : word
    if (ctx.measureText(t).width > w && line) {
      out.push(line)
      line = word
    }
    else { line = t }
  }
  if (line) out.push(line)
  return out
}

function fit(ctx: Ctx, text: string, w: number, maxLines: number, start: number, min: number) {
  let s = start
  for (;;) {
    ctx.font = `${HEAD_W} ${s}px ${HEAD}`
    const lines = wrap(ctx, text, w)
    const wide = lines.some(l => ctx.measureText(l).width > w)
    if ((lines.length <= maxLines && !wide) || s <= min) return { size: s, lines }
    s = Math.max(min, s * 0.92)
  }
}

function rrect(ctx: Ctx, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, r)
}

type Img = HTMLImageElement | HTMLCanvasElement

/** Where an element of a composed design was drawn, so the editor can select and move it. Rects are canvas pixels. */
export interface Hit { id: string, label: string, r: { x: number, y: number, w: number, h: number }, resizable: boolean }
let HITS: Hit[] = []
const hit = (id: string, label: string, r: { x: number, y: number, w: number, h: number }, resizable = true) => { HITS.push({ id, label, r: { ...r }, resizable }) }
const dims = (img: Img): [number, number] => (img instanceof HTMLImageElement ? [img.naturalWidth, img.naturalHeight] : [img.width, img.height])

/** Cover-fits the whole image, or a zoomed part of it (crop in fractions), into a box. */
function coverCrop(ctx: Ctx, img: Img, crop: { x: number, y: number, w: number, h: number } | undefined, x: number, y: number, w: number, h: number) {
  const [nw, nh] = dims(img)
  const c = crop ? { x: clamp(crop.x, 0, 0.95), y: clamp(crop.y, 0, 0.95), w: clamp(crop.w, 0.05, 1), h: clamp(crop.h, 0.05, 1) } : { x: 0, y: 0, w: 1, h: 1 }
  const sw = Math.min(c.w, 1 - c.x) * nw
  const sh = Math.min(c.h, 1 - c.y) * nh
  const k = Math.max(w / sw, h / sh)
  const dw = sw * k
  const dh = sh * k
  ctx.drawImage(img, c.x * nw, c.y * nh, sw, sh, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh)
}

/** Black-and-white copies, made once per image. */
const monoCache = new WeakMap<object, HTMLCanvasElement>()
function monoOf(img: Img): HTMLCanvasElement {
  const hit = monoCache.get(img)
  if (hit) return hit
  const [w, h] = dims(img)
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const x = c.getContext('2d', { willReadFrequently: true })!
  x.drawImage(img, 0, 0)
  const d = x.getImageData(0, 0, w, h)
  for (let i = 0; i < d.data.length; i += 4) {
    const v = d.data[i]! * 0.299 + d.data[i + 1]! * 0.587 + d.data[i + 2]! * 0.114
    // A touch of contrast, like an editorial black-and-white print.
    const y = clamp((v - 128) * 1.12 + 128, 0, 255)
    d.data[i] = d.data[i + 1] = d.data[i + 2] = y
  }
  x.putImageData(d, 0, 0)
  monoCache.set(img, c)
  return c
}

/** A cutout with a white sticker outline, at the drawn size. */
const outlineCache = new WeakMap<object, Map<string, HTMLCanvasElement>>()
function outlinedOf(img: Img, w: number, h: number, pad: number): HTMLCanvasElement {
  const key = `${w}x${h}x${pad}`
  const m = outlineCache.get(img) ?? new Map<string, HTMLCanvasElement>()
  outlineCache.set(img, m)
  const hit = m.get(key)
  if (hit) return hit
  const c = document.createElement('canvas')
  c.width = w + pad * 2
  c.height = h + pad * 2
  const x = c.getContext('2d')!
  for (let a = 0; a < 360; a += 20) {
    const t = a * Math.PI / 180
    x.drawImage(img, pad + Math.cos(t) * pad, pad + Math.sin(t) * pad, w, h)
  }
  x.globalCompositeOperation = 'source-in'
  x.fillStyle = '#ffffff'
  x.fillRect(0, 0, c.width, c.height)
  x.globalCompositeOperation = 'source-over'
  x.drawImage(img, pad, pad, w, h)
  m.set(key, c)
  return c
}

const boundsCache = new WeakMap<object, { x: number, y: number, w: number, h: number }>()
/** The box around a canvas's visible (non-transparent) pixels. */
function alphaBounds(c: HTMLCanvasElement) {
  const hit = boundsCache.get(c)
  if (hit) return hit
  const { data, width, height } = c.getContext('2d', { willReadFrequently: true })!.getImageData(0, 0, c.width, c.height)
  let x0 = width; let y0 = height; let x1 = -1; let y1 = -1
  for (let y = 0; y < height; y += 2) {
    for (let x = 0; x < width; x += 2) {
      if (data[(y * width + x) * 4 + 3]! > 40) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y }
    }
  }
  const b = x1 < 0 ? { x: 0, y: 0, w: width, h: height } : { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 }
  boundsCache.set(c, b)
  return b
}

const sliceCache = new WeakMap<object, Map<string, { top: HTMLCanvasElement, bottom: HTMLCanvasElement }>>()
/** A cutout scaled to w x h and cut in two at row cut. */
function slicedOf(img: Img, w: number, h: number, cut: number) {
  const key = `${w}x${h}x${cut}`
  const m = sliceCache.get(img) ?? new Map<string, { top: HTMLCanvasElement, bottom: HTMLCanvasElement }>()
  sliceCache.set(img, m)
  const hit = m.get(key)
  if (hit) return hit
  const part = (ph: number, dy: number) => {
    const c = document.createElement('canvas')
    c.width = w
    c.height = Math.max(1, ph)
    c.getContext('2d')!.drawImage(img, 0, dy, w, h)
    return c
  }
  const parts = { top: part(cut, 0), bottom: part(h - cut, -cut) }
  m.set(key, parts)
  return parts
}

/** A huge display word, centred on x, y, that may bleed off the canvas. size is its height as a fraction of the shorter side. */
function bigWord(ctx: Ctx, bw: NonNullable<Composition['bigWords']>[number], W: number, H: number, short: number, pal: Palette) {
  const script = bw.font === 'script'
  const px = clamp(bw.size, 0.06, 0.7) * short / (script ? 0.6 : 0.74)
  const text = script ? bw.text : headlineInCase(bw.text, HEAD_CASE, false)
  ctx.save()
  ctx.translate(bw.x * W, bw.y * H)
  ctx.rotate(clamp(bw.rotate, -90, 90) * Math.PI / 180)
  ctx.font = script ? `400 ${px}px ${SCRIPT}` : `${HEAD_W} ${px}px ${HEAD}`
  if (!script) setTracking(ctx, HEAD_TR * px)
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  const color = pal[bw.color] ?? pal.accent
  if (bw.outline) {
    ctx.strokeStyle = color
    ctx.lineWidth = Math.max(2, px * 0.025)
    ctx.strokeText(text, 0, 0)
  }
  else {
    ctx.fillStyle = color
    ctx.fillText(text, 0, 0)
  }
  const tw = ctx.measureText(text).width
  setTracking(ctx, 0)
  ctx.restore()
  // The rotated word's bounding box.
  const a = clamp(bw.rotate, -90, 90) * Math.PI / 180
  const bw2 = Math.abs(tw * Math.cos(a)) + Math.abs(px * Math.sin(a))
  const bh2 = Math.abs(tw * Math.sin(a)) + Math.abs(px * Math.cos(a))
  return { x: bw.x * W - bw2 / 2, y: bw.y * H - bh2 / 2, w: bw2, h: bh2 }
}

function cover(ctx: Ctx, img: HTMLImageElement, x: number, y: number, w: number, h: number) {
  const r = Math.max(w / img.naturalWidth, h / img.naturalHeight)
  const iw = img.naturalWidth * r
  const ih = img.naturalHeight * r
  ctx.drawImage(img, x + (w - iw) / 2, y + (h - ih) / 2, iw, ih)
}

/** Branded abstract backgrounds used when no photo is available. */
export type Backdrop = 'illustration' | 'plain' | 'glow' | 'mesh' | 'grid' | 'stripes' | 'dots' | 'waves' | 'burst'
const BACKDROP_KEYS: Backdrop[] = ['illustration', 'glow', 'mesh', 'grid', 'stripes', 'dots', 'waves', 'burst']

function blobs(ctx: Ctx, x: number, y: number, w: number, h: number, pal: Palette, R: () => number, n: number, strong: string, soft: string) {
  const m = Math.max(w, h)
  for (let i = 0; i < n; i++) {
    const cx = x + w * (0.05 + R() * 0.95)
    const cy = y + h * (0.05 + R() * 0.95)
    const r = m * (0.3 + R() * 0.5)
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r)
    const c = i % 2 ? pal.ink : pal.accent
    g.addColorStop(0, c + (i % 2 ? soft : strong))
    g.addColorStop(1, `${c}00`)
    ctx.fillStyle = g
    ctx.fillRect(x, y, w, h)
  }
}

function art(ctx: Ctx, x: number, y: number, w: number, h: number, pal: Palette, seed: number, style: Backdrop = 'glow', illustration: HTMLImageElement | null = null) {
  const R = rng(seed)
  const m = Math.max(w, h)
  ctx.save()
  ctx.beginPath()
  ctx.rect(x, y, w, h)
  ctx.clip()
  ctx.fillStyle = pal.bg
  ctx.fillRect(x, y, w, h)
  if (style === 'illustration' && illustration) {
    cover(ctx, illustration, x, y, w, h)
    ctx.restore()
    return
  }
  if (style === 'plain') {
    ctx.restore()
    return
  }
  if (style === 'illustration') style = 'glow'

  switch (style) {
    case 'mesh': {
      blobs(ctx, x, y, w, h, pal, R, 6, 'e6', '55')
      break
    }
    case 'grid': {
      const cols = 4 + Math.floor(R() * 4)
      const cell = w / cols
      const rows = Math.ceil(h / cell)
      for (let i = 0; i < cols; i++) {
        for (let j = 0; j < rows; j++) {
          const v = R()
          const cx = x + i * cell
          const cy = y + j * cell
          if (v < 0.16) {
            ctx.fillStyle = pal.accent
            ctx.fillRect(cx, cy, cell, cell)
          }
          else if (v < 0.3) {
            ctx.fillStyle = `${pal.accent}cc`
            ctx.beginPath()
            ctx.arc(cx + cell / 2, cy + cell / 2, cell * 0.42, 0, Math.PI * 2)
            ctx.fill()
          }
          else if (v < 0.42) {
            ctx.fillStyle = `${pal.ink}22`
            ctx.beginPath()
            const corner = Math.floor(R() * 4)
            const ox = cx + (corner % 2) * cell
            const oy = cy + Math.floor(corner / 2) * cell
            ctx.moveTo(ox, oy)
            ctx.arc(ox, oy, cell, 0, Math.PI * 2)
            ctx.fill()
          }
        }
      }
      ctx.strokeStyle = `${pal.ink}14`
      ctx.lineWidth = Math.max(1, m / 800)
      for (let i = 1; i < cols; i++) {
        ctx.beginPath(); ctx.moveTo(x + i * cell, y); ctx.lineTo(x + i * cell, y + h); ctx.stroke()
      }
      for (let j = 1; j < rows; j++) {
        ctx.beginPath(); ctx.moveTo(x, y + j * cell); ctx.lineTo(x + w, y + j * cell); ctx.stroke()
      }
      break
    }
    case 'stripes': {
      const band = m * (0.05 + R() * 0.06)
      const angle = (R() > 0.5 ? 1 : -1) * (Math.PI / 5 + R() * 0.3)
      ctx.translate(x + w / 2, y + h / 2)
      ctx.rotate(angle)
      for (let i = -m * 1.5, k = 0; i < m * 1.5; i += band, k++) {
        if (k % 3 === 0) ctx.fillStyle = pal.accent
        else if (k % 3 === 1) ctx.fillStyle = `${pal.ink}12`
        else continue
        ctx.fillRect(i, -m * 1.5, band * (k % 3 === 0 ? 0.6 : 1), m * 3)
      }
      ctx.setTransform(1, 0, 0, 1, 0, 0)
      const g = ctx.createLinearGradient(x, y, x, y + h)
      g.addColorStop(0, `${pal.bg}00`)
      g.addColorStop(1, `${pal.bg}aa`)
      ctx.fillStyle = g
      ctx.fillRect(x, y, w, h)
      break
    }
    case 'dots': {
      const step = m / (34 + Math.floor(R() * 14))
      const fx = x + w * (0.3 + R() * 0.7)
      const fy = y + h * (0.1 + R() * 0.5)
      ctx.fillStyle = pal.accent
      for (let px = x; px < x + w + step; px += step) {
        for (let py = y; py < y + h + step; py += step) {
          const d = Math.hypot(px - fx, py - fy) / (m * 0.9)
          const r = step * 0.48 * Math.max(0, 1 - d)
          if (r < 0.4) continue
          ctx.beginPath()
          ctx.arc(px, py, r, 0, Math.PI * 2)
          ctx.fill()
        }
      }
      break
    }
    case 'waves': {
      blobs(ctx, x, y, w, h, pal, R, 2, '66', '22')
      const lines = 14 + Math.floor(R() * 10)
      const amp = h * (0.03 + R() * 0.05)
      const freq = (1.2 + R() * 1.8) * Math.PI * 2 / w
      const phase = R() * Math.PI * 2
      ctx.lineWidth = Math.max(1.5, m / 420)
      for (let i = 0; i < lines; i++) {
        const base = y + h * (0.15 + (i / lines) * 0.95)
        ctx.strokeStyle = i % 4 === 0 ? pal.accent : `${pal.ink}26`
        ctx.beginPath()
        for (let px = x; px <= x + w; px += w / 120) {
          const py = base + Math.sin(px * freq + phase + i * 0.35) * amp * (1 + i / lines)
          px === x ? ctx.moveTo(px, py) : ctx.lineTo(px, py)
        }
        ctx.stroke()
      }
      break
    }
    case 'burst': {
      const cx = x + w * (R() > 0.5 ? 0.85 : 0.15)
      const cy = y + h * (0.15 + R() * 0.25)
      const rays = 18 + Math.floor(R() * 14)
      for (let i = 0; i < rays; i++) {
        if (i % 2) continue
        const a0 = (i / rays) * Math.PI * 2
        const a1 = ((i + 1) / rays) * Math.PI * 2
        ctx.fillStyle = i % 4 === 0 ? `${pal.accent}55` : `${pal.ink}10`
        ctx.beginPath()
        ctx.moveTo(cx, cy)
        ctx.lineTo(cx + Math.cos(a0) * m * 2, cy + Math.sin(a0) * m * 2)
        ctx.lineTo(cx + Math.cos(a1) * m * 2, cy + Math.sin(a1) * m * 2)
        ctx.closePath()
        ctx.fill()
      }
      ctx.fillStyle = pal.accent
      ctx.beginPath()
      ctx.arc(cx, cy, m * 0.09, 0, Math.PI * 2)
      ctx.fill()
      break
    }
    default: {
      blobs(ctx, x, y, w, h, pal, R, 4, 'cc', '2a')
      ctx.strokeStyle = `${pal.ink}1c`
      ctx.lineWidth = Math.max(1, m / 600)
      const cx = x + w * (0.55 + R() * 0.4)
      const cy = y + h * (0.2 + R() * 0.4)
      for (let r = m * 0.08; r < m * 1.2; r += m * 0.06) {
        ctx.beginPath()
        ctx.arc(cx, cy, r, 0, Math.PI * 2)
        ctx.stroke()
      }
    }
  }
  ctx.restore()
}

export function nextBackdrop(current: Backdrop, hasIllustration: boolean): Backdrop {
  const keys = hasIllustration ? BACKDROP_KEYS : BACKDROP_KEYS.filter(k => k !== 'illustration')
  return keys[(keys.indexOf(current) + 1) % keys.length]!
}

/**
 * Keeps only plain vector shapes from Claude's SVG: no scripts, links, images, styles or event
 * handlers. (An SVG drawn through <img> can't run scripts anyway; this is belt and braces.)
 */
const SVG_TAGS = new Set(['svg', 'g', 'defs', 'path', 'circle', 'ellipse', 'rect', 'polygon', 'polyline', 'line', 'lineargradient', 'radialgradient', 'stop', 'clippath'])
export function sanitizeSvg(raw: string): string | null {
  if (typeof DOMParser === 'undefined' || !raw.trim().startsWith('<svg')) return null
  const doc = new DOMParser().parseFromString(raw, 'image/svg+xml')
  const root = doc.documentElement
  if (root.nodeName.toLowerCase() !== 'svg' || doc.querySelector('parsererror')) return null
  for (const el of Array.from(root.querySelectorAll('*'))) {
    if (!SVG_TAGS.has(el.nodeName.toLowerCase())) { el.remove(); continue }
    for (const a of Array.from(el.attributes)) {
      const n = a.name.toLowerCase()
      if (n.startsWith('on') || n.includes('href') || n === 'style' || /url\(\s*['"]?(?!#)/i.test(a.value)) el.removeAttribute(a.name)
    }
  }
  if (!root.getAttribute('xmlns')) root.setAttribute('xmlns', 'http://www.w3.org/2000/svg')
  if (!root.getAttribute('viewBox')) root.setAttribute('viewBox', '0 0 1000 1000')
  root.setAttribute('width', '1000')
  root.setAttribute('height', '1000')
  root.setAttribute('preserveAspectRatio', 'xMidYMid slice')
  return new XMLSerializer().serializeToString(root)
}

/** Swaps each colour of `from` for the matching colour of `to` in an SVG (hex, any case). */
export function recolorSvg(svg: string, from: Palette, to: Palette): string {
  let out = svg
  const marks: [string, string][] = []
  ;(['bg', 'ink', 'accent'] as const).forEach((k, i) => {
    if (from[k].toLowerCase() === to[k].toLowerCase()) return
    // Two passes through placeholders, so swapping two colours doesn't chain.
    const mark = `__VF${i}__`
    out = out.replace(new RegExp(from[k].replace('#', '#?'), 'gi'), m => (m.startsWith('#') ? '#' : '') + mark)
    marks.push([mark, to[k].replace('#', '')])
  })
  for (const [mark, hex] of marks) out = out.split(mark).join(hex)
  return out
}

/** Loads a sanitized SVG as an image the canvas can draw. */
export function loadSvgImage(svg: string): Promise<HTMLImageElement | null> {
  const clean = sanitizeSvg(svg)
  if (!clean) return Promise.resolve(null)
  return new Promise((resolve) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => resolve(null)
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(clean)}`
  })
}

interface BlockOpts { headSize?: number, maxLines?: number, subSize?: number, subLines?: number }
function textBlock(ctx: Ctx, t: { headline?: string, subline?: string, cta?: string }, w: number, S: number, ink: string, accent: string, o: BlockOpts = {}) {
  const head = t.headline ? fit(ctx, t.headline, w, o.maxLines ?? 3, (o.headSize ?? 96) * S, 30 * S) : { size: 0, lines: [] as string[] }
  const hl = head.size * HEAD_LH
  const ss = (o.subSize ?? 32) * S
  ctx.font = `400 ${ss}px ${BODY}`
  const sub = t.subline ? wrap(ctx, t.subline, Math.min(w, 900 * S)).slice(0, o.subLines ?? 3) : []
  const btn = t.cta ? ctaButton(ctx, t.cta, S) : null
  const ch = btn?.h ?? 0
  const gap = 30 * S
  const h = head.lines.length * hl + (sub.length ? (head.lines.length ? gap : 0) + sub.length * ss * 1.35 : 0) + (btn ? gap * 1.3 + ch : 0)

  return {
    h,
    draw(x: number, y: number) {
      ctx.textBaseline = 'top'
      ctx.fillStyle = ink
      ctx.font = `${HEAD_W} ${head.size}px ${HEAD}`
      head.lines.forEach((l, i) => ctx.fillText(l, x, y + i * hl))
      y += head.lines.length * hl
      if (sub.length) {
        if (head.lines.length) y += gap
        ctx.globalAlpha = 0.86
        ctx.font = `400 ${ss}px ${BODY}`
        sub.forEach((l, i) => ctx.fillText(l, x, y + i * ss * 1.35))
        ctx.globalAlpha = 1
        y += sub.length * ss * 1.35
      }
      if (btn) {
        y += gap * 1.3
        btn.draw(x, y, ink, accent)
      }
    },
  }
}

/** A text block shrunk (headline first, then fewer subline lines) until it fits maxH. */
function fittedBlock(ctx: Ctx, t: { headline?: string, subline?: string, cta?: string }, w: number, S: number, ink: string, accent: string, o: BlockOpts, maxH: number) {
  const opts = { ...o }
  let b = textBlock(ctx, t, w, S, ink, accent, opts)
  while (b.h > maxH) {
    if ((opts.headSize ?? 96) > 44) opts.headSize = (opts.headSize ?? 96) * 0.9
    else if ((opts.subLines ?? 3) > 1) opts.subLines = (opts.subLines ?? 3) - 1
    else break
    b = textBlock(ctx, t, w, S, ink, accent, opts)
  }
  return b
}

/** Per-render choices, set at the start of renderCreative (like HEAD). */
let CTA: CtaStyle = 'pill'
let BRAND: BrandStyle = { font: 'body', weight: 'bold', upper: false, spacing: 'normal', color: 'ink', frame: 'none' }
let LOGO: HTMLImageElement | null = null

const arrowNE = (ctx: Ctx, x: number, y: number, s: number) => {
  ctx.beginPath()
  ctx.moveTo(x, y + s)
  ctx.lineTo(x + s, y)
  ctx.moveTo(x + s * 0.35, y)
  ctx.lineTo(x + s, y)
  ctx.lineTo(x + s, y + s * 0.65)
  ctx.stroke()
}
const arrowE = (ctx: Ctx, x: number, y: number, len: number, head: number) => {
  ctx.beginPath()
  ctx.moveTo(x, y)
  ctx.lineTo(x + len, y)
  ctx.moveTo(x + len - head, y - head)
  ctx.lineTo(x + len, y)
  ctx.lineTo(x + len - head, y + head)
  ctx.stroke()
}

/** The call-to-action in the style Claude chose. Same height for every style, so layouts stay put. */
function ctaButton(ctx: Ctx, label: string, S: number) {
  const style = CTA
  const cs = 28 * S
  const h = cs * 2.3
  const upper = style === 'block' || style === 'arrow' || style === 'brutal' || style === 'ticket'
  const text = upper ? label.toUpperCase() : label
  const font = `${upper ? 700 : 600} ${upper ? cs * 0.86 : cs}px ${BODY}`
  ctx.font = font
  const spacing = upper ? 0.08 * cs : 0
  const tw = ctx.measureText(text).width + spacing * text.length
  const padX = cs * 0.95
  const icon = cs * 0.55
  let w: number
  switch (style) {
    case 'underline': w = tw + icon + cs * 0.6; break
    case 'arrow': w = tw + cs * 3.4; break
    case 'ticket': w = tw + padX * 2 + cs * 1.9; break
    default: w = tw + padX * 2 + icon + cs * 0.55
  }
  const label_ = (x: number, cy: number, color: string) => {
    ctx.font = font
    ctx.fillStyle = color
    ctx.textBaseline = 'middle'
    if ('letterSpacing' in ctx) (ctx as Ctx & { letterSpacing: string }).letterSpacing = `${spacing}px`
    ctx.fillText(text, x, cy + 1)
    if ('letterSpacing' in ctx) (ctx as Ctx & { letterSpacing: string }).letterSpacing = '0px'
    ctx.textBaseline = 'top'
  }
  return {
    w,
    h,
    draw(x: number, y: number, ink: string, accent: string) {
      const cy = y + h / 2
      ctx.save()
      ctx.lineCap = 'round'
      ctx.lineJoin = 'round'
      switch (style) {
        case 'pill':
        case 'block': {
          rrect(ctx, x, y, w, h, style === 'pill' ? h / 2 : 6 * S)
          ctx.fillStyle = accent
          ctx.fill()
          const on = textOn(accent)
          label_(x + padX, cy, on)
          ctx.strokeStyle = on
          ctx.lineWidth = 2.6 * S
          if (style === 'pill') arrowNE(ctx, x + w - padX - icon, cy - icon / 2, icon)
          else arrowE(ctx, x + w - padX - icon, cy, icon, icon * 0.4)
          break
        }
        case 'outline': {
          rrect(ctx, x + 1.5 * S, y + 1.5 * S, w - 3 * S, h - 3 * S, 4 * S)
          ctx.strokeStyle = ink
          ctx.lineWidth = 2.4 * S
          ctx.stroke()
          label_(x + padX, cy, ink)
          ctx.strokeStyle = accent
          arrowE(ctx, x + w - padX - icon, cy, icon, icon * 0.4)
          break
        }
        case 'underline': {
          label_(x, cy, ink)
          ctx.fillStyle = accent
          ctx.fillRect(x, cy + cs * 0.72, tw, 5 * S)
          ctx.strokeStyle = accent
          ctx.lineWidth = 3 * S
          arrowNE(ctx, x + tw + cs * 0.45, cy - icon / 2 - 2 * S, icon)
          break
        }
        case 'ticket': {
          // A coupon: notches cut into both short sides and a perforation before the edge.
          const n = h * 0.22
          ctx.beginPath()
          ctx.moveTo(x, y)
          ctx.lineTo(x + w, y)
          ctx.lineTo(x + w, cy - n)
          ctx.arc(x + w, cy, n, -Math.PI / 2, Math.PI / 2, true)
          ctx.lineTo(x + w, y + h)
          ctx.lineTo(x, y + h)
          ctx.lineTo(x, cy + n)
          ctx.arc(x, cy, n, Math.PI / 2, -Math.PI / 2, true)
          ctx.closePath()
          ctx.fillStyle = accent
          ctx.fill()
          const on = textOn(accent)
          label_(x + padX + cs * 0.2, cy, on)
          ctx.strokeStyle = on
          ctx.globalAlpha = 0.55
          ctx.setLineDash([5 * S, 6 * S])
          ctx.lineWidth = 2 * S
          const px = x + w - cs * 1.25
          ctx.beginPath()
          ctx.moveTo(px, y + 8 * S)
          ctx.lineTo(px, y + h - 8 * S)
          ctx.stroke()
          ctx.setLineDash([])
          ctx.globalAlpha = 1
          ctx.fillStyle = on
          for (const dy of [-1, 0, 1]) {
            ctx.beginPath()
            ctx.arc(x + w - cs * 0.62, cy + dy * cs * 0.42, 2.6 * S, 0, Math.PI * 2)
            ctx.fill()
          }
          break
        }
        case 'brutal': {
          const off = 7 * S
          ctx.fillStyle = ink
          ctx.fillRect(x + off, y + off, w - off, h - off)
          ctx.fillStyle = accent
          ctx.fillRect(x, y, w - off, h - off)
          ctx.strokeStyle = ink
          ctx.lineWidth = 3 * S
          ctx.strokeRect(x, y, w - off, h - off)
          const on = textOn(accent)
          label_(x + padX * 0.85, y + (h - off) / 2, on)
          ctx.strokeStyle = on
          ctx.lineWidth = 3 * S
          arrowNE(ctx, x + w - off - padX * 0.85 - icon, y + (h - off) / 2 - icon / 2, icon)
          break
        }
        case 'arrow': {
          label_(x, cy, ink)
          ctx.strokeStyle = accent
          ctx.lineWidth = 3 * S
          arrowE(ctx, x + tw + cs * 0.7, cy, cs * 2.5, cs * 0.32)
          break
        }
      }
      ctx.restore()
    },
  }
}

/** Approximate brightness of a logo (0 dark to 1 light), over its opaque pixels. Cached per image. */
const logoLumCache = new WeakMap<HTMLImageElement, number>()
function logoLum(img: HTMLImageElement): number {
  const hit = logoLumCache.get(img)
  if (hit !== undefined) return hit
  const c = document.createElement('canvas')
  c.width = c.height = 32
  const g = c.getContext('2d', { willReadFrequently: true })!
  g.drawImage(img, 0, 0, 32, 32)
  const d = g.getImageData(0, 0, 32, 32).data
  let sum = 0
  let n = 0
  for (let i = 0; i < d.length; i += 4) {
    const a = d[i + 3]! / 255
    if (a < 0.4) continue
    sum += (0.2126 * d[i]! + 0.7152 * d[i + 1]! + 0.0722 * d[i + 2]!) / 255
    n++
  }
  const v = n ? sum / n : 0.5
  logoLumCache.set(img, v)
  return v
}

/** Default name size (px at 1080) when a design gives none. */
const NAME_PX = 28

/**
 * The logo if there is one, else the business name in the style Claude designed:
 * measured once, then drawn with its top-left at (x, y).
 */
function brandMark(ctx: Ctx, name: string, S: number, size?: number) {
  const px = size ?? NAME_PX * S
  if (LOGO && LOGO.naturalWidth) {
    const sc = Math.min(px * 2.1 / LOGO.naturalHeight, px * 10 / LOGO.naturalWidth)
    const w = LOGO.naturalWidth * sc
    const h = LOGO.naturalHeight * sc
    return {
      w,
      h,
      draw(x: number, y: number, ink: string) {
        // `ink` is light on dark backgrounds. A logo that would vanish gets a chip behind it.
        const darkBg = lum(ink) > 0.5
        const l = logoLum(LOGO!)
        if ((darkBg && l < 0.3) || (!darkBg && l > 0.75)) {
          const p = px * 0.5
          rrect(ctx, x - p, y - p * 0.7, w + 2 * p, h + 1.4 * p, px * 0.5)
          ctx.fillStyle = darkBg ? '#ffffff' : '#141416'
          ctx.fill()
        }
        ctx.drawImage(LOGO!, x, y, w, h)
      },
    }
  }
  const st = BRAND
  const text = st.upper ? name.toUpperCase() : name
  const font = st.font === 'headline' ? `${HEAD_W} ${px}px ${HEAD}` : `${st.weight === 'bold' ? 700 : 500} ${px}px ${BODY}`
  const track = (st.spacing === 'wide' ? (st.upper ? 0.16 : 0.08) : st.spacing === 'tight' ? -0.02 : 0) * px
  const setTrack = (v: number) => { if ('letterSpacing' in ctx) (ctx as Ctx & { letterSpacing: string }).letterSpacing = `${v}px` }
  ctx.save()
  ctx.font = font
  setTrack(track)
  const tw = name ? ctx.measureText(text).width : 0
  setTrack(0)
  ctx.restore()
  const pad = px * 0.65
  const r = px * 0.95
  const lead = st.frame === 'bar' ? px * 0.28 + px * 0.6 : st.frame === 'monogram' ? r * 2 + px * 0.5 : st.frame === 'boxed' ? pad : 0
  const w = !name ? 0 : lead + tw + (st.frame === 'boxed' ? pad : 0)
  const h = st.frame === 'boxed' ? px * 2 : st.frame === 'monogram' ? r * 2 : px * 1.5
  return {
    w,
    h,
    draw(x: number, y: number, ink: string, accent: string, bg?: string) {
      if (!name) return
      const cy = y + h / 2
      const color = st.color === 'accent' && (!bg || contrast(accent, bg) >= 3) ? accent : ink
      ctx.save()
      ctx.textBaseline = 'middle'
      switch (st.frame) {
        case 'boxed':
          ctx.strokeStyle = color
          ctx.lineWidth = Math.max(1.5, px * 0.07)
          ctx.strokeRect(x, y, w, h)
          break
        case 'bar':
          ctx.fillStyle = accent
          ctx.fillRect(x, cy - px * 0.75, px * 0.28, px * 1.5)
          break
        case 'underline':
          ctx.fillStyle = accent
          ctx.fillRect(x, y + h - px * 0.12, tw, px * 0.12)
          break
        case 'monogram': {
          const initials = name.split(/\s+/).map(v => v.replace(/[^\p{L}\p{N}]/gu, '')).filter(Boolean).slice(0, 2).map(v => v[0]!).join('').toUpperCase() || name[0]!.toUpperCase()
          ctx.fillStyle = accent
          ctx.beginPath()
          ctx.arc(x + r, cy, r, 0, Math.PI * 2)
          ctx.fill()
          ctx.fillStyle = textOn(accent)
          ctx.font = `${HEAD_W} ${r * (initials.length > 1 ? 0.8 : 1)}px ${HEAD}`
          ctx.textAlign = 'center'
          ctx.fillText(initials, x + r, cy + r * 0.05)
          ctx.textAlign = 'left'
          break
        }
      }
      ctx.font = font
      setTrack(track)
      ctx.fillStyle = color
      ctx.fillText(text, x + lead, cy + px * 0.04)
      setTrack(0)
      ctx.restore()
    },
  }
}

/** Template layouts: the mark at the top-left, vertically centred on the old 26px line. */
function brandTag(ctx: Ctx, name: string, x: number, y: number, S: number, ink: string, accent: string) {
  const m = brandMark(ctx, name, S)
  m.draw(x, y + 13 * S - m.h / 2, ink, accent)
}

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, Number.isFinite(v) ? v : a))
interface Rect { x: number, y: number, w: number, h: number }
const overlaps = (a: Rect, b: Rect) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h
const inside = (px: number, py: number, r: Rect) => px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h

/** The largest font size (down to `min`) at which `text` wraps inside w x h. */
function fitInBox(ctx: Ctx, text: string, w: number, h: number, font: (s: number) => string, lh: number, max: number, min: number) {
  let lo = min
  let hi = Math.max(min, max)
  let best = { size: min, lines: [] as string[] }
  const test = (sz: number) => {
    ctx.font = font(sz)
    const lines = wrap(ctx, text, w)
    const ok = lines.length * sz * lh <= h && lines.every(l => ctx.measureText(l).width <= w)
    return { ok, lines }
  }
  for (let i = 0; i < 18; i++) {
    const mid = (lo + hi) / 2
    const r = test(mid)
    if (r.ok) { best = { size: mid, lines: r.lines }; lo = mid }
    else hi = mid
  }
  if (!best.lines.length) { ctx.font = font(min); best = { size: min, lines: wrap(ctx, text, w) } }
  return { ...best, h: best.lines.length * best.size * lh }
}

/** A sticker's centre, moved in so the whole sticker stays on the canvas. */
function stickerCentre(st: Composition['stickers'][number], W: number, H: number) {
  const size = clamp(st.size, 0.1, 0.42) * W
  const mx = size / 2 + 0.03 * W
  const my = size * 0.3 + 0.03 * H
  return { x: clamp(st.x * W, mx, W - mx), y: clamp(st.y * H, my, H - my) }
}

function sticker(ctx: Ctx, st: Composition['stickers'][number], W: number, H: number, S: number, pal: Palette) {
  const size = clamp(st.size, 0.1, 0.42) * W
  const { x: cx, y: cy } = stickerCentre(st, W, H)
  const fill = pal[st.color] ?? pal.accent
  const on = textOn(fill)
  ctx.save()
  ctx.translate(cx, cy)
  ctx.rotate(clamp(st.rotate, st.kind === 'arrow' ? -180 : -25, st.kind === 'arrow' ? 180 : 25) * Math.PI / 180)
  ctx.fillStyle = fill
  ctx.strokeStyle = fill
  let tw = size * 0.68
  let th = size * 0.5
  switch (st.kind) {
    case 'arrow': {
      // A hand-drawn arrow pointing right (rotate to aim it), with an optional note at its tail.
      const w = size
      ctx.lineWidth = Math.max(2, 3 * S)
      ctx.lineCap = 'round'
      ctx.lineJoin = 'round'
      ctx.beginPath()
      ctx.moveTo(-w / 2, w * 0.08)
      ctx.bezierCurveTo(-w * 0.2, -w * 0.25, w * 0.15, w * 0.22, w / 2, -w * 0.05)
      ctx.stroke()
      ctx.beginPath()
      ctx.moveTo(w / 2 - w * 0.14, -w * 0.12)
      ctx.lineTo(w / 2, -w * 0.05)
      ctx.lineTo(w / 2 - w * 0.1, w * 0.07)
      ctx.stroke()
      if (st.text.trim()) {
        ctx.font = `400 ${w * 0.16}px ${SCRIPT}`
        ctx.textAlign = 'center'
        ctx.textBaseline = 'top'
        ctx.fillText(st.text.trim(), -w / 2, w * 0.14, w)
      }
      ctx.restore()
      return
    }
    case 'pill': {
      // A small rounded tag sized to its text, like a label on packaging.
      const text = st.text.trim()
      const fs = clamp(st.size, 0.1, 0.3) * Math.min(W, H) * 0.16
      ctx.font = `600 ${fs}px ${BODY}`
      const w = Math.min(W * 0.6, ctx.measureText(text).width + fs * 1.6)
      const h = fs * 2.1
      // Sized to its text, so pull it fully onto the canvas.
      ctx.translate(clamp(cx, w / 2 + 0.03 * W, W - w / 2 - 0.03 * W) - cx, 0)
      ctx.beginPath()
      ctx.roundRect(-w / 2, -h / 2, w, h, h / 2)
      ctx.fill()
      ctx.fillStyle = on
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText(text, 0, fs * 0.05, w - fs)
      ctx.restore()
      return
    }
    case 'starburst': {
      const n = 14
      ctx.beginPath()
      for (let i = 0; i < n * 2; i++) {
        const r = (i % 2 ? 0.4 : 0.5) * size
        const a = (i / (n * 2)) * Math.PI * 2
        ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r)
      }
      ctx.closePath()
      ctx.fill()
      tw = th = size * 0.56
      break
    }
    case 'tag': {
      const w = size
      const h = size * 0.46
      ctx.beginPath()
      ctx.moveTo(-w / 2 + h * 0.4, -h / 2)
      ctx.lineTo(w / 2, -h / 2)
      ctx.lineTo(w / 2, h / 2)
      ctx.lineTo(-w / 2 + h * 0.4, h / 2)
      ctx.lineTo(-w / 2, 0)
      ctx.closePath()
      ctx.fill()
      ctx.fillStyle = pal.bg
      ctx.beginPath()
      ctx.arc(-w / 2 + h * 0.42, 0, h * 0.1, 0, Math.PI * 2)
      ctx.fill()
      ctx.translate(h * 0.22, 0)
      tw = w - h * 0.75
      th = h * 0.7
      break
    }
    case 'ribbon': {
      const w = size
      const h = size * 0.3
      ctx.fillRect(-w / 2, -h / 2, w, h)
      tw = w * 0.88
      th = h * 0.72
      break
    }
    case 'stamp': {
      ctx.lineWidth = 3 * S
      ctx.setLineDash([7 * S, 5 * S])
      ctx.beginPath()
      ctx.arc(0, 0, size / 2, 0, Math.PI * 2)
      ctx.stroke()
      ctx.setLineDash([])
      ctx.beginPath()
      ctx.arc(0, 0, size / 2 - 9 * S, 0, Math.PI * 2)
      ctx.lineWidth = 1.5 * S
      ctx.stroke()
      tw = th = size * 0.6
      break
    }
    default: {
      ctx.beginPath()
      ctx.arc(0, 0, size / 2, 0, Math.PI * 2)
      ctx.fill()
      tw = th = size * 0.64
    }
  }
  const color = st.kind === 'stamp' ? fill : on
  const f = fitInBox(ctx, st.text.toUpperCase(), tw, th, sz => `800 ${sz}px ${BODY}`, 1.05, size * 0.3, 8 * S)
  ctx.font = `800 ${f.size}px ${BODY}`
  ctx.fillStyle = color
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  f.lines.forEach((l, i) => ctx.fillText(l, 0, (i - (f.lines.length - 1) / 2) * f.size * 1.05))
  ctx.restore()
}

/** Draws Claude's own composition. Text is shrunk into its box, pushed apart if boxes collide, and coloured for what is behind it. */
/** Echo type: one word repeated in oversized rows across the canvas, alternating filled and outlined. */
function echoType(ctx: Ctx, e: NonNullable<Composition['echo']>, W: number, H: number, short: number, pal: Palette) {
  const text = headlineInCase(e.text, HEAD_CASE, false).trim()
  if (!text) return
  const rows = Math.round(clamp(e.rows, 1, 6))
  // The rows together take at most about 60% of the canvas height, so the headline keeps clear space.
  const px = Math.min(clamp(e.size, 0.06, 0.4) * short / 0.74, (H * 0.6) / rows / 0.9)
  const lh = px * 0.9
  const color = pal[e.color] ?? pal.accent
  ctx.save()
  ctx.translate(W / 2, clamp(e.y, -0.2, 1.2) * H)
  ctx.rotate(clamp(e.rotate ?? 0, -90, 90) * Math.PI / 180)
  ctx.font = `${HEAD_W} ${px}px ${HEAD}`
  setTracking(ctx, HEAD_TR * px)
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  // Repeat the word so each row runs past both edges, offsetting every other row by half a word.
  const unit = `${text}  `
  const uw = ctx.measureText(unit).width || 1
  const reach = Math.hypot(W, H) * 1.1
  const line = unit.repeat(Math.ceil(reach / uw) + 2)
  ctx.lineWidth = Math.max(2, px * 0.022)
  ctx.strokeStyle = color
  ctx.fillStyle = color
  for (let i = 0; i < rows; i++) {
    const y = (i - (rows - 1) / 2) * lh
    const x = i % 2 ? uw / 2 : 0
    const outline = e.style === 'outline' || (e.style !== 'solid' && i % 2 === 1)
    if (outline) ctx.strokeText(line, x, y)
    else ctx.fillText(line, x, y)
  }
  setTracking(ctx, 0)
  ctx.restore()
}

/** Small graphic details. x, y is the centre; size is a fraction of the shorter side. */
function accent(ctx: Ctx, a: NonNullable<Composition['accents']>[number], W: number, H: number, short: number, pal: Palette) {
  const color = pal[a.color] ?? pal.ink
  const s = clamp(a.size, 0.01, 0.3) * short
  const lw = Math.max(1.5, short * 0.003)
  ctx.save()
  ctx.strokeStyle = color
  ctx.fillStyle = color
  ctx.lineWidth = lw
  ctx.lineCap = 'round'
  if (a.kind === 'crop-marks') {
    // Four corner marks, inset from the canvas edges by x (of the width) and y (of the height).
    const ix = clamp(a.x, 0.02, 0.2) * W
    const iy = clamp(a.y, 0.02, 0.2) * H
    const corners: [number, number, number, number][] = [[ix, iy, 1, 1], [W - ix, iy, -1, 1], [ix, H - iy, 1, -1], [W - ix, H - iy, -1, -1]]
    ctx.beginPath()
    for (const [x, y, dx, dy] of corners) {
      ctx.moveTo(x, y + dy * s)
      ctx.lineTo(x, y)
      ctx.lineTo(x + dx * s, y)
    }
    ctx.stroke()
    ctx.restore()
    return
  }
  ctx.translate(a.x * W, a.y * H)
  ctx.rotate(clamp(a.rotate ?? 0, -180, 180) * Math.PI / 180)
  ctx.beginPath()
  switch (a.kind) {
    case 'crosshair':
      ctx.arc(0, 0, s * 0.32, 0, Math.PI * 2)
      ctx.moveTo(-s / 2, 0); ctx.lineTo(s / 2, 0)
      ctx.moveTo(0, -s / 2); ctx.lineTo(0, s / 2)
      ctx.stroke()
      break
    case 'plus':
      ctx.lineWidth = lw * 1.6
      ctx.moveTo(-s / 2, 0); ctx.lineTo(s / 2, 0)
      ctx.moveTo(0, -s / 2); ctx.lineTo(0, s / 2)
      ctx.stroke()
      break
    case 'ring':
      ctx.arc(0, 0, s / 2, 0, Math.PI * 2)
      ctx.stroke()
      break
    case 'line':
      ctx.moveTo(-s / 2, 0); ctx.lineTo(s / 2, 0)
      ctx.stroke()
      break
    case 'dot-grid': {
      const n = 5
      const r = Math.max(1.2, s * 0.025)
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
        ctx.moveTo((i / (n - 1) - 0.5) * s + r, (j / (n - 1) - 0.5) * s)
        ctx.arc((i / (n - 1) - 0.5) * s, (j / (n - 1) - 0.5) * s, r, 0, Math.PI * 2)
      }
      ctx.fill()
      break
    }
    case 'droplet':
      ctx.moveTo(0, -s / 2)
      ctx.bezierCurveTo(s * 0.32, -s * 0.1, s * 0.34, s * 0.12, s * 0.3, s * 0.2)
      ctx.arc(0, s * 0.2, s * 0.3, 0, Math.PI)
      ctx.bezierCurveTo(-s * 0.34, s * 0.12, -s * 0.32, -s * 0.1, 0, -s / 2)
      ctx.fill()
      break
    case 'sparkle': {
      const r = s / 2
      const k = r * 0.18
      ctx.moveTo(0, -r)
      ctx.quadraticCurveTo(k, -k, r, 0)
      ctx.quadraticCurveTo(k, k, 0, r)
      ctx.quadraticCurveTo(-k, k, -r, 0)
      ctx.quadraticCurveTo(-k, -k, 0, -r)
      ctx.fill()
      break
    }
  }
  ctx.restore()
}

function drawComposed(ctx: Ctx, W: number, H: number, S: number, pal: Palette, comp: Composition, input: RenderInput, photo: HTMLImageElement | null) {
  const m = 0.04
  // Stories and Reels (9:16) cover the top and bottom 12% with the app's own UI, so text stays out of it.
  const safe = H / W > 1.7 ? 0.12 : m
  const px = (b: { x: number, y: number, w: number, h: number }): Rect => {
    const x = clamp(b.x, m, 1 - m - 0.05)
    const y = clamp(b.y, safe, 1 - safe - 0.05)
    return { x: x * W, y: y * H, w: clamp(b.w, 0.05, 1 - m - x) * W, h: clamp(b.h, 0.04, 1 - safe - y) * H }
  }
  const short = Math.min(W, H)
  /** Panels may bleed off the edges and be thin rules. */
  const panelPx = (b: { x: number, y: number, w: number, h: number }): Rect => {
    const x = clamp(b.x, 0, 0.98)
    const y = clamp(b.y, 0, 0.98)
    return { x: x * W, y: y * H, w: clamp(b.w, 0.003, 1 - x) * W, h: clamp(b.h, 0.003, 1 - y) * H }
  }

  // Background, then the illustration faded where the copy sits.
  art(ctx, 0, 0, W, H, pal, input.seed, input.backdrop, input.illustration)
  const dim = clamp(comp.dim, 0, 0.85)
  if (dim > 0) {
    ctx.globalAlpha = dim
    ctx.fillStyle = pal.bg
    ctx.fillRect(0, 0, W, H)
    ctx.globalAlpha = 1
  }

  // Thin rules are decorations: they are placed with the other details once the text is laid out.
  const isRule = (p: Composition['panels'][number]) => (p.w < 0.012 || p.h < 0.012) && !p.points
  const rules = comp.panels.slice(0, 3).filter(isRule)
  const locked = new Set(comp.locked ?? [])
  const panels = comp.panels.slice(0, 3).filter(p => !isRule(p)).map((p) => {
    // A panel with points is a polygon (diagonal colour blocks); its points may run off the canvas.
    const pts = p.points && p.points.length >= 6 ? p.points.slice(0, p.points.length - (p.points.length % 2)) : null
    let path: Path2D | null = null
    if (pts) {
      path = new Path2D()
      for (let i = 0; i < pts.length; i += 2) path[i ? 'lineTo' : 'moveTo'](clamp(pts[i]!, -0.5, 1.5) * W, clamp(pts[i + 1]!, -0.5, 1.5) * H)
      path.closePath()
    }
    return { r: panelPx(p), path, color: pal[p.color] ?? pal.accent, opacity: clamp(p.opacity, 0.1, 1), radius: clamp(p.radius, 0, 0.2) * short }
  })
  for (const p of panels) {
    ctx.globalAlpha = p.opacity
    ctx.fillStyle = p.color
    if (p.path) ctx.fill(p.path)
    else {
      rrect(ctx, p.r.x, p.r.y, p.r.w, p.r.h, p.radius)
      ctx.fill()
    }
    ctx.globalAlpha = 1
  }
  comp.panels.slice(0, 3).forEach((p, i) => { if (!isRule(p)) hit(`panels.${i}`, 'Colour block', panelPx(p)) })
  const inPanel = (x: number, y: number, p: typeof panels[number]) => (p.path ? ctx.isPointInPath(p.path, x, y) : inside(x, y, p.r))

  let photoRect: Rect | null = null
  /** Every photo's drawn area, so text over any of them gets a backing. */
  const photoRects: Rect[] = []
  /** The opening in a sliced subject, where the answer line goes. */
  let sliceGap: Rect | null = null
  // No photo: the shape is filled with the illustration instead, like a window onto it.
  const fill = photo ?? (input.illustration ? input.illustration : null)

  type Look = { mono?: boolean, outline?: boolean, crop?: { x: number, y: number, w: number, h: number }, slice?: { at: number, gap: number, tilt?: number } }
  type Spec = { x: number, y: number, w: number, h: number, shape: string, rotate: number } & Look

  /** A cutout stands free: fitted whole in its box, on the box's bottom edge, with a soft contact shadow. */
  const drawCutout = (spec: Spec, src: Img): Rect => {
    const img: Img = spec.mono ? monoOf(src) : src
    const box = panelPx(spec)
    const [iw, ih] = dims(img)
    // A box that runs off the bottom edge makes the subject fill its width and bleed off the bottom, poster style.
    const bleeds = spec.y + spec.h >= 0.97
    const k = bleeds ? box.w / iw : Math.min(box.w / iw, box.h / ih)
    const w = iw * k
    const h = ih * k
    const x = box.x + (box.w - w) / 2
    const y = bleeds ? box.y : box.y + box.h - h
    if (spec.slice) return drawSliced(spec, img, x, y, w, h)
    ctx.save()
    ctx.translate(x + w / 2, y + h / 2)
    ctx.rotate(clamp(spec.rotate, -20, 20) * Math.PI / 180)
    ctx.shadowColor = 'rgba(0,0,0,.25)'
    ctx.shadowBlur = 40 * S
    ctx.shadowOffsetY = 18 * S
    if (spec.outline) {
      // Sticker look: a white outline around the subject.
      const pad = Math.max(4, Math.round(Math.min(w, h) * 0.025))
      const o = outlinedOf(img, Math.round(w), Math.round(h), pad)
      ctx.drawImage(o, -w / 2 - pad, -h / 2 - pad, w + pad * 2, h + pad * 2)
    }
    else ctx.drawImage(img, -w / 2, -h / 2, w, h)
    ctx.restore()
    return { x, y, w, h: Math.min(h, H - y) }
  }

  /** The sliced look: one cutout cut along a line, the top part lifted and tilted, each part outlined at the same scale. */
  const drawSliced = (spec: Spec, img: Img, x: number, y: number, w: number, h: number): Rect => {
    const sl = spec.slice!
    // at is where the cut lands on the canvas (0 to 1 of its height): the gap opens just above it.
    const at = clamp((clamp(sl.at, 0, 1) * H - y) / h, 0.08, 0.85)
    const gap = clamp(sl.gap, 0, 0.4) * H
    // A small tilt at most, pivoting on the cut, so the two cut edges still read as one line.
    const tilt = clamp(sl.tilt ?? 0, -4, 4) * Math.PI / 180
    const [pw, ph, cut] = [Math.max(1, Math.round(w)), Math.max(1, Math.round(h)), Math.max(1, Math.round(h * at))]
    const parts = slicedOf(img, pw, ph, cut)
    const pad = spec.outline ? Math.max(4, Math.round(Math.min(w, h) * 0.02)) : 0
    const piece = (part: HTMLCanvasElement, dy: number) => {
      if (pad) ctx.drawImage(outlinedOf(part, part.width, part.height, pad), -part.width / 2 - pad, dy - pad, part.width + pad * 2, part.height + pad * 2)
      else ctx.drawImage(part, -part.width / 2, dy)
    }
    const cx = x + w / 2
    const cy = y + cut
    ctx.save()
    ctx.translate(cx, cy)
    ctx.rotate(clamp(spec.rotate, -20, 20) * Math.PI / 180)
    ctx.shadowColor = 'rgba(0,0,0,.22)'
    ctx.shadowBlur = 30 * S
    ctx.shadowOffsetY = 12 * S
    piece(parts.bottom, 0)
    ctx.translate(0, -gap)
    ctx.rotate(tilt)
    piece(parts.top, -parts.top.height)
    ctx.restore()
    // The visible shapes (not the boxes) count as photo; the gap between them is kept for the answer line.
    const tb = alphaBounds(parts.top)
    const bb = alphaBounds(parts.bottom)
    const topRect = { x: x + tb.x - pad, y: cy - gap - cut + tb.y - pad, w: tb.w + pad * 2, h: tb.h + pad * 2 }
    photoRects.push(topRect)
    sliceGap = { x: topRect.x, y: cy - gap, w: topRect.w, h: gap }
    return { x: x + bb.x - pad, y: cy + bb.y - pad, w: bb.w + pad * 2, h: Math.min(bb.h + pad * 2, H - cy) }
  }

  /** A framed photo: cropped to its shape; a zoomed crop when crop is given. */
  const drawFramed = (spec: Spec, src: Img): Rect => {
    const img: Img = spec.mono ? monoOf(src) : src
    const r = panelPx(spec)
    ctx.save()
    ctx.translate(r.x + r.w / 2, r.y + r.h / 2)
    ctx.rotate(clamp(spec.rotate, -20, 20) * Math.PI / 180)
    const x = -r.w / 2
    const y = -r.h / 2
    // Flat look: only a tilted or polaroid photo gets a soft shadow.
    const lifted = spec.shape === 'polaroid' || Math.abs(spec.rotate) > 1
    ctx.shadowColor = lifted ? 'rgba(0,0,0,.22)' : 'transparent'
    ctx.shadowBlur = 24 * S
    ctx.shadowOffsetY = 8 * S
    ctx.beginPath()
    switch (spec.shape) {
      case 'circle': { const d = Math.min(r.w, r.h); ctx.arc(0, 0, d / 2, 0, Math.PI * 2); break }
      case 'arch': {
        const rad = r.w / 2
        ctx.moveTo(x, y + r.h)
        ctx.lineTo(x, y + Math.min(rad, r.h))
        ctx.arc(0, y + Math.min(rad, r.h), rad, Math.PI, 0)
        ctx.lineTo(x + r.w, y + r.h)
        ctx.closePath()
        break
      }
      case 'polaroid': {
        ctx.rect(x, y, r.w, r.h)
        ctx.fillStyle = '#faf8f4'
        ctx.fill()
        ctx.shadowColor = 'transparent'
        const b = Math.min(r.w, r.h) * 0.05
        ctx.beginPath()
        ctx.rect(x + b, y + b, r.w - 2 * b, r.h - b * 4)
        break
      }
      case 'rect': ctx.rect(x, y, r.w, r.h); break
      default: ctx.roundRect(x, y, r.w, r.h, short * 0.04)
    }
    ctx.fillStyle = pal.bg
    ctx.fill()
    ctx.shadowColor = 'transparent'
    ctx.clip()
    const pb = spec.shape === 'polaroid' ? Math.min(r.w, r.h) * 0.05 : 0
    if (spec.shape === 'circle') { const d = Math.min(r.w, r.h); coverCrop(ctx, img, spec.crop, -d / 2, -d / 2, d, d) }
    else coverCrop(ctx, img, spec.crop, x + pb, y + pb, r.w - 2 * pb, r.h - pb * (pb ? 4 : 0))
    ctx.restore()
    return r
  }

  // Behind the photos: echo type, huge words and accents marked "behind" (type behind the subject).
  if (comp.echo && comp.echo.layer !== 'front') echoType(ctx, comp.echo, W, H, short, pal)
  ;(comp.bigWords ?? []).slice(0, 2).forEach((bw, i) => { if (bw.layer === 'behind' && bw.text.trim()) hit(`bigWords.${i}`, 'Big word', bigWord(ctx, bw, W, H, short, pal)) })
  for (const a of (comp.accents ?? []).slice(0, 8)) if (a.layer === 'behind') accent(ctx, a, W, H, short, pal)

  // More photos (collage, grid, polaroids, insets), under the hero.
  ;(comp.photos ?? []).slice(0, 5).forEach((p, i) => {
    const src = input.photos?.[p.index]
    if (!src?.img?.naturalWidth) return
    // Shape "cutout" uses the cut-out subject when that photo has one; any other shape frames the full photo.
    const r = src.cutout && (p.shape as string) === 'cutout' ? drawCutout(p, src.cutout) : drawFramed(p, src.img)
    photoRects.push(r)
    hit(`photos.${i}`, 'Photo', panelPx(p))
  })

  // A polaroid or a zoomed crop of the hero frames the full photo, even when its cutout is on.
  const framedHero = comp.photo && (comp.photo.shape === 'polaroid' || comp.photo.crop)
  const heroFull = input.photoCutout ? input.photos?.find(p => p.cutout === photo)?.img ?? photo : photo
  if (comp.photo && photo && input.photoCutout && !framedHero) photoRect = drawCutout(comp.photo, photo)
  else if (comp.photo && heroFull && framedHero) photoRect = drawFramed(comp.photo, heroFull)
  else if (comp.photo && fill) photoRect = drawFramed({ ...comp.photo, mono: photo ? comp.photo.mono : false }, fill)
  if (photoRect) photoRects.push(photoRect)
  if (comp.photo && photoRect) hit('photo', 'Main photo', panelPx(comp.photo))
  if (comp.echo) hit('echo', 'Echo type', { x: 0, y: clamp(comp.echo.y, 0, 1) * H - Math.min(H * 0.3, clamp(comp.echo.size, 0.06, 0.4) * short * Math.round(clamp(comp.echo.rows, 1, 6)) * 0.6), w: W, h: Math.min(H * 0.6, clamp(comp.echo.size, 0.06, 0.4) * short * Math.round(clamp(comp.echo.rows, 1, 6)) * 1.2) })

  if (comp.echo && comp.echo.layer === 'front') echoType(ctx, comp.echo, W, H, short, pal)
  ;(comp.bigWords ?? []).slice(0, 2).forEach((bw, i) => { if (bw.layer === 'front' && bw.text.trim()) hit(`bigWords.${i}`, 'Big word', bigWord(ctx, bw, W, H, short, pal)) })

  /** The colour behind a point: a panel, the photo, or the background. */
  const behind = (x: number, y: number) => {
    for (let i = panels.length - 1; i >= 0; i--) if (inPanel(x, y, panels[i]!) && panels[i]!.opacity > 0.6) return { color: panels[i]!.color, photo: false }
    if (photoRects.some(r => inside(x, y, r))) return { color: '#000000', photo: true }
    return { color: pal.bg, photo: false }
  }
  const inkOn = (bg: string) => (contrast(pal.ink, bg) >= 4.5 ? pal.ink : contrast(pal.bg, bg) >= 4.5 ? pal.bg : textOn(bg))
  /** Text that lands on the photo gets a soft backing so it stays readable. */
  const backing = (r: Rect) => {
    if (!photoRects.some(pr => overlaps(r, pr)) || panels.some(p => p.opacity > 0.6 && inPanel(r.x + r.w / 2, r.y + r.h / 2, p))) return
    const p = 18 * S
    ctx.globalAlpha = 0.88
    rrect(ctx, r.x - p, r.y - p, r.w + 2 * p, r.h + 2 * p, 16 * S)
    ctx.fillStyle = pal.bg
    ctx.fill()
    ctx.globalAlpha = 1
  }
  const alignX = (r: Rect, lineW: number, a: string) => (a === 'right' ? r.x + r.w - lineW : a === 'center' ? r.x + (r.w - lineW) / 2 : r.x)

  // Brand mark or logo, at the size and place Claude chose. The headline keeps clear of it.
  const name = input.brand
  const mark = brandMark(ctx, name, S, comp.brand.size ? clamp(comp.brand.size, 0.015, 0.08) * short : undefined)
  const ax = clamp(comp.brand.x, m, 1 - m) * W
  const bx = clamp(comp.brand.align === 'right' ? ax - mark.w : comp.brand.align === 'center' ? ax - mark.w / 2 : ax, m * W, Math.max(m * W, W - m * W - mark.w))
  const by = clamp(comp.brand.y * H, safe * H, H - safe * H - mark.h)
  const markRect: Rect = { x: bx, y: by, w: mark.w, h: mark.h }

  // Headline: as big as its box allows.
  const hr = px(comp.headline)
  if (!locked.has('headline') && mark.w && overlaps(hr, { ...markRect, h: markRect.h + 20 * S }) && markRect.y <= hr.y + hr.h / 2) {
    const ny = markRect.y + markRect.h + 24 * S
    hr.h = Math.max(60 * S, hr.h - (ny - hr.y))
    hr.y = ny
  }
  /** Text beside the photo stays beside it, instead of running onto it with a backing. */
  const besidePhoto = (r: Rect) => {
    if (!photoRect || !overlaps(r, photoRect) || panels.some(p => p.opacity > 0.6 && inPanel(r.x + r.w / 2, r.y + r.h / 2, p))) return
    const gapX = 0.03 * W
    if (r.x < photoRect.x && photoRect.x - gapX - r.x >= r.w * 0.45) r.w = photoRect.x - gapX - r.x
    else if (r.x + r.w > photoRect.x + photoRect.w && r.x + r.w - (photoRect.x + photoRect.w + gapX) >= r.w * 0.45) {
      const right = r.x + r.w
      r.x = photoRect.x + photoRect.w + gapX
      r.w = right - r.x
    }
  }
  if (!locked.has('headline')) besidePhoto(hr)
  const headText = headlineInCase(input.headline, HEAD_CASE, comp.headline.upper)
  // Tight leading and slightly negative tracking, scaled to the size being tried.
  const headFont = (sz: number) => { setTracking(ctx, HEAD_TR * sz); return `${HEAD_W} ${sz}px ${HEAD}` }
  const head = fitInBox(ctx, headText, hr.w, hr.h, headFont, HEAD_LH, short * 0.22, 26 * S)
  setTracking(ctx, 0)
  const headUsed: Rect = { x: hr.x, y: hr.y, w: hr.w, h: head.h }
  const gap = 26 * S

  // Subline: keep it under the headline if the boxes collide. In a sliced subject's gap it is the big serif answer line.
  const answer = !!comp.photo?.slice
  const subFont = (sz: number) => (answer ? `400 ${sz}px 'DM Serif Display', Georgia, serif` : `400 ${sz}px ${BODY}`)
  let subRect: Rect | null = null
  let sub: ReturnType<typeof fitInBox> | null = null
  let subAlign = comp.subline?.align ?? 'left'
  if (comp.subline && input.subline.trim()) {
    const r = px(comp.subline)
    if (sliceGap && !locked.has('subline')) {
      // The answer line sits inside the slice's opening, centred under the lifted part.
      const g: Rect = sliceGap
      const w = Math.min(W * (1 - 2 * m), Math.max(r.w, g.w * 1.25))
      r.x = clamp(g.x + g.w / 2 - w / 2, m * W, W - m * W - w)
      r.w = w
      r.y = g.y + g.h * 0.1
      r.h = g.h * 0.8
      subAlign = 'center'
    }
    else if (!locked.has('subline')) besidePhoto(r)
    if (!sliceGap && !locked.has('subline') && overlaps(r, { ...headUsed, h: headUsed.h + gap })) {
      const ny = headUsed.y + headUsed.h + gap
      r.h = Math.max(40 * S, r.h - (ny - r.y))
      r.y = ny
    }
    sub = fitInBox(ctx, input.subline, r.w, r.h, subFont, 1.35, answer ? short * 0.085 : 38 * S, 16 * S)
    subRect = { ...r, h: sub.h }
  }

  // Button: below whatever text it would hit, and inside the canvas.
  const btn = input.cta.trim() ? ctaButton(ctx, input.cta, S) : null
  let btnRect: Rect | null = null
  if (btn) {
    const ax = clamp(comp.cta.x, m, 1 - m) * W
    let bx = comp.cta.align === 'right' ? ax - btn.w : comp.cta.align === 'center' ? ax - btn.w / 2 : ax
    bx = clamp(bx, m * W, W - m * W - btn.w)
    let by = clamp(comp.cta.y, safe, 1 - safe) * H
    const r0: Rect = { x: bx, y: by, w: btn.w, h: btn.h }
    if (!locked.has('cta')) for (const t of [headUsed, subRect]) if (t && overlaps(r0, { ...t, h: t.h + gap })) by = Math.max(by, t.y + t.h + gap)
    by = Math.min(by, H - safe * H - btn.h)
    btnRect = { x: bx, y: by, w: btn.w, h: btn.h }
  }

  // Front details and stickers, minus any that would cross the text: a decoration never runs through a word.
  const textRects: Rect[] = [markRect, ...(btnRect ? [btnRect] : [])]
  ctx.font = headFont(head.size)
  head.lines.forEach((l, i) => { const lw = ctx.measureText(l).width; textRects.push({ x: alignX(hr, lw, comp.headline.align), y: hr.y + i * head.size * HEAD_LH, w: lw, h: head.size }) })
  setTracking(ctx, 0)
  if (sub && subRect && comp.subline) {
    ctx.font = subFont(sub.size)
    sub.lines.forEach((l, i) => { const lw = ctx.measureText(l).width; textRects.push({ x: alignX(subRect!, lw, subAlign), y: subRect!.y + i * sub!.size * 1.35, w: lw, h: sub!.size }) })
  }
  // Placement pass: every front detail (rules, accents, stickers) is measured, grouped with the details
  // it touches, and a whole group is left out if any part would cross text. Arrows must point at something.
  type Deco = { id: string, name: string, r: Rect, draw: () => void, arrowHead?: { x: number, y: number }, label?: boolean }
  const grow = (r: Rect, d: number): Rect => ({ x: r.x - d, y: r.y - d, w: r.w + 2 * d, h: r.h + 2 * d })
  const decos: Deco[] = []
  for (const p of rules) {
    const r = panelPx(p)
    decos.push({ id: `panels.${comp.panels.indexOf(p)}`, name: 'Line', r, draw: () => { ctx.globalAlpha = clamp(p.opacity, 0.1, 1); ctx.fillStyle = pal[p.color] ?? pal.accent; ctx.fillRect(r.x, r.y, r.w, r.h); ctx.globalAlpha = 1 } })
  }
  ;(comp.accents ?? []).slice(0, 8).forEach((a, ai) => {
    if (a.layer === 'behind') return
    if (a.kind === 'crop-marks') { accent(ctx, a, W, H, short, pal); return }
    const sz = clamp(a.size, 0.01, 0.3) * short
    decos.push({ id: `accents.${ai}`, name: 'Detail', r: { x: a.x * W - sz / 2, y: a.y * H - sz / 2, w: sz, h: sz }, draw: () => accent(ctx, a, W, H, short, pal) })
  })
  for (const [si, st] of comp.stickers.slice(0, 4).entries()) {
    if (!st.text.trim() && st.kind !== 'arrow') continue
    const sw = clamp(st.size, 0.1, 0.42) * W
    const c = stickerCentre(st, W, H)
    if (st.kind === 'arrow') {
      const ang = clamp(st.rotate, -180, 180) * Math.PI / 180
      const hx = sw / 2
      const hy = -sw * 0.05
      const head = { x: c.x + hx * Math.cos(ang) - hy * Math.sin(ang), y: c.y + hx * Math.sin(ang) + hy * Math.cos(ang) }
      const tail = { x: 2 * c.x - head.x, y: 2 * c.y - head.y }
      const e = sw * 0.1
      const r = { x: Math.min(head.x, tail.x) - e, y: Math.min(head.y, tail.y) - e, w: Math.abs(head.x - tail.x) + 2 * e, h: Math.abs(head.y - tail.y) + 2 * e }
      decos.push({ id: `stickers.${si}`, name: 'Arrow', r, draw: () => sticker(ctx, st, W, H, S, pal), arrowHead: head })
    }
    else {
      // A label carries content, so it is nudged clear of the text before it would be dropped.
      const box = (x: number, y: number): Rect => ({ x: x - sw / 2, y: y - sw * 0.22, w: sw, h: sw * 0.44 })
      let at = c
      if (!locked.has(`stickers.${si}`) && textRects.some(t => overlaps(box(c.x, c.y), grow(t, 14 * S)))) {
        for (const d of [0.04, 0.08, 0.12, 0.16]) {
          const k = d * short
          const spot = [{ x: c.x, y: c.y - k }, { x: c.x, y: c.y + k }, { x: c.x + k, y: c.y }, { x: c.x - k, y: c.y }]
            .find(q => q.x - sw / 2 > 0.03 * W && q.x + sw / 2 < 0.97 * W && q.y - sw * 0.22 > 0.03 * H && q.y + sw * 0.22 < 0.97 * H && !textRects.some(t => overlaps(box(q.x, q.y), grow(t, 14 * S))))
          if (spot) { at = spot; break }
        }
      }
      const moved = { ...st, x: at.x / W, y: at.y / H }
      decos.push({ id: `stickers.${si}`, name: 'Label', r: box(at.x, at.y), draw: () => sticker(ctx, moved, W, H, S, pal), label: true })
    }
  }
  // Group details that touch each other (a tick cluster, a rule with its end dots).
  const group = decos.map((_, i) => i)
  const find = (i: number): number => (group[i] === i ? i : (group[i] = find(group[i]!)))
  const near = 0.025 * short
  // Labels (pills, badges) stand alone: they are judged on their own.
  for (let i = 0; i < decos.length; i++) for (let j = i + 1; j < decos.length; j++) if (!decos[i]!.label && !decos[j]!.label && overlaps(grow(decos[i]!.r, near), decos[j]!.r)) group[find(i)] = find(j)
  const textPad = 14 * S
  const hitsText = (r: Rect) => textRects.some(t => overlaps(r, grow(t, textPad)))
  /** Distance from a point to a box (0 inside). */
  const dist = (pt: { x: number, y: number }, r: Rect) => Math.hypot(Math.max(r.x - pt.x, 0, pt.x - r.x - r.w), Math.max(r.y - pt.y, 0, pt.y - r.y - r.h))
  const targets = [...photoRects, ...textRects, ...decos.filter(d => !d.arrowHead).map(d => d.r)]
  const bad = new Set<number>()
  decos.forEach((d, i) => {
    if (locked.has(d.id)) return
    if (hitsText(d.r)) bad.add(find(i))
    if (d.arrowHead && !targets.some(t => dist(d.arrowHead!, t) < 0.06 * short)) bad.add(find(i))
  })
  // Anything placed by hand is drawn where the client put it.
  decos.forEach((d, i) => { if (locked.has(d.id) || !bad.has(find(i))) { d.draw(); hit(d.id, d.name, d.r) } })

  hit('headline', 'Headline', { x: hr.x, y: hr.y, w: hr.w, h: Math.max(head.h, head.size) })
  if (subRect) hit('subline', 'Second line', subRect)
  if (btnRect) hit('cta', 'Button', btnRect, false)
  if (mark.w) hit('brand', input.logo ? 'Logo' : 'Business name', markRect)

  // Draw the text.
  backing(headUsed)
  const headInk = inkOn(behind(hr.x + hr.w / 2, hr.y + head.h / 2).color)
  ctx.textBaseline = 'top'
  ctx.font = headFont(head.size)
  ctx.fillStyle = headInk
  head.lines.forEach((l, i) => ctx.fillText(l, alignX(hr, ctx.measureText(l).width, comp.headline.align), hr.y + i * head.size * HEAD_LH))
  setTracking(ctx, 0)

  if (sub && subRect && comp.subline) {
    backing(subRect)
    ctx.font = subFont(sub.size)
    ctx.fillStyle = inkOn(behind(subRect.x + subRect.w / 2, subRect.y + subRect.h / 2).color)
    ctx.globalAlpha = answer ? 1 : 0.9
    sub.lines.forEach((l, i) => ctx.fillText(l, alignX(subRect!, ctx.measureText(l).width, subAlign), subRect!.y + i * sub!.size * 1.35))
    ctx.globalAlpha = 1
  }

  if (btn && btnRect) {
    const under = behind(btnRect.x + btnRect.w / 2, btnRect.y + btnRect.h / 2)
    if (under.photo) backing(btnRect)
    const bg = under.photo ? pal.bg : under.color
    // A filled button on a panel of the same colour would vanish: use the text colour instead.
    const accent = contrast(pal.accent, bg) < 1.6 ? inkOn(bg) : pal.accent
    btn.draw(btnRect.x, btnRect.y, inkOn(bg), accent)
  }

  // Brand mark or logo (placed above; drawn last).
  const bUnder = behind(bx + mark.w / 2, by + mark.h / 2)
  if (bUnder.photo) backing(markRect)
  const markBg = bUnder.photo ? pal.bg : bUnder.color
  mark.draw(bx, by, inkOn(markBg), pal.accent, markBg)
}

/** Draws a finished social creative onto `canvas` at exactly width x height pixels. */
export function renderCreative(canvas: HTMLCanvasElement, width: number, height: number, input: RenderInput): Hit[] {
  HITS = []
  canvas.width = width
  canvas.height = height
  const face = TYPEFACES[input.typeface ?? 'modern'] ?? TYPEFACES.modern
  HEAD = `"${face.family}"`
  HEAD_W = face.weight
  HEAD_LH = face.leading
  HEAD_TR = face.track
  HEAD_CASE = input.headlineCase
  CTA = input.ctaStyle ?? 'pill'
  // No button: the call to action lives in the caption.
  if (CTA === 'none') input = { ...input, cta: '' }
  if (input.brandStyle) BRAND = input.brandStyle
  else BRAND = { font: 'body', weight: 'bold', upper: false, spacing: 'normal', color: 'ink', frame: 'none' }
  LOGO = input.logo && input.logo.complete && input.logo.naturalWidth ? input.logo : null
  const ctx = canvas.getContext('2d')
  if (!ctx) return []
  const W = width
  const H = height
  const pal: Palette = {
    bg: hexOr(input.palette.bg, '#141416'),
    ink: hexOr(input.palette.ink, '#f2efe9'),
    accent: hexOr(input.palette.accent, '#ff5a1f'),
  }
  if (contrast(pal.bg, pal.ink) < 4.5) pal.ink = textOn(pal.bg)

  const S = Math.min(W, H * 1.15) / 1080
  const pad = 72 * S
  const landscape = W / H > 1.25
  const tall = H / W > 1.4
  const t = { headline: input.headline, subline: input.subline, cta: input.cta }
  const photo = input.photo && input.photo.complete && input.photo.naturalWidth ? input.photo : null

  const visual = (x: number, y: number, w: number, h: number, r: number) => {
    ctx.save()
    rrect(ctx, x, y, w, h, r)
    ctx.clip()
    if (photo) cover(ctx, photo, x, y, w, h)
    else art(ctx, x, y, w, h, pal, input.seed, input.backdrop, input.illustration)
    ctx.restore()
  }

  ctx.fillStyle = pal.bg
  ctx.fillRect(0, 0, W, H)

  let layout: LayoutKey = input.layout
  if (layout.startsWith('design-')) {
    const list = input.compositions ?? []
    // Only a composition made for this shape; another shape's would crowd or overlap.
    const comp = list.find(c => c.aspect === aspectOf(W, H))
    if (comp) { drawComposed(ctx, W, H, S, pal, comp, input, photo); return HITS }
    layout = input.fallbackLayout ?? 'poster'
  }

  switch (layout) {
    case 'overlay': {
      visual(0, 0, W, H, 0)
      const g = ctx.createLinearGradient(0, H * 0.25, 0, H)
      g.addColorStop(0, 'rgba(0,0,0,0)')
      g.addColorStop(1, 'rgba(0,0,0,.82)')
      ctx.fillStyle = g
      ctx.fillRect(0, 0, W, H)
      const b = fittedBlock(ctx, t, landscape ? W * 0.62 : W - 2 * pad, S, '#ffffff', pal.accent, { headSize: tall ? 118 : 100 }, H - 3 * pad)
      b.draw(pad, H - pad - b.h)
      brandTag(ctx, input.brand, pad, pad, S, '#ffffff', pal.accent)
      break
    }
    case 'split': {
      if (landscape) {
        const px = W * 0.5
        visual(0, 0, px, H, 0)
        const b = fittedBlock(ctx, t, W - px - 2 * pad, S, pal.ink, pal.accent, { headSize: 80, maxLines: 4 }, H - 3 * pad)
        brandTag(ctx, input.brand, px + pad, pad, S, pal.ink, pal.accent)
        b.draw(px + pad, Math.max(pad * 2, (H - b.h) / 2 + pad * 0.4))
      }
      else {
        const ph = H * (tall ? 0.56 : 0.54)
        visual(0, 0, W, ph, 0)
        const b = fittedBlock(ctx, t, W - 2 * pad, S, pal.ink, pal.accent, { headSize: tall ? 104 : 84, subLines: 2 }, H - ph - pad * 1.6)
        b.draw(pad, ph + Math.max(pad * 0.8, (H - ph - b.h) / 2))
        brandTag(ctx, input.brand, pad, pad, S, '#ffffff', pal.accent)
      }
      break
    }
    case 'frame': {
      brandTag(ctx, input.brand, pad, pad, S, pal.ink, pal.accent)
      let cx: number, cy: number, cw: number, chh: number
      if (landscape) {
        cx = W * 0.52
        cy = pad
        cw = W - cx - pad
        chh = H - 2 * pad
        const b = fittedBlock(ctx, t, cx - 2 * pad, S, pal.ink, pal.accent, { headSize: 76, maxLines: 4 }, H - 3 * pad)
        b.draw(pad, Math.max(pad * 2, (H - b.h) / 2 + pad * 0.3))
      }
      else {
        cx = pad
        cy = pad * 2
        cw = W - 2 * pad
        chh = (H - cy) * (tall ? 0.56 : 0.5)
        const b = fittedBlock(ctx, t, W - 2 * pad, S, pal.ink, pal.accent, { headSize: tall ? 100 : 80, subLines: 2 }, H - cy - chh - pad * 1.4)
        b.draw(pad, cy + chh + Math.max(pad * 0.7, (H - cy - chh - b.h) / 2))
      }
      visual(cx, cy, cw, chh, 44 * S)
      break
    }
    case 'poster': {
      art(ctx, 0, 0, W, H, { ...pal, accent: input.backdrop && input.backdrop !== 'glow' ? pal.accent : pal.bg }, input.seed, input.backdrop, input.illustration)
      if (input.backdrop && input.backdrop !== 'glow') {
        // Keep the giant headline readable over busier backgrounds.
        ctx.fillStyle = `${pal.bg}${input.backdrop === 'illustration' && input.illustration ? '73' : 'b3'}`
        ctx.fillRect(0, 0, W, H)
      }
      brandTag(ctx, input.brand, pad, pad, S, pal.ink, pal.accent)
      // Three zones that never overlap: headline on top, then the photo (bottom right)
      // with the subline and button beside it. The headline shrinks to fit its zone.
      const cs = landscape ? H * 0.5 : Math.min(W, H) * (tall ? 0.46 : 0.4)
      const cx = W - pad - cs
      const cy = H - pad - cs
      const headTop = pad * 2.2
      const gap = 36 * S
      const headW = W - 2 * pad
      const maxLines = landscape ? 2 : 4
      let size = (landscape ? 120 : 170)
      let head = textBlock(ctx, { headline: t.headline }, headW, S, pal.ink, pal.accent, { headSize: size, maxLines })
      while (headTop + head.h > cy - gap && size > 40) {
        size *= 0.9
        head = textBlock(ctx, { headline: t.headline }, headW, S, pal.ink, pal.accent, { headSize: size, maxLines })
      }
      head.draw(pad, headTop)
      visual(cx, cy, cs, cs, cs * 0.14)
      const sideW = Math.max(200 * S, cx - 2 * pad)
      let subLines = 4
      let sb = textBlock(ctx, { subline: t.subline, cta: t.cta }, sideW, S, pal.ink, pal.accent, { subSize: 30, subLines })
      while (sb.h > cs && subLines > 1) {
        subLines--
        sb = textBlock(ctx, { subline: t.subline, cta: t.cta }, sideW, S, pal.ink, pal.accent, { subSize: 30, subLines })
      }
      sb.draw(pad, H - pad - sb.h)
      break
    }
  }
  return []
}

export async function loadCanvasFonts() {
  if (typeof document === 'undefined') return
  try {
    await Promise.all([
      ...Object.values(TYPEFACES).map(t => document.fonts.load(`${t.weight} 80px "${t.family}"`)),
      document.fonts.load(`400 30px ${BODY}`),
      document.fonts.load(`400 80px ${SCRIPT}`),
      document.fonts.load(`600 30px ${BODY}`),
    ])
  }
  catch {}
}

/** Downscales an image to at most `max` px on its long side and returns base64 JPEG. */
export function imageToBase64(img: HTMLImageElement, max = 1024): string {
  const s = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight))
  const c = document.createElement('canvas')
  c.width = Math.round(img.naturalWidth * s)
  c.height = Math.round(img.naturalHeight * s)
  c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height)
  return c.toDataURL('image/jpeg', 0.85).split(',')[1] ?? ''
}
