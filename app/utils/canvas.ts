import type { BrandMark, CtaStyle, LayoutKey, TypefaceKey } from '#shared/types/creative'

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
  brandMark?: BrandMark
  /** The client's logo, already loaded. Replaces the brand mark. */
  logo?: HTMLImageElement | null
}

type Ctx = CanvasRenderingContext2D
/** Headline typefaces Claude chooses from (all loaded from Google Fonts in nuxt.config). */
export const TYPEFACES: Record<TypefaceKey, { family: string, weight: number }> = {
  modern: { family: 'Unbounded', weight: 700 },
  editorial: { family: 'Fraunces', weight: 700 },
  friendly: { family: 'Fredoka', weight: 600 },
  classic: { family: 'Playfair Display', weight: 700 },
  condensed: { family: 'Anton', weight: 400 },
}
// Set per render from the creative's typeface.
let HEAD = `"${TYPEFACES.modern.family}"`
let HEAD_W = TYPEFACES.modern.weight
const BODY = '"Inter Tight"'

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

function cover(ctx: Ctx, img: HTMLImageElement, x: number, y: number, w: number, h: number) {
  const r = Math.max(w / img.naturalWidth, h / img.naturalHeight)
  const iw = img.naturalWidth * r
  const ih = img.naturalHeight * r
  ctx.drawImage(img, x + (w - iw) / 2, y + (h - ih) / 2, iw, ih)
}

/** Branded abstract backgrounds used when no photo is available. */
export type Backdrop = 'illustration' | 'glow' | 'mesh' | 'grid' | 'stripes' | 'dots' | 'waves' | 'burst'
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
  const hl = head.size * 1.06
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
let MARK: BrandMark = 'dot'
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

/** The logo if there is one, else the business name in the brand mark Claude chose. */
function brandTag(ctx: Ctx, name: string, x: number, y: number, S: number, ink: string, accent: string) {
  if (LOGO && LOGO.naturalWidth) {
    const maxH = 58 * S
    const maxW = 280 * S
    const sc = Math.min(maxH / LOGO.naturalHeight, maxW / LOGO.naturalWidth)
    const w = LOGO.naturalWidth * sc
    const h = LOGO.naturalHeight * sc
    // `ink` is light on dark backgrounds. A logo that would vanish gets a chip behind it.
    const darkBg = lum(ink) > 0.5
    const l = logoLum(LOGO)
    const needsChip = (darkBg && l < 0.3) || (!darkBg && l > 0.75)
    const top = y - 10 * S
    if (needsChip) {
      const p = 14 * S
      rrect(ctx, x - p, top - p * 0.7, w + 2 * p, h + 1.4 * p, 14 * S)
      ctx.fillStyle = darkBg ? '#ffffff' : '#141416'
      ctx.fill()
    }
    ctx.drawImage(LOGO, x, top, w, h)
    return
  }
  if (!name) return
  ctx.save()
  ctx.textBaseline = 'middle'
  const cy = y + 13 * S
  const setSpacing = (px: number) => { if ('letterSpacing' in ctx) (ctx as Ctx & { letterSpacing: string }).letterSpacing = `${px}px` }
  switch (MARK) {
    case 'wordmark': {
      ctx.fillStyle = ink
      ctx.font = `${HEAD_W} ${38 * S}px ${HEAD}`
      ctx.fillText(name, x, cy + 2 * S)
      break
    }
    case 'boxed': {
      const up = name.toUpperCase()
      ctx.font = `600 ${21 * S}px ${BODY}`
      setSpacing(3 * S)
      const w = ctx.measureText(up).width + 30 * S
      ctx.strokeStyle = ink
      ctx.lineWidth = 2 * S
      ctx.strokeRect(x, cy - 22 * S, w, 44 * S)
      ctx.fillStyle = ink
      ctx.fillText(up, x + 15 * S, cy + 1 * S)
      setSpacing(0)
      break
    }
    case 'bar': {
      ctx.fillStyle = accent
      ctx.fillRect(x, cy - 20 * S, 7 * S, 40 * S)
      ctx.fillStyle = ink
      ctx.font = `700 ${22 * S}px ${BODY}`
      setSpacing(2.5 * S)
      ctx.fillText(name.toUpperCase(), x + 22 * S, cy + 1 * S)
      setSpacing(0)
      break
    }
    case 'monogram': {
      const initials = name.split(/\s+/).filter(w => /[a-z0-9]/i.test(w)).slice(0, 2).map(w => w.replace(/[^a-z0-9]/gi, '')[0] ?? '').join('').toUpperCase() || name[0]!.toUpperCase()
      const r = 24 * S
      ctx.fillStyle = accent
      ctx.beginPath()
      ctx.arc(x + r, cy, r, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = textOn(accent)
      ctx.font = `${HEAD_W} ${(initials.length > 1 ? 19 : 24) * S}px ${HEAD}`
      ctx.textAlign = 'center'
      ctx.fillText(initials, x + r, cy + 1.5 * S)
      ctx.textAlign = 'left'
      ctx.fillStyle = ink
      ctx.font = `600 ${26 * S}px ${BODY}`
      ctx.fillText(name, x + 2 * r + 14 * S, cy + 1 * S)
      break
    }
    default: {
      ctx.fillStyle = accent
      ctx.beginPath()
      ctx.arc(x + 9 * S, y + 12 * S, 9 * S, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = ink
      ctx.font = `600 ${26 * S}px ${BODY}`
      ctx.fillText(name, x + 28 * S, cy)
    }
  }
  ctx.restore()
}

/** Draws a finished social creative onto `canvas` at exactly width x height pixels. */
export function renderCreative(canvas: HTMLCanvasElement, width: number, height: number, input: RenderInput) {
  canvas.width = width
  canvas.height = height
  const face = TYPEFACES[input.typeface ?? 'modern'] ?? TYPEFACES.modern
  HEAD = `"${face.family}"`
  HEAD_W = face.weight
  CTA = input.ctaStyle ?? 'pill'
  MARK = input.brandMark ?? 'dot'
  LOGO = input.logo && input.logo.complete && input.logo.naturalWidth ? input.logo : null
  const ctx = canvas.getContext('2d')
  if (!ctx) return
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

  switch (input.layout) {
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
      const r = 40 * S
      const ox = cx + cw - r - 24 * S
      const oy = cy + r + 24 * S
      ctx.fillStyle = pal.accent
      ctx.beginPath()
      ctx.arc(ox, oy, r, 0, Math.PI * 2)
      ctx.fill()
      ctx.strokeStyle = textOn(pal.accent)
      ctx.lineWidth = 4 * S
      ctx.lineCap = 'round'
      ctx.beginPath()
      ctx.moveTo(ox - 12 * S, oy + 12 * S)
      ctx.lineTo(ox + 12 * S, oy - 12 * S)
      ctx.moveTo(ox - 6 * S, oy - 12 * S)
      ctx.lineTo(ox + 12 * S, oy - 12 * S)
      ctx.lineTo(ox + 12 * S, oy + 6 * S)
      ctx.stroke()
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
}

export async function loadCanvasFonts() {
  if (typeof document === 'undefined') return
  try {
    await Promise.all([
      ...Object.values(TYPEFACES).map(t => document.fonts.load(`${t.weight} 80px "${t.family}"`)),
      document.fonts.load(`400 30px ${BODY}`),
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
