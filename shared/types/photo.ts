import { z } from 'zod'
import type { BudgetStatus, GenerationUsage } from '../utils/pricing'

/** Aspect ratios Google's image models accept. */
export const PHOTO_ASPECTS = ['1:1', '2:3', '3:2', '3:4', '4:3', '4:5', '5:4', '9:16', '16:9', '21:9'] as const

export const photoRequestSchema = z.object({
  prompt: z.string().min(1).max(4000),
  aspect: z.enum(PHOTO_ASPECTS),
  business: z.string().max(200).default(''),
  /** The logo and the client's photos, so the product and brand look right. */
  references: z.array(z.object({
    mediaType: z.enum(['image/jpeg', 'image/png', 'image/webp']),
    data: z.string().max(8_000_000),
  })).max(4).default([]),
})
export type PhotoRequest = z.infer<typeof photoRequestSchema>

export interface PhotoResponse {
  mediaType: string
  data: string
  usage: GenerationUsage
  budget: BudgetStatus
}

export interface PhotoStatus {
  configured: boolean
  model: string
  size: string
  /** Expected cost of one photo, or null if the model's price is unknown. */
  costUsd: number | null
}
