import { z } from 'zod'
import { clientContextSchema, creativeSchema } from './creative'

const hex = z.string().regex(/^#[0-9a-f]{6}$/i)
const dataUrl = (max: number) => z.string().startsWith('data:image/').max(max)

/** What the studio sends to save a creative. Photos are optional on updates: left out, the saved ones are kept. */
export const savedCreativeInputSchema = z.object({
  context: clientContextSchema,
  creative: creativeSchema,
  originalPalette: z.object({ bg: hex, ink: hex, accent: hex }),
  layout: z.string().max(20),
  backdrop: z.string().max(20),
  heroIndex: z.number().int().min(0).max(5),
  activeSize: z.string().max(40),
  seed: z.number().int().nonnegative(),
  thumb: dataUrl(400_000),
  usage: z.object({ id: z.string().max(80), costUsd: z.number().nonnegative() }).nullable(),
  photos: z.array(z.object({ name: z.string().max(200), dataUrl: dataUrl(3_000_000), cutout: z.boolean().optional() })).max(6).optional(),
})
export type SavedCreativeInput = z.infer<typeof savedCreativeInputSchema>

/** One row in the history list (no photos, so the list stays light). */
export interface SavedCreativeSummary {
  id: string
  createdAt: string
  updatedAt: string
  business: string
  headline: string
  sizes: string[]
  activeSize: string
  thumb: string
  costUsd: number | null
  photoCount: number
}

export interface SavedCreative extends Omit<SavedCreativeInput, 'photos'> {
  id: string
  createdAt: string
  updatedAt: string
  photos: { name: string, dataUrl: string, cutout?: boolean }[]
}
