import type { SavedCreative, SavedCreativeInput, SavedCreativeSummary } from '#shared/types/history'

/**
 * Saved creatives, in the same Nitro `data` storage as the usage records
 * (`.data/kv/` locally). The summary is stored apart from the full entry so the
 * history list never loads the photos.
 */
const store = () => useStorage('data')
const fullKey = (id: string) => `history:full:${id}`
const metaKey = (id: string) => `history:meta:${id}`

/** Ids start with the time so the keys sort oldest first. */
export const newHistoryId = () => `${new Date().toISOString().replace(/[^0-9]/g, '')}-${crypto.randomUUID().slice(0, 8)}`
export const validHistoryId = (id: unknown): id is string => typeof id === 'string' && /^\d{17}-[0-9a-f]{8}$/.test(id)

export async function getSaved(id: string) {
  return await store().getItem<SavedCreative>(fullKey(id))
}

export async function listSaved(): Promise<SavedCreativeSummary[]> {
  const keys = (await store().getKeys('history:meta')).sort().reverse()
  const items = await Promise.all(keys.map(k => store().getItem<SavedCreativeSummary>(k)))
  return items.filter((x): x is SavedCreativeSummary => !!x)
}

export async function putSaved(id: string, input: SavedCreativeInput): Promise<SavedCreativeSummary> {
  const prev = await getSaved(id)
  const now = new Date().toISOString()
  const entry: SavedCreative = {
    ...input,
    id,
    createdAt: prev?.createdAt ?? now,
    updatedAt: now,
    photos: input.photos ?? prev?.photos ?? [],
  }
  const summary: SavedCreativeSummary = {
    id,
    createdAt: entry.createdAt,
    updatedAt: now,
    business: input.context.business.trim(),
    headline: input.creative.headline,
    sizes: input.context.sizes,
    activeSize: input.activeSize,
    thumb: input.thumb,
    costUsd: input.usage?.costUsd ?? null,
    photoCount: entry.photos.length,
  }
  await store().setItem(fullKey(id), entry)
  await store().setItem(metaKey(id), summary)
  return summary
}

export async function deleteSaved(id: string) {
  await store().removeItem(fullKey(id))
  await store().removeItem(metaKey(id))
}
