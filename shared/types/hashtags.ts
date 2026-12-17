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

export interface TrendPost {
  platform: HashtagPlatform
  seed: string
  caption: string
  hashtags: string[]
  views: number | null
  likes: number | null
  sound: string | null
  url: string | null
}

export const trendsRequestSchema = z.object({
  seeds: z.array(z.string().min(1).max(60)).min(1).max(5),
})

export interface TrendsResponse {
  available: boolean
  seeds: string[]
  /** The strongest posts, most viewed or liked first. */
  posts: TrendPost[]
  /** Hashtags that show up alongside the seeds, most frequent first. */
  hashtags: { tag: string, count: number }[]
  sounds: { name: string, count: number }[]
  /** Compact text handed to Claude as trend signals. */
  summary: string
  errors: string[]
  checkedAt: string | null
}
