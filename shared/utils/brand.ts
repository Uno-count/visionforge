import type { BrandSystem, Creative } from '../types/creative'

const rgb = (h: string) => [1, 3, 5].map(i => Number.parseInt(h.slice(i, i + 2), 16) || 0) as [number, number, number]
const dist = (a: string, b: string) => { const x = rgb(a); const y = rgb(b); return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]) }
function lum(h: string) {
  const [r, g, b] = rgb(h).map((v) => { const c = v / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4 }) as [number, number, number]
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
export function contrastRatio(a: string, b: string) {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p) as [number, number]
  return (x + 0.05) / (y + 0.05)
}
const nearest = (c: string, list: string[]) => list.reduce((best, x) => (dist(c, x) < dist(c, best) ? x : best), list[0]!)
const isHex = (c: string) => /^#[0-9a-f]{6}$/i.test(c)

/**
 * Holds a generated creative to the client's brand kit: its type, button and name style, headline
 * case, and colours (Claude's palette is snapped to the kit's colours, keeping text readable).
 */
export function applyBrandSystem(c: Creative, b: BrandSystem): Creative {
  const k = b.palette
  const bg = nearest(isHex(c.palette.bg) ? c.palette.bg : k.bg, [k.bg, k.alt])
  const inkOptions = [k.ink, k.bg, k.alt, '#ffffff', '#141414'].filter(x => x !== bg && contrastRatio(x, bg) >= 4.5)
  const ink = inkOptions.length
    ? (contrastRatio(k.ink, bg) >= 4.5 ? k.ink : nearest(isHex(c.palette.ink) ? c.palette.ink : k.ink, inkOptions))
    : (lum(bg) > 0.4 ? '#141414' : '#ffffff')
  const accentOptions = [k.accent, k.alt, k.ink, k.bg].filter(x => x !== bg)
  const accent = contrastRatio(k.accent, bg) >= 1.6 ? k.accent : (accentOptions.find(x => contrastRatio(x, bg) >= 2) ?? ink)
  return {
    ...c,
    palette: { bg, ink, accent },
    typeface: b.typeface,
    ctaStyle: b.ctaStyle === 'auto' ? c.ctaStyle : b.ctaStyle,
    brandStyle: { ...b.brandStyle },
    headlineCase: b.headlineCase,
    flat: b.background === 'flat' && b.style !== 'vibrant',
    altBackgrounds: b.background === 'flat' && b.style !== 'vibrant' ? [] : c.altBackgrounds,
  }
}

/** Sets a headline in the kit's case. */
export function headlineInCase(text: string, mode: Creative['headlineCase'], upper: boolean): string {
  switch (mode) {
    case 'lower': return text.toLocaleLowerCase()
    case 'upper': return text.toLocaleUpperCase()
    case 'sentence': { const t = text.toLocaleLowerCase(); return t.charAt(0).toLocaleUpperCase() + t.slice(1) }
    case 'title': return text.replace(/\S+/g, w => w.charAt(0).toLocaleUpperCase() + w.slice(1))
    default: return upper ? text.toLocaleUpperCase() : text
  }
}
