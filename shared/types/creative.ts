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

export const generateRequestSchema = z.object({
  context: clientContextSchema,
  /** Reference photos as base64 JPEG/PNG/WebP/GIF, already downscaled on the client. */
  images: z.array(z.object({
    mediaType: z.enum(['image/jpeg', 'image/png', 'image/webp', 'image/gif']),
    data: z.string().max(8_000_000),
  })).max(6).default([]),
  /** Steers each run somewhere new: the chosen angle and the headlines already used for this client. */
  direction: z.object({
    angle: z.string().max(40).default('auto'),
    avoid: z.array(z.string().max(200)).max(12).default([]),
  }).default({ angle: 'auto', avoid: [] }),
  /** Live trend research: Claude's web search runs before writing (paid per search). */
  trends: z.object({
    webSearch: z.boolean().default(false),
  }).default({ webSearch: false }),
})
export type GenerateRequest = z.infer<typeof generateRequestSchema>

export const layoutKeys = ['overlay', 'split', 'frame', 'poster'] as const
export const backdropKeys = ['glow', 'mesh', 'grid', 'stripes', 'dots', 'waves', 'burst'] as const
export const typefaceKeys = ['modern', 'editorial', 'friendly', 'classic', 'condensed'] as const
export const ctaStyleKeys = ['pill', 'block', 'outline', 'underline', 'ticket', 'brutal', 'arrow'] as const
export const brandMarkKeys = ['dot', 'wordmark', 'boxed', 'bar', 'monogram'] as const
export type TypefaceKey = typeof typefaceKeys[number]
export type CtaStyle = typeof ctaStyleKeys[number]
export type BrandMark = typeof brandMarkKeys[number]
export type LayoutKey = typeof layoutKeys[number]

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
  imagePrompt: z.string().describe('Detailed prompt a text-to-image model could use to create the hero photo.'),
  palette: z.object({ bg: z.string(), ink: z.string(), accent: z.string() }).describe('Hex colours (#rrggbb) for background, text and accent; ink must be readable on bg. Rules are in the prompt.'),
  layout: z.enum(layoutKeys),
  backdrop: z.enum(backdropKeys).describe('Fallback pattern style, used if the illustration is missing.'),
  backgroundSvg: z.string().describe('A flat vector illustration for the background, specific to this brief. Rules are in the prompt.'),
  typeface: z.enum(typefaceKeys).describe('Headline typeface that fits the brand voice.'),
  ctaStyle: z.enum(ctaStyleKeys).describe('Button style that fits the brand and offer. Options are in the prompt.'),
  brandMark: z.enum(brandMarkKeys).describe('How the business name is shown when there is no logo. Options are in the prompt.'),
  photoIndex: z.number().int().nullable().describe('Index of the best reference photo, or null if none were given.'),
  rationale: z.string().describe('One sentence on how the context shaped these choices.'),
  trendNotes: z.string().describe('One or two sentences on which current trends or signals you used and how, or an empty string if none were given.'),
})
export type Creative = z.infer<typeof creativeSchema>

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
