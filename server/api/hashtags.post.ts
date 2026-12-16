import { hashtagCheckSchema } from '#shared/types/hashtags'
import type { HashtagCheckResponse, HashtagPlatform, HashtagStat } from '#shared/types/hashtags'
import { normalizeTag, rateHashtag } from '#shared/utils/hashtags'

/** Counts move slowly and the free lookups are easy to get blocked, so ask at most once a day per tag. */
const TTL_MS = 24 * 60 * 60 * 1000

type Cached = Omit<HashtagStat, 'cached'>

export default defineEventHandler(async (event): Promise<HashtagCheckResponse> => {
  const parsed = hashtagCheckSchema.safeParse(await readBody(event))
  if (!parsed.success) throw createError({ statusCode: 400, statusMessage: 'Invalid hashtags', data: parsed.error.issues })

  const provider = hashtagProvider()
  if (!provider) return { available: false, provider: null, results: [] }

  const tags = [...new Set(parsed.data.tags.map(normalizeTag).filter(Boolean))]
  const platforms = parsed.data.platforms
  const store = useStorage('data')
  const key = (p: HashtagPlatform, t: string) => `hashtags:${p}:${t}`

  const results = new Map<string, HashtagStat>()
  const missing = new Map<HashtagPlatform, string[]>()
  for (const p of platforms) {
    for (const t of tags) {
      const hit = await store.getItem<Cached>(key(p, t))
      if (hit && Date.now() - Date.parse(hit.checkedAt) < TTL_MS) results.set(key(p, t), { ...hit, cached: true })
      else missing.set(p, [...(missing.get(p) ?? []), t])
    }
  }

  for (const [platform, list] of missing) {
    let raw
    try {
      raw = await provider.lookup(list, [platform])
    }
    catch (err) {
      const message = err instanceof Error ? err.message : String(err)
      console.warn(`[hashtags] ${provider.name} unreachable: ${message}`)
      raw = list.map(tag => ({ tag, platform, posts: null, views: null, error: 'Hashtag service unreachable' }))
    }
    for (const r of raw) {
      const stat: Cached = {
        tag: r.tag,
        platform: r.platform,
        posts: r.posts,
        views: r.views,
        rating: rateHashtag(r.error ? null : r.posts),
        checkedAt: new Date().toISOString(),
        error: r.error,
      }
      // Failures aren't cached, so the next check tries again.
      if (!r.error) await store.setItem(key(r.platform, r.tag), stat)
      results.set(key(r.platform, r.tag), { ...stat, cached: false })
    }
  }

  const ordered = platforms.flatMap(p => tags.map(t => results.get(key(p, t))).filter((s): s is HashtagStat => !!s))
  return { available: true, provider: provider.name, results: ordered }
})
