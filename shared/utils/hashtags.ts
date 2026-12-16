import type { HashtagRating } from '../types/hashtags'

/** "#Noche Buena!" -> "nochebuena". Same rule as the hashtag service. */
export function normalizeTag(tag: string): string {
  return tag.replace(/^#+/, '').replace(/[^\p{L}\p{N}_]/gu, '').toLowerCase()
}

/**
 * Rough bands by number of posts. Under NICHE_BELOW almost nobody will find the tag;
 * over CROWDED_ABOVE a post sinks in seconds. In between is where a small brand can show up.
 */
export const HASHTAG_BANDS = { NICHE_BELOW: 1_000, CROWDED_ABOVE: 5_000_000 } as const

export function rateHashtag(posts: number | null): HashtagRating {
  if (posts === null) return 'unknown'
  if (posts === 0) return 'unused'
  if (posts < HASHTAG_BANDS.NICHE_BELOW) return 'niche'
  if (posts > HASHTAG_BANDS.CROWDED_ABOVE) return 'crowded'
  return 'good'
}

/** 1234 -> "1.2K", 5600000 -> "5.6M" */
export function formatCount(n: number | null): string {
  if (n === null) return '?'
  return new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 }).format(n)
}
