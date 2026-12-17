import { trendsRequestSchema } from '#shared/types/hashtags'
import type { TrendPost, TrendsResponse } from '#shared/types/hashtags'
import { formatCount, normalizeTag } from '#shared/utils/hashtags'

/** Top posts change through the day, but the free lookups are easy to get blocked: refresh at most every 6 hours. */
const TTL_MS = 6 * 60 * 60 * 1000

interface CachedTrends { posts: TrendPost[], errors: string[], checkedAt: string }

const score = (p: TrendPost) => p.views ?? (p.likes ?? 0) * 20

function tally(values: string[], exclude: Set<string>, limit: number) {
  const counts = new Map<string, number>()
  for (const v of values) if (v && !exclude.has(v)) counts.set(v, (counts.get(v) ?? 0) + 1)
  return [...counts].sort((a, b) => b[1] - a[1]).slice(0, limit)
}

/** Short, factual digest for the prompt: what top posts say, which tags and sounds travel with them. */
function summarize(seeds: string[], posts: TrendPost[], hashtags: [string, number][], sounds: [string, number][]): string {
  if (!posts.length) return ''
  const lines = [`Top posts right now under ${seeds.map(s => `#${s}`).join(', ')} (${posts.length} posts from TikTok and Instagram):`]
  if (hashtags.length) lines.push(`Hashtags used alongside them: ${hashtags.map(([t, n]) => `#${t} (${n})`).join(', ')}`)
  if (sounds.length) lines.push(`Sounds used on TikTok: ${sounds.map(([s, n]) => `${s} (${n})`).join('; ')}`)
  lines.push('Examples of what is getting attention:')
  for (const p of posts.slice(0, 8)) {
    const reach = p.views !== null ? `${formatCount(p.views)} views` : `${formatCount(p.likes)} likes`
    const caption = p.caption.replace(/\s+/g, ' ').trim().slice(0, 160)
    lines.push(`- ${p.platform === 'tiktok' ? 'TikTok' : 'Instagram'}, ${reach}: "${caption}"`)
  }
  return lines.join('\n')
}

export default defineEventHandler(async (event): Promise<TrendsResponse> => {
  const parsed = trendsRequestSchema.safeParse(await readBody(event))
  if (!parsed.success) throw createError({ statusCode: 400, statusMessage: 'Invalid seeds', data: parsed.error.issues })
  const seeds = [...new Set(parsed.data.seeds.map(normalizeTag).filter(Boolean))].slice(0, 5)
  const empty: TrendsResponse = { available: false, seeds, posts: [], hashtags: [], sounds: [], summary: '', errors: [], checkedAt: null }

  const provider = hashtagProvider()
  if (!provider) return empty

  const store = useStorage('data')
  const key = `trends:${[...seeds].sort().join('+')}`
  let data = await store.getItem<CachedTrends>(key)
  if (!data || Date.now() - Date.parse(data.checkedAt) > TTL_MS) {
    try {
      const res = await provider.trends(seeds)
      data = { posts: res.posts, errors: res.errors.map(e => `${e.platform} #${e.seed}: ${e.error}`), checkedAt: new Date().toISOString() }
      // Cache only answers that found something, so a blocked run is retried next time.
      if (data.posts.length) await store.setItem(key, data)
    }
    catch (err) {
      console.warn(`[trends] ${provider.name} unreachable: ${err instanceof Error ? err.message : String(err)}`)
      return { ...empty, available: true, errors: ['Hashtag service unreachable'] }
    }
  }

  const posts = [...data.posts].sort((a, b) => score(b) - score(a))
  const seedSet = new Set(seeds)
  const hashtags = tally(posts.flatMap(p => p.hashtags), seedSet, 15)
  const sounds = tally(posts.map(p => p.sound ?? ''), new Set(), 5).filter(([, n]) => n > 1)
  return {
    available: true,
    seeds,
    posts: posts.slice(0, 12),
    hashtags: hashtags.map(([tag, count]) => ({ tag, count })),
    sounds: sounds.map(([name, count]) => ({ name, count })),
    summary: summarize(seeds, posts, hashtags, sounds),
    errors: data.errors,
    checkedAt: data.checkedAt,
  }
})
