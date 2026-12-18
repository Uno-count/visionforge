import type { BrandKit, BrandKitInput } from '#shared/types/brand'

/** Brand kits, in the same Nitro `data` storage as history. */
const store = () => useStorage('data')
const key = (id: string) => `brands:${id}`

export const newBrandId = () => `${new Date().toISOString().replace(/[^0-9]/g, '')}-${crypto.randomUUID().slice(0, 8)}`
export const validBrandId = (id: unknown): id is string => typeof id === 'string' && /^\d{17}-[0-9a-f]{8}$/.test(id)

export async function getBrand(id: string) {
  return await store().getItem<BrandKit>(key(id))
}

export async function listBrands(): Promise<BrandKit[]> {
  const keys = await store().getKeys('brands')
  const items = await Promise.all(keys.map(k => store().getItem<BrandKit>(k)))
  return items.filter((x): x is BrandKit => !!x).sort((a, b) => a.name.localeCompare(b.name))
}

export async function putBrand(id: string, input: BrandKitInput): Promise<BrandKit> {
  const prev = await getBrand(id)
  const now = new Date().toISOString()
  const kit: BrandKit = { ...input, id, createdAt: prev?.createdAt ?? now, updatedAt: now }
  await store().setItem(key(id), kit)
  return kit
}

export async function deleteBrand(id: string) {
  await store().removeItem(key(id))
}
