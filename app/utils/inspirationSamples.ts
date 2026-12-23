import type { Composition } from '#shared/types/creative'

/**
 * Square sample compositions for the inspiration gallery, drawn live by our own renderer.
 * Original layouts: no third-party images.
 */
type Sample = { headline: string, subline: string, brand: string, comp: Composition, vibrant?: boolean }

const base = { aspect: 'square' as const, dim: 0, cta: { x: 0.07, y: 0.9, align: 'left' as const }, panels: [], stickers: [] }

export const INSPIRATION_SAMPLES: Record<string, Sample> = {
  'product-hero': {
    headline: 'Cold brew, slow made', subline: '', brand: 'Kape',
    comp: { ...base, photo: { x: 0.24, y: 0.3, w: 0.52, h: 0.7, shape: 'rect', rotate: 0 }, headline: { x: 0.07, y: 0.08, w: 0.86, h: 0.18, align: 'center', upper: false }, subline: null, brand: { x: 0.93, y: 0.92, align: 'right', size: 0.028 }, stickers: [{ kind: 'pill', text: '12 hour steep', x: 0.84, y: 0.5, size: 0.16, rotate: 0, color: 'accent' }, { kind: 'pill', text: 'small batch', x: 0.16, y: 0.62, size: 0.16, rotate: 0, color: 'ink' }] },
  },
  'diagonal-echo': {
    headline: 'Stay cold', subline: '', brand: 'Kape',
    comp: { ...base, photo: { x: 0.26, y: 0.22, w: 0.48, h: 0.72, shape: 'rect', rotate: 4 }, panels: [{ x: 0, y: 0.5, w: 1, h: 0.5, color: 'accent', radius: 0, opacity: 1, points: [0, 0.62, 1, 0.38, 1, 1, 0, 1] }, { x: 0, y: 0, w: 0.3, h: 0.3, color: 'ink', radius: 0, opacity: 0.12, points: [0, 0, 0.42, 0, 0, 0.3] }], echo: { text: 'cold', rows: 4, y: 0.52, size: 0.2, color: 'ink', style: 'alternate', layer: 'behind' }, accents: [{ kind: 'crop-marks', x: 0.05, y: 0.05, size: 0.05, color: 'ink' }, { kind: 'crosshair', x: 0.85, y: 0.2, size: 0.07, color: 'ink' }, { kind: 'droplet', x: 0.8, y: 0.66, size: 0.04, color: 'bg' }, { kind: 'droplet', x: 0.86, y: 0.74, size: 0.028, color: 'bg' }], headline: { x: 0.08, y: 0.08, w: 0.6, h: 0.1, align: 'left', upper: true }, subline: null, brand: { x: 0.92, y: 0.9, align: 'right', size: 0.026 } },
  },
  'type-behind': {
    headline: 'New season drop', subline: '', brand: 'Kape',
    comp: { ...base, photo: { x: 0.25, y: 0.24, w: 0.5, h: 0.76, shape: 'rect', rotate: 0 }, bigWords: [{ text: 'fresh', x: 0.5, y: 0.5, size: 0.42, rotate: 0, color: 'accent', layer: 'behind', font: 'headline' }, { text: 'just in', x: 0.16, y: 0.88, size: 0.08, rotate: -8, color: 'ink', layer: 'front', font: 'script' }], headline: { x: 0.07, y: 0.07, w: 0.6, h: 0.08, align: 'left', upper: false }, subline: null, brand: { x: 0.93, y: 0.07, align: 'right', size: 0.028 }, stickers: [{ kind: 'arrow', text: '', x: 0.15, y: 0.74, size: 0.13, rotate: -20, color: 'ink' }] },
  },
  'polaroid-recap': {
    headline: 'That was a night', subline: '', brand: 'Studio',
    comp: { ...base, photo: { x: 0.52, y: 0.42, w: 0.38, h: 0.46, shape: 'polaroid', rotate: 6 }, photos: [{ index: 1, x: 0.08, y: 0.4, w: 0.36, h: 0.44, shape: 'polaroid', rotate: -7 }, { index: 2, x: 0.3, y: 0.52, w: 0.32, h: 0.4, shape: 'polaroid', rotate: 2 }], bigWords: [{ text: 'recap', x: 0.5, y: 0.27, size: 0.26, rotate: 0, color: 'accent', layer: 'behind', font: 'headline' }], headline: { x: 0.07, y: 0.05, w: 0.55, h: 0.06, align: 'left', upper: false }, subline: null, brand: { x: 0.93, y: 0.94, align: 'right', size: 0.026 }, stickers: [{ kind: 'arrow', text: 'us!', x: 0.86, y: 0.36, size: 0.13, rotate: 130, color: 'ink' }] },
  },
  'menu-grid': {
    headline: 'Our services', subline: 'Cuts · Colour · Styling · Treatments', brand: 'Salon',
    comp: { ...base, photo: { x: 0.43, y: 0, w: 0.57, h: 0.5, shape: 'rect', rotate: 0 }, photos: [{ index: 1, x: 0.43, y: 0.505, w: 0.28, h: 0.495, shape: 'rect', rotate: 0 }, { index: 2, x: 0.715, y: 0.505, w: 0.285, h: 0.495, shape: 'rect', rotate: 0 }], panels: [{ x: 0, y: 0, w: 0.425, h: 1, color: 'accent', radius: 0, opacity: 1 }], headline: { x: 0.06, y: 0.18, w: 0.32, h: 0.3, align: 'left', upper: false }, subline: { x: 0.06, y: 0.55, w: 0.32, h: 0.16, align: 'left' }, brand: { x: 0.06, y: 0.07, align: 'left', size: 0.03 } },
  },
  'mono-grid': {
    headline: 'Quiet confidence', subline: '', brand: 'Atelier',
    comp: { ...base, photo: { x: 0.5, y: 0, w: 0.5, h: 0.62, shape: 'rect', rotate: 0, mono: true }, photos: [{ index: 1, x: 0.5, y: 0.625, w: 0.245, h: 0.375, shape: 'rect', rotate: 0, mono: true }, { index: 2, x: 0.755, y: 0.625, w: 0.245, h: 0.375, shape: 'rect', rotate: 0, mono: true }], panels: [{ x: 0.07, y: 0.62, w: 0.36, h: 0.004, color: 'ink', radius: 0, opacity: 1 }], headline: { x: 0.07, y: 0.28, w: 0.38, h: 0.3, align: 'left', upper: false }, subline: null, brand: { x: 0.07, y: 0.07, align: 'left', size: 0.032 }, stickers: [{ kind: 'pill', text: 'book now', x: 0.18, y: 0.72, size: 0.16, rotate: 0, color: 'accent' }] },
  },
  'editorial-value': {
    headline: 'Clear strategy', subline: 'Plans your team can actually follow.', brand: 'Northmark',
    comp: { ...base, photo: null, bigWords: [{ text: 'clarity', x: 0.5, y: 0.48, size: 0.26, rotate: 0, color: 'accent', layer: 'behind', font: 'headline', outline: true }], headline: { x: 0.07, y: 0.12, w: 0.86, h: 0.14, align: 'left', upper: false }, subline: { x: 0.07, y: 0.72, w: 0.6, h: 0.08, align: 'left' }, brand: { x: 0.07, y: 0.92, align: 'left', size: 0.03 }, panels: [{ x: 0.07, y: 0.68, w: 0.86, h: 0.004, color: 'ink', radius: 0, opacity: 1 }] },
  },
  'vibrant-poster': {
    headline: 'Summer sip', subline: '', brand: 'Juicy',
    vibrant: true,
    comp: { ...base, photo: { x: 0.08, y: 0.34, w: 0.56, h: 0.66, shape: 'rect', rotate: 0 }, headline: { x: 0.42, y: 0.08, w: 0.51, h: 0.26, align: 'right', upper: false }, subline: null, brand: { x: 0.9, y: 0.9, align: 'center', size: 0.03 }, panels: [{ x: 0.76, y: 0.8, w: 0.3, h: 0.25, color: 'accent', radius: 0.12, opacity: 1 }], stickers: [{ kind: 'pill', text: 'new', x: 0.84, y: 0.42, size: 0.12, rotate: 0, color: 'ink' }] },
  },
  'sticker-cutout': {
    headline: 'Your next step', subline: '', brand: 'Coach',
    comp: { ...base, photo: { x: 0.24, y: 0.3, w: 0.52, h: 0.7, shape: 'rect', rotate: 0, outline: true }, bigWords: [{ text: 'Hi, I\'m Ana', x: 0.5, y: 0.22, size: 0.1, rotate: -4, color: 'ink', layer: 'front', font: 'script' }], headline: { x: 0.2, y: 0.05, w: 0.6, h: 0.04, align: 'center', upper: true }, subline: null, brand: { x: 0.93, y: 0.94, align: 'right', size: 0.024 }, stickers: [{ kind: 'arrow', text: 'coach', x: 0.15, y: 0.5, size: 0.13, rotate: 20, color: 'ink' }, { kind: 'arrow', text: 'speaker', x: 0.86, y: 0.66, size: 0.13, rotate: 160, color: 'ink' }] },
  },
}

/** Neutral placeholder photos (drawn here, not stock), used when the client has uploaded fewer. */
let placeholders: Promise<{ photos: HTMLImageElement[], cutout: HTMLImageElement }> | null = null
export function inspirationPlaceholders() {
  placeholders ??= (async () => {
    const make = (draw: (x: CanvasRenderingContext2D, w: number, h: number) => void, w = 600, h = 750) => {
      const c = document.createElement('canvas')
      c.width = w
      c.height = h
      draw(c.getContext('2d')!, w, h)
      const img = new Image()
      img.src = c.toDataURL('image/png')
      return img.decode().then(() => img)
    }
    const scene = (top: string, bottom: string, obj: string) => (x: CanvasRenderingContext2D, w: number, h: number) => {
      const g = x.createLinearGradient(0, 0, 0, h)
      g.addColorStop(0, top)
      g.addColorStop(1, bottom)
      x.fillStyle = g
      x.fillRect(0, 0, w, h)
      x.fillStyle = obj
      x.beginPath()
      x.ellipse(w * 0.5, h * 0.42, w * 0.16, w * 0.16, 0, 0, Math.PI * 2)
      x.fill()
      x.beginPath()
      x.roundRect(w * 0.26, h * 0.58, w * 0.48, h * 0.5, w * 0.2)
      x.fill()
    }
    const photos = await Promise.all([
      make(scene('#d9cbb8', '#b9a48c', '#7a5c45')),
      make(scene('#c9d3cf', '#9fb1aa', '#4f625b')),
      make(scene('#e4c9c0', '#c79e92', '#8a5547')),
    ])
    // A free-standing bottle shape, for the cutout looks.
    const cutout = await make((x, w, h) => {
      x.fillStyle = '#e9e4dc'
      x.fillRect(w * 0.4, 0, w * 0.2, h * 0.12)
      x.fillStyle = '#5b3a2e'
      x.beginPath()
      x.roundRect(w * 0.37, h * 0.1, w * 0.26, h * 0.16, w * 0.04)
      x.roundRect(w * 0.18, h * 0.24, w * 0.64, h * 0.76, w * 0.12)
      x.fill()
      x.fillStyle = '#f3ede4'
      x.fillRect(w * 0.18, h * 0.5, w * 0.64, h * 0.2)
    }, 400, 760)
    return { photos, cutout }
  })()
  return placeholders
}

/** A gradient with leaves, for the vibrant sample, in the given colours. */
export function vibrantSampleSvg(bg: string, accent: string, ink: string) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 1000"><defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${bg}"/><stop offset="1" stop-color="${accent}" stop-opacity=".55"/></linearGradient></defs><rect width="1000" height="1000" fill="${bg}"/><rect width="1000" height="1000" fill="url(#g)"/><g fill="${ink}" opacity=".85"><path d="M-40 60 C140 20 260 140 270 320 C150 270 40 240 -40 280Z"/><path d="M-30 240 C110 250 210 350 220 500 C120 440 30 410 -30 430Z" opacity=".6"/></g><g fill="${accent}"><path d="M1040 520 C870 500 750 610 730 780 C860 740 960 720 1040 740Z"/></g><g fill="#fff" opacity=".8"><circle cx="560" cy="110" r="8"/><circle cx="590" cy="95" r="8"/><circle cx="620" cy="82" r="8"/></g></svg>`
}
