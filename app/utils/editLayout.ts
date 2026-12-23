import type { Composition } from '#shared/types/creative'

/** A box in fractions of the canvas. */
export interface FracRect { x: number, y: number, w: number, h: number }

/** A deep copy that also works on Vue's reactive proxies. */
const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T

const ARRAYS = ['photos', 'bigWords', 'stickers', 'accents', 'panels'] as const
type ArrayKey = typeof ARRAYS[number]

function lock(c: Composition, id: string) {
  c.locked = [...new Set([...(c.locked ?? []), id])]
}

/**
 * Moves (dx, dy) and scales (k) one element, starting from where it was drawn (r), so what the
 * client grabbed lands exactly where they drop it. The element is then locked against the placement pass.
 */
export function editElement(src: Composition, id: string, r: FracRect, dx: number, dy: number, k = 1): Composition {
  const c = clone(src)
  const [key, idx] = id.split('.') as [string, string | undefined]
  const i = idx === undefined ? -1 : Number(idx)
  const cx = r.x + r.w / 2 + dx
  const cy = r.y + r.h / 2 + dy
  switch (key) {
    case 'headline':
    case 'subline': {
      const b = c[key]
      if (!b) return src
      b.x = r.x + dx
      b.y = r.y + dy
      b.w = Math.max(0.08, r.w * k)
      b.h = Math.max(0.04, Math.max(b.h, r.h) * k)
      break
    }
    case 'brand':
      c.brand = { ...c.brand, align: 'left', x: r.x + dx, y: r.y + dy, size: (c.brand.size ?? 0.03) * k }
      break
    case 'cta':
      c.cta = { ...c.cta, align: 'left', x: r.x + dx, y: r.y + dy }
      break
    case 'photo':
    case 'photos':
    case 'panels': {
      const b = key === 'photo' ? c.photo : (c[key] as FracRect[] | undefined)?.[i]
      if (!b) return src
      const nx = r.x + dx
      const ny = r.y + dy
      if (key === 'panels') {
        const p = c.panels[i]!
        // A polygon moves and scales with its box.
        if (p.points) p.points = p.points.map((v, j) => (j % 2 ? ny + (v - r.y) * k : nx + (v - r.x) * k))
      }
      b.x = nx
      b.y = ny
      b.w = r.w * k
      b.h = r.h * k
      break
    }
    case 'bigWords':
    case 'stickers':
    case 'accents': {
      const item = (c[key] as { x: number, y: number, size: number }[] | undefined)?.[i]
      if (!item) return src
      item.x = cx
      item.y = cy
      item.size *= k
      break
    }
    case 'echo':
      if (!c.echo) return src
      c.echo = { ...c.echo, y: c.echo.y + dy, size: c.echo.size * k }
      break
    default:
      return src
  }
  lock(c, id)
  return c
}

/** Whether an element can be removed (the headline, the name and the button always stay). */
export const removable = (id: string) => !['headline', 'brand', 'cta'].includes(id)

/** Removes one element, keeping the other locks pointing at the right items. */
export function removeElement(src: Composition, id: string): Composition {
  const c = clone(src)
  const [key, idx] = id.split('.') as [string, string | undefined]
  if (key === 'photo') c.photo = null
  else if (key === 'subline') c.subline = null
  else if (key === 'echo') c.echo = null
  else if ((ARRAYS as readonly string[]).includes(key) && idx !== undefined) {
    const i = Number(idx)
    const list = c[key as ArrayKey] as unknown[] | undefined
    if (!list) return src
    list.splice(i, 1)
    c.locked = (c.locked ?? []).flatMap((l) => {
      const [k2, n] = l.split('.')
      if (k2 !== key || n === undefined) return [l]
      const j = Number(n)
      return j === i ? [] : [j > i ? `${key}.${j - 1}` : l]
    })
    return c
  }
  else return src
  c.locked = (c.locked ?? []).filter(l => l !== id)
  return c
}

/** After Claude polishes a layout, the elements the client placed by hand go back where they were. */
export function keepLocked(old: Composition, next: Composition): Composition {
  const locked = old.locked ?? []
  if (!locked.length) return next
  const c = clone(next)
  const ids: string[] = []
  for (const id of locked) {
    const [key, idx] = id.split('.') as [string, string | undefined]
    if (idx === undefined) {
      (c as Record<string, unknown>)[key] = clone((old as Record<string, unknown>)[key])
      ids.push(id)
      continue
    }
    const from = (old as unknown as Record<string, unknown[] | undefined>)[key]?.[Number(idx)]
    if (from === undefined) continue
    const list = ((c as unknown as Record<string, unknown[] | undefined>)[key] ??= [])
    // Same slot when it exists; otherwise added at the end, so the list never has holes.
    const at = Number(idx) < list.length ? Number(idx) : list.length
    list[at] = clone(from)
    ids.push(`${key}.${at}`)
  }
  c.locked = ids
  return c
}
