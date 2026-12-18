import { z } from 'zod'
import { brandStyleSchema, brandSystemSchema, clientContextSchema, ctaStyleKeys, headlineCaseKeys, typefaceKeys } from './creative'
import type { BrandSystem } from './creative'

/** The client details a brand kit keeps, so picking the kit fills them in. */
export const brandProfileSchema = clientContextSchema.pick({
  business: true,
  industry: true,
  about: true,
  voice: true,
  keywords: true,
  audience: true,
  avoid: true,
  language: true,
  logo: true,
}).partial()
export type BrandProfile = z.infer<typeof brandProfileSchema>

/** What the studio sends to save a brand kit. */
export const brandKitInputSchema = z.object({
  name: z.string().trim().min(1).max(120),
  system: brandSystemSchema,
  profile: brandProfileSchema.default({}),
})
export type BrandKitInput = z.infer<typeof brandKitInputSchema>

export interface BrandKit extends BrandKitInput {
  id: string
  createdAt: string
  updatedAt: string
}

/** What Claude returns when proposing a brand system. Colours are plain strings here and checked afterwards. */
export const brandProposalSchema = z.object({
  concept: z.string().describe('2 to 4 sentences: the brand idea the posts express (what it stands for, its world, its mood).'),
  contentWants: z.string().describe('2 to 4 sentences: what their posts should show and say (products, moments, recurring themes and series), and what to avoid.'),
  palette: z.object({
    bg: z.string().describe('#rrggbb main background, usually a calm light or deep brand colour.'),
    alt: z.string().describe('#rrggbb second background for variety across the series.'),
    ink: z.string().describe('#rrggbb text colour, readable on bg.'),
    accent: z.string().describe('#rrggbb one strong accent for buttons, tags and small details.'),
  }),
  typeface: z.enum(typefaceKeys),
  headlineCase: z.enum(headlineCaseKeys),
  ctaStyle: z.enum(ctaStyleKeys),
  brandStyle: brandStyleSchema,
  background: z.enum(['flat', 'illustrated']),
  rationale: z.string().describe('One sentence on how the client context led to this system.'),
})

export const DEFAULT_BRAND_SYSTEM: BrandSystem = {
  concept: '',
  contentWants: '',
  palette: { bg: '#f3ead8', alt: '#5b1a1f', ink: '#2a1a14', accent: '#b8372c' },
  typeface: 'grotesk',
  headlineCase: 'lower',
  ctaStyle: 'pill',
  brandStyle: { font: 'headline', weight: 'bold', upper: false, spacing: 'tight', color: 'ink', frame: 'none' },
  background: 'flat',
}
