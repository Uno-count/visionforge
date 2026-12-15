import { z } from 'zod'
import type { GenerationUsage } from '../utils/pricing'

const hex = z.string().regex(/^#[0-9a-fA-F]{6}$/)

export const clientContextSchema = z.object({
  business: z.string().max(200).default(''),
  industry: z.string().max(200).default(''),
  about: z.string().max(2000).default(''),
  offer: z.string().max(2000).default(''),
  voice: z.array(z.string().max(40)).max(12).default([]),
  colors: z.object({ base: hex, text: hex, accent: hex }),
  keywords: z.string().max(500).default(''),
  audience: z.string().max(2000).default(''),
  goal: z.string().max(60).default(''),
  brief: z.string().max(3000).default(''),
  cta: z.string().max(60).default(''),
  language: z.string().max(40).default('English'),
  avoid: z.string().max(1000).default(''),
  sizes: z.array(z.string()).min(1).max(9),
})
export type ClientContext = z.infer<typeof clientContextSchema>

export const generateRequestSchema = z.object({
  context: clientContextSchema,
  /** Reference photos as base64 JPEG/PNG/WebP/GIF, already downscaled on the client. */
  images: z.array(z.object({
    mediaType: z.enum(['image/jpeg', 'image/png', 'image/webp', 'image/gif']),
    data: z.string().max(8_000_000),
  })).max(6).default([]),
})
export type GenerateRequest = z.infer<typeof generateRequestSchema>

export const layoutKeys = ['overlay', 'split', 'frame', 'poster'] as const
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
  palette: z.object({ bg: z.string(), ink: z.string(), accent: z.string() }).describe('Hex colours derived from the brand colours; ink must be readable on bg.'),
  layout: z.enum(layoutKeys),
  photoIndex: z.number().int().nullable().describe('Index of the best reference photo, or null if none were given.'),
  rationale: z.string().describe('One sentence on how the context shaped these choices.'),
})
export type Creative = z.infer<typeof creativeSchema>

/** What `POST /api/generate` returns: the creative and what it cost. */
export interface GenerateResponse {
  creative: Creative
  usage: GenerationUsage
}
