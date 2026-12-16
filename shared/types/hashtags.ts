import { z } from 'zod'

export const HASHTAG_PLATFORMS = ['tiktok', 'instagram'] as const
export type HashtagPlatform = (typeof HASHTAG_PLATFORMS)[number]

/** How crowded a hashtag is, from its post count. "unknown" when the lookup failed. */
export type HashtagRating = 'unused' | 'niche' | 'good' | 'crowded' | 'unknown'

export interface HashtagStat {
  tag: string
  platform: HashtagPlatform
  posts: number | null
  views: number | null
  rating: HashtagRating
  checkedAt: string
  cached: boolean
  error: string | null
}

export const hashtagCheckSchema = z.object({
  tags: z.array(z.string().min(1).max(100)).min(1).max(20),
  platforms: z.array(z.enum(HASHTAG_PLATFORMS)).min(1).default([...HASHTAG_PLATFORMS]),
})

export interface HashtagCheckResponse {
  /** false when no hashtag service is configured (NUXT_HASHTAG_SERVICE_URL). */
  available: boolean
  provider: string | null
  results: HashtagStat[]
}
