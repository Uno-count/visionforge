import type { HashtagPlatform, TrendPost } from '#shared/types/hashtags'

export interface RawHashtagStat {
  tag: string
  platform: HashtagPlatform
  posts: number | null
  views: number | null
  error: string | null
}

/** Where hashtag counts come from. Swap the implementation to move to a paid provider. */
export interface HashtagProvider {
  name: string
  lookup(tags: string[], platforms: HashtagPlatform[]): Promise<RawHashtagStat[]>
  /** Top posts right now under each seed hashtag. */
  trends(seeds: string[]): Promise<{ posts: TrendPost[], errors: { platform: string, seed: string, error: string }[] }>
}

/** The free Python service in /hashtag-service (TikTok-Api + Instaloader). */
export function sidecarProvider(baseUrl: string): HashtagProvider {
  return {
    name: 'hashtag-service',
    async lookup(tags, platforms) {
      const res = await $fetch<{ results: RawHashtagStat[] }>('/lookup', {
        baseURL: baseUrl,
        method: 'POST',
        body: { tags, platforms },
        // TikTok drives a browser and Instagram is spaced out: allow time for a full set.
        timeout: 120_000,
      })
      return res.results
    },
    async trends(seeds) {
      return await $fetch('/trends', { baseURL: baseUrl, method: 'POST', body: { seeds, per_seed: 6 }, timeout: 180_000 })
    },
  }
}

export function hashtagProvider(): HashtagProvider | null {
  const url = useRuntimeConfig().hashtagServiceUrl
  return url ? sidecarProvider(url) : null
}
