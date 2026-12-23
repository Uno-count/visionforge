import { z } from 'zod'
import type { BudgetStatus, Estimate, GenerationUsage } from '../utils/pricing'

const hex = z.string().regex(/^#[0-9a-fA-F]{6}$/)

export const clientContextSchema = z.object({
  business: z.string().max(200).default(''),
  industry: z.string().max(200).default(''),
  about: z.string().max(2000).default(''),
  offer: z.string().max(2000).default(''),
  voice: z.array(z.string().max(40)).max(12).default([]),
  /** false: Claude picks the palette from the photos and content; `colors` is ignored. */
  brandColors: z.boolean().default(false),
  colors: z.object({ base: hex, text: hex, accent: hex }),
  keywords: z.string().max(500).default(''),
  audience: z.string().max(2000).default(''),
  goal: z.string().max(60).default(''),
  brief: z.string().max(3000).default(''),
  cta: z.string().max(60).default(''),
  language: z.string().max(40).default('English'),
  avoid: z.string().max(1000).default(''),
  sizes: z.array(z.string()).min(1).max(12),
  /** The business logo as a PNG/JPEG/WebP data URL (downscaled on the client), or '' for none. */
  logo: z.string().max(1_500_000).regex(/^(data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+)?$/).default(''),
})
export type ClientContext = z.infer<typeof clientContextSchema>

export const layoutKeys = ['overlay', 'split', 'frame', 'poster'] as const
export const backdropKeys = ['glow', 'mesh', 'grid', 'stripes', 'dots', 'waves', 'burst'] as const
export const typefaceKeys = ['modern', 'editorial', 'friendly', 'classic', 'condensed', 'grotesk', 'display', 'heavy'] as const
export const headlineCaseKeys = ['lower', 'sentence', 'upper', 'title'] as const
export type HeadlineCase = typeof headlineCaseKeys[number]
export const ctaStyleKeys = ['none', 'pill', 'block', 'outline', 'underline', 'ticket', 'brutal', 'arrow'] as const
export type TypefaceKey = typeof typefaceKeys[number]
export type CtaStyle = typeof ctaStyleKeys[number]
/** How the business name is drawn when there is no logo. */
export const brandStyleSchema = z.object({
  font: z.enum(['headline', 'body']).describe('"headline": the headline typeface; "body": the clean sans.'),
  weight: z.enum(['regular', 'bold']),
  upper: z.boolean(),
  spacing: z.enum(['tight', 'normal', 'wide']).describe('Letter spacing; "wide" suits uppercase.'),
  color: z.enum(['ink', 'accent']),
  frame: z.enum(['none', 'boxed', 'bar', 'underline', 'monogram']).describe('Optional device around the name. "none" for just the name.'),
})
export type BrandStyle = z.infer<typeof brandStyleSchema>
export const DEFAULT_BRAND_STYLE: BrandStyle = { font: 'body', weight: 'bold', upper: false, spacing: 'normal', color: 'ink', frame: 'none' }

/**
 * A client's brand system: the concept and content they want, and the fixed visual rules every
 * post follows, so a client's posts look like one series.
 */
export const brandSystemSchema = z.object({
  concept: z.string().max(1500).default(''),
  contentWants: z.string().max(1500).default(''),
  palette: z.object({ bg: hex, alt: hex, ink: hex, accent: hex }),
  typeface: z.enum(typefaceKeys),
  headlineCase: z.enum(headlineCaseKeys),
  /** "auto": Claude decides per post, including no button at all. */
  ctaStyle: z.enum([...ctaStyleKeys, 'auto']),
  brandStyle: brandStyleSchema,
  /** "flat": solid colour fields (the default); "illustrated": Claude draws a background per post. */
  background: z.enum(['flat', 'illustrated']),
  /** Brand guidelines in a few lines: photography, layout and detail rules, and what never to do. */
  designNotes: z.string().max(2000).default(''),
  /** "editorial": flat and restrained; "vibrant": gradient, decorative props, big product poster. */
  style: z.enum(['editorial', 'vibrant']).default('editorial'),
  /** Posters the client likes (JPEG data URLs), shown to Claude as the look to match. */
  references: z.array(z.string().max(600_000).regex(/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/)).max(3).default([]),
})
export type BrandSystem = z.infer<typeof brandSystemSchema>

export const generateRequestSchema = z.object({
  context: clientContextSchema,
  /** Reference photos as base64 JPEG/PNG/WebP/GIF, already downscaled on the client. */
  images: z.array(z.object({
    mediaType: z.enum(['image/jpeg', 'image/png', 'image/webp', 'image/gif']),
    data: z.string().max(8_000_000),
  })).max(6).default([]),
  /** A look picked from the studio's inspiration gallery (key), or null to let Claude decide. */
  inspiration: z.string().max(40).nullable().default(null),
  /** The client's own inspiration design (a poster or screenshot they uploaded), picked for this post. */
  inspirationImage: z.string().max(600_000).regex(/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/).nullable().default(null),
  /** Indexes of the photos shown as product cutouts (background removed) on the canvas. */
  cutouts: z.array(z.number().int().min(0).max(5)).max(6).default([]),
  /** Steers each run somewhere new: the chosen angle and the headlines already used for this client. */
  direction: z.object({
    angle: z.string().max(40).default('auto'),
    avoid: z.array(z.string().max(200)).max(12).default([]),
  }).default({ angle: 'auto', avoid: [] }),
  /** Live trend research: Claude's web search runs before writing (paid per search). */
  trends: z.object({
    webSearch: z.boolean().default(false),
  }).default({ webSearch: false }),
  /** The client's brand kit, if one is selected: its rules override Claude's own visual choices. */
  brand: brandSystemSchema.nullable().default(null),
})
export type GenerateRequest = z.infer<typeof generateRequestSchema>

/** What the preview shows: one of Claude's designs ("design-0", "design-1"...) or a fallback template. */
export type TemplateKey = typeof layoutKeys[number]
export type LayoutKey = TemplateKey | `design-${number}`
export const aspectKeys = ['square', 'tall', 'wide'] as const
export type AspectKey = typeof aspectKeys[number]
export const stickerKinds = ['pill', 'arrow', 'badge', 'starburst', 'tag', 'ribbon', 'stamp'] as const
export const swatchKeys = ['accent', 'ink', 'bg'] as const
export const accentKinds = ['crop-marks', 'crosshair', 'plus', 'dot-grid', 'droplet', 'sparkle', 'ring', 'line'] as const

/** A box in fractions of the canvas: 0,0 is top-left, 1,1 is bottom-right. */
const box = {
  x: z.number().describe('Left edge, 0 to 1 of canvas width.'),
  y: z.number().describe('Top edge, 0 to 1 of canvas height.'),
  w: z.number().describe('Width, 0 to 1 of canvas width.'),
  h: z.number().describe('Height, 0 to 1 of canvas height.'),
}
const align = z.enum(['left', 'center', 'right'])
/** How a photo is treated: black and white, a sticker outline around a cutout, or a zoomed crop. */
const photoLook = {
  mono: z.boolean().optional(),
  outline: z.boolean().optional(),
  crop: z.object({ x: z.number(), y: z.number(), w: z.number(), h: z.number() }).optional(),
  /** A cutout sliced in two along a line, the top part lifted (and tilted) to open a gap that can hold text. */
  slice: z.object({ at: z.number(), gap: z.number(), tilt: z.number().optional() }).optional(),
}
export const compositionSchema = z.object({
  aspect: z.enum(aspectKeys),
  dim: z.number().describe('0 to 0.85: how much to fade the illustration behind the copy (0 = full strength).'),
  photo: z.object({
    ...box,
    shape: z.enum(['rect', 'rounded', 'circle', 'arch', 'polaroid']),
    rotate: z.number().describe('Degrees, -12 to 12. 0 for none.'),
    ...photoLook,
  }).nullable().describe('Where the hero photo goes, or null for no photo.'),
  /** More photos for collages, grids, polaroid recaps and small inset crops, drawn under the hero. */
  photos: z.array(z.object({
    index: z.number().int().min(0).max(5),
    ...box,
    shape: z.enum(['rect', 'rounded', 'circle', 'arch', 'polaroid', 'cutout']),
    rotate: z.number(),
    ...photoLook,
  })).max(5).optional(),
  /** Huge display words that may bleed off the canvas or sit behind the subject. */
  bigWords: z.array(z.object({
    text: z.string().max(24),
    x: z.number(),
    y: z.number(),
    size: z.number(),
    rotate: z.number(),
    color: z.enum(swatchKeys),
    layer: z.enum(['behind', 'front']),
    font: z.enum(['headline', 'script']),
    outline: z.boolean().optional(),
  })).max(2).optional(),
  /** Echo type: one word repeated in oversized rows (filled and outlined), usually behind the subject. */
  echo: z.object({
    text: z.string().max(24),
    rows: z.number(),
    y: z.number(),
    size: z.number(),
    rotate: z.number().optional(),
    color: z.enum(swatchKeys),
    style: z.enum(['solid', 'outline', 'alternate']).optional(),
    layer: z.enum(['behind', 'front']).optional(),
  }).nullable().optional(),
  /** Small graphic details: crop marks, crosshairs, dot grids, droplets, sparkles. */
  accents: z.array(z.object({
    kind: z.enum(accentKinds),
    x: z.number(),
    y: z.number(),
    size: z.number(),
    rotate: z.number().optional(),
    color: z.enum(swatchKeys),
    layer: z.enum(['behind', 'front']).optional(),
  })).max(8).optional(),
  headline: z.object({ ...box, align, upper: z.boolean() }),
  subline: z.object({ ...box, align }).nullable(),
  cta: z.object({ x: z.number(), y: z.number(), align }).describe('Anchor point of the button: x is its left, centre or right edge per align; y is its top.'),
  brand: z.object({ x: z.number(), y: z.number(), align, size: z.number().optional() }).describe('Anchor of the logo or name: x per align, y is its top. size: cap height of the name as a fraction of the shorter canvas side.'),
  panels: z.array(z.object({
    ...box,
    color: z.enum(swatchKeys),
    radius: z.number().describe('Corner radius as a fraction of the shorter canvas side, 0 to 0.2.'),
    opacity: z.number().describe('0.1 to 1.'),
    points: z.array(z.number()).max(12).optional(),
  })).describe('0 to 3 solid shapes for colour blocking or behind text.'),
  /** Elements the client placed by hand in the editor ("headline", "stickers.1"...): the placement pass leaves them where they are. */
  locked: z.array(z.string().max(20)).max(40).optional(),
  stickers: z.array(z.object({
    kind: z.enum(stickerKinds),
    text: z.string().describe('1 to 4 short words, e.g. "20% OFF", "NEW", "Dis 17-31".'),
    x: z.number().describe('Centre x, 0 to 1.'),
    y: z.number().describe('Centre y, 0 to 1.'),
    size: z.number().describe('Width as a fraction of the canvas width, 0.12 to 0.4.'),
    rotate: z.number().describe('Degrees, -20 to 20.'),
    color: z.enum(swatchKeys),
  })).describe('0 to 2 stickers for offers, prices, dates or codes. Only when the brief has something worth calling out.'),
})
export type Composition = z.infer<typeof compositionSchema>

/** One of Claude's designs: a named idea, composed once per canvas shape. */
export const designSchema = z.object({
  name: z.string().max(40),
  compositions: z.array(compositionSchema).max(3),
})
export type Design = z.infer<typeof designSchema>
export const backgroundSchema = z.object({
  name: z.string().describe('2 or 3 words naming the background, e.g. "Parol night".'),
  svg: z.string().describe('The SVG. Rules are in the prompt.'),
})

/** What Claude returns (structured output). Kept to plain types so it works as a strict JSON schema. */
export const creativeSchema = z.object({
  headline: z.string().describe('At most 7 words, punchy, no hashtags or emoji.'),
  subline: z.string().describe('At most 16 words supporting the headline.'),
  cta: z.string().describe('1 to 4 words for the button.'),
  description: z.string().describe('70 to 120 word description of the offer in the brand voice.'),
  captions: z.array(z.object({
    format: z.string().describe('One of the format ids given in the prompt.'),
    caption: z.string(),
  })).describe('One caption per requested format, written natively for that platform.'),
  hashtags: z.array(z.string()).describe('6 to 10 hashtags, each starting with #.'),
  altText: z.string().describe('Alt text for the finished image, at most 30 words.'),
  imagePrompt: z.string().describe('Always an empty string (no image model is used).'),
  palette: z.object({ bg: z.string(), ink: z.string(), accent: z.string() }).describe('Hex colours (#rrggbb) for background, text and accent; ink must be readable on bg. Rules are in the prompt.'),
  layout: z.enum(layoutKeys).describe('Fallback template layout.'),
  designs: z.array(designSchema).describe('Your designs, each composed per canvas shape. Rules are in the prompt.'),
  backdrop: z.enum(backdropKeys).describe('Fallback pattern style, used if the illustration is missing.'),
  backgroundSvg: z.string().describe('A flat vector illustration for the background, specific to this brief. Rules are in the prompt.'),
  backgroundName: z.string().describe('2 or 3 words naming that illustration.'),
  altBackgrounds: z.array(backgroundSchema).describe('Two more backgrounds with a different idea each. Rules are in the prompt.'),
  typeface: z.enum(typefaceKeys).describe('Headline typeface that fits the brand voice.'),
  ctaStyle: z.enum(ctaStyleKeys).describe('"none" for no button on the image, or a button style. Rules are in the prompt.'),
  brandStyle: brandStyleSchema.describe('How the business name is designed when there is no logo. Rules are in the prompt.'),
  photoIndex: z.number().int().nullable().describe('Index of the best reference photo, or null if none were given.'),
  rationale: z.string().describe('One sentence on how the context shaped these choices.'),
  trendNotes: z.string().describe('One or two sentences on which current trends or signals you used and how, or an empty string if none were given.'),
  /** Set from the brand kit after generating (not asked of Claude). */
  headlineCase: z.enum(headlineCaseKeys).optional(),
  /** The brand kit asks for flat colour fields: the preview starts on the plain background. */
  flat: z.boolean().optional(),
})
export type Creative = z.infer<typeof creativeSchema>

/**
 * What Claude is asked to return. The compositions are nested and numeric enough to make the
 * structured-output grammar too large, so Claude writes them as a JSON string (format in the
 * prompt) and the server validates each one with `compositionSchema`.
 */
export const creativeOutputSchema = creativeSchema.omit({ headlineCase: true, flat: true }).extend({
  designs: z.string().describe('A JSON array of designs. The exact format is in the prompt.'),
})

/** Parses Claude's designs string, keeping the designs and compositions that validate. */
export function parseDesigns(raw: string): Design[] {
  let data: unknown
  try {
    data = JSON.parse(raw.trim().replace(/^```(?:json)?\s*|\s*```$/g, ''))
  }
  catch {
    return []
  }
  const list = Array.isArray(data) ? data : []
  const out: Design[] = []
  for (const [i, item] of list.entries()) {
    if (!item || typeof item !== 'object') continue
    const d = item as { name?: unknown, compositions?: unknown }
    const compositions = Array.isArray(d.compositions) ? parseCompositionList(d.compositions) : []
    if (compositions.length) out.push({ name: (typeof d.name === 'string' && d.name.trim() ? d.name.trim() : `Design ${i + 1}`).slice(0, 40), compositions })
  }
  return out.slice(0, 4)
}

function parseCompositionList(list: unknown[]): Composition[] {
  const out: Composition[] = []
  for (const item of list) {
    const r = compositionSchema.safeParse(item)
    if (r.success && !out.some(c => c.aspect === r.data.aspect)) out.push(r.data)
  }
  return out
}

/** What `POST /api/generate` returns: the creative and what it cost. */
export interface GenerateResponse {
  creative: Creative
  usage: GenerationUsage
  budget: BudgetStatus
}

/** What `POST /api/estimate` returns: the predicted cost and the budget if it were spent. */
export interface EstimateResponse {
  estimate: Estimate
  budget: BudgetStatus
}

/** What `GET /api/usage` returns. */
export interface UsageResponse {
  budget: BudgetStatus
  /** Newest first. */
  recent: GenerationUsage[]
  month: {
    failed: number
    refused: number
    incomplete: number
    averageUsd: number
    /** Median of actual / estimated cost, over generations that had an estimate. Null without any. */
    estimateRatio: number | null
    /** Some generation used a model without a known price, so the total is a lower bound. */
    lowerBound: boolean
  }
}

/** What `GET /api/prices` returns. */
export interface PricesResponse {
  configuredModel: string
  models: { model: string, prices: import('../utils/pricing').ModelPrice, source: import('../utils/pricing').PriceSource }[]
  /** From Anthropic's Models API: whether the configured model is active, deprecated or retired. Null if it could not be read. */
  modelInfo: { displayName: string, lifecycle: string, deprecatedAt: string | null, retiresAt: string | null } | null
}
