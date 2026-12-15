import type { LayoutKey } from '#shared/types/creative'

export interface Palette { bg: string, ink: string, accent: string }
export interface RenderInput {
  headline: string
  subline: string
  cta: string
  palette: Palette
  layout: LayoutKey
  brand: string
  seed: number
  photo?: HTMLImageElement | null
}

type Ctx = CanvasRenderingContext2D
const HEAD = 'Unbounded'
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
    ctx.font = `700 ${s}px ${HEAD}`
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

/** Branded abstract background used when no photo is available. */
function art(ctx: Ctx, x: number, y: number, w: number, h: number, pal: Palette, seed: number) {
  const R = rng(seed)
  ctx.save()
  ctx.beginPath()
  ctx.rect(x, y, w, h)
  ctx.clip()
  ctx.fillStyle = pal.bg
  ctx.fillRect(x, y, w, h)
  const m = Math.max(w, h)
  for (let i = 0; i < 4; i++) {
    const cx = x + w * (0.2 + R() * 0.8)
    const cy = y + h * (0.1 + R() * 0.9)
    const r = m * (0.35 + R() * 0.45)
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r)
    const c = i % 2 ? pal.ink : pal.accent
    g.addColorStop(0, c + (i % 2 ? '2a' : 'cc'))
    g.addColorStop(1, `${c}00`)
    ctx.fillStyle = g
    ctx.fillRect(x, y, w, h)
  }
  ctx.strokeStyle = `${pal.ink}1c`
  ctx.lineWidth = Math.max(1, m / 600)
  const cx = x + w * (0.55 + R() * 0.4)
  const cy = y + h * (0.2 + R() * 0.4)
  for (let r = m * 0.08; r < m * 1.2; r += m * 0.06) {
    ctx.beginPath()
    ctx.arc(cx, cy, r, 0, Math.PI * 2)
    ctx.stroke()
  }
  ctx.restore()
}

interface BlockOpts { headSize?: number, maxLines?: number, subSize?: number, subLines?: number }
function textBlock(ctx: Ctx, t: { headline?: string, subline?: string, cta?: string }, w: number, S: number, ink: string, accent: string, o: BlockOpts = {}) {
  const head = t.headline ? fit(ctx, t.headline, w, o.maxLines ?? 3, (o.headSize ?? 96) * S, 30 * S) : { size: 0, lines: [] as string[] }
  const hl = head.size * 1.06
  const ss = (o.subSize ?? 32) * S
  ctx.font = `400 ${ss}px ${BODY}`
  const sub = t.subline ? wrap(ctx, t.subline, Math.min(w, 900 * S)).slice(0, o.subLines ?? 3) : []
  const cs = 28 * S
  ctx.font = `600 ${cs}px ${BODY}`
  const ctaText = t.cta ? `${t.cta}  ↗` : ''
  const cw = ctx.measureText(ctaText).width + cs * 1.8
  const ch = cs * 2.3
  const gap = 30 * S
  const h = head.lines.length * hl + (sub.length ? (head.lines.length ? gap : 0) + sub.length * ss * 1.35 : 0) + (ctaText ? gap * 1.3 + ch : 0)

  return {
    h,
    draw(x: number, y: number) {
      ctx.textBaseline = 'top'
      ctx.fillStyle = ink
      ctx.font = `700 ${head.size}px ${HEAD}`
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
      if (ctaText) {
        y += gap * 1.3
        rrect(ctx, x, y, cw, ch, ch / 2)
        ctx.fillStyle = accent
        ctx.fill()
        ctx.fillStyle = textOn(accent)
        ctx.font = `600 ${cs}px ${BODY}`
        ctx.textBaseline = 'middle'
        ctx.fillText(ctaText, x + cs * 0.9, y + ch / 2 + 1)
        ctx.textBaseline = 'top'
      }
    },
  }
}

function brandTag(ctx: Ctx, name: string, x: number, y: number, S: number, ink: string, accent: string) {
  if (!name) return
  ctx.textBaseline = 'middle'
  ctx.fillStyle = accent
  ctx.beginPath()
  ctx.arc(x + 9 * S, y + 12 * S, 9 * S, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = ink
  ctx.font = `600 ${26 * S}px ${BODY}`
  ctx.fillText(name, x + 28 * S, y + 13 * S)
  ctx.textBaseline = 'top'
}

/** Draws a finished social creative onto `canvas` at exactly width x height pixels. */
export function renderCreative(canvas: HTMLCanvasElement, width: number, height: number, input: RenderInput) {
  canvas.width = width
  canvas.height = height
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
    else art(ctx, x, y, w, h, pal, input.seed)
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
      const b = textBlock(ctx, t, landscape ? W * 0.62 : W - 2 * pad, S, '#ffffff', pal.accent, { headSize: tall ? 118 : 100 })
      b.draw(pad, H - pad - b.h)
      brandTag(ctx, input.brand, pad, pad, S, '#ffffff', pal.accent)
      break
    }
    case 'split': {
      if (landscape) {
        const px = W * 0.5
        visual(0, 0, px, H, 0)
        const b = textBlock(ctx, t, W - px - 2 * pad, S, pal.ink, pal.accent, { headSize: 80, maxLines: 4 })
        brandTag(ctx, input.brand, px + pad, pad, S, pal.ink, pal.accent)
        b.draw(px + pad, Math.max(pad * 2, (H - b.h) / 2 + pad * 0.4))
      }
      else {
        const ph = H * (tall ? 0.56 : 0.54)
        visual(0, 0, W, ph, 0)
        const b = textBlock(ctx, t, W - 2 * pad, S, pal.ink, pal.accent, { headSize: tall ? 104 : 84, subLines: 2 })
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
        const b = textBlock(ctx, t, cx - 2 * pad, S, pal.ink, pal.accent, { headSize: 76, maxLines: 4 })
        b.draw(pad, Math.max(pad * 2, (H - b.h) / 2 + pad * 0.3))
      }
      else {
        cx = pad
        cy = pad * 2
        cw = W - 2 * pad
        chh = (H - cy) * (tall ? 0.56 : 0.5)
        const b = textBlock(ctx, t, W - 2 * pad, S, pal.ink, pal.accent, { headSize: tall ? 100 : 80, subLines: 2 })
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
      art(ctx, 0, 0, W, H, { ...pal, accent: pal.bg }, input.seed)
      brandTag(ctx, input.brand, pad, pad, S, pal.ink, pal.accent)
      const cs = landscape ? H * 0.62 : Math.min(W, H) * 0.44
      const cx = W - pad - cs
      const cy = H - pad - cs
      textBlock(ctx, { headline: t.headline }, W - 2 * pad, S, pal.ink, pal.accent, { headSize: landscape ? 120 : 170, maxLines: landscape ? 2 : 4 }).draw(pad, pad * 2)
      visual(cx, cy, cs, cs, cs * 0.14)
      const sb = textBlock(ctx, { subline: t.subline, cta: t.cta }, Math.max(200 * S, cx - 2 * pad), S, pal.ink, pal.accent, { subSize: 30, subLines: 4 })
      sb.draw(pad, H - pad - sb.h)
      break
    }
  }
}

export async function loadCanvasFonts() {
  if (typeof document === 'undefined') return
  try {
    await Promise.all([
      document.fonts.load(`700 80px ${HEAD}`),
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
