import type { HashtagPlatform } from '#shared/types/hashtags'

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
  }
}

export function hashtagProvider(): HashtagProvider | null {
  const url = useRuntimeConfig().hashtagServiceUrl
  return url ? sidecarProvider(url) : null
}
