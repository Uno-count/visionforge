/**
 * Product cutout: removes a photo's background in the browser with @imgly/background-removal
 * (free, no key; the model downloads once, about 40 MB, then is cached by the browser).
 * The result is trimmed to the product, so the renderer can place it as a free-standing object.
 */
export async function cutOutBackground(img: HTMLImageElement): Promise<HTMLImageElement> {
  const { removeBackground } = await import('@imgly/background-removal')
  // Downscale first: the model works at about 1024 px anyway, and it keeps memory low.
  const src = document.createElement('canvas')
  const s = Math.min(1, 1600 / Math.max(img.naturalWidth, img.naturalHeight))
  src.width = Math.round(img.naturalWidth * s)
  src.height = Math.round(img.naturalHeight * s)
  src.getContext('2d')!.drawImage(img, 0, 0, src.width, src.height)
  const input = await new Promise<Blob>((res, rej) => src.toBlob(b => (b ? res(b) : rej(new Error('Could not read the photo'))), 'image/png'))
  const blob = await removeBackground(input, { model: 'isnet_quint8', output: { format: 'image/png' } })
  const out = await loadImage(URL.createObjectURL(blob))
  return trimTransparent(out)
}

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const im = new Image()
    im.onload = () => resolve(im)
    im.onerror = () => reject(new Error('Could not load the cutout'))
    im.src = url
  })
}

/**
 * Cleans a cutout's mask: faint pixels become fully clear, and small islands (specks of background
 * the model left behind) are removed, so a sticker outline only follows the subject itself.
 */
function cleanMask(im: ImageData) {
  const { data, width: W, height: H } = im
  const n = W * H
  const solid = new Uint8Array(n)
  for (let i = 0; i < n; i++) {
    if (data[i * 4 + 3]! < 48) data[i * 4 + 3] = 0
    else solid[i] = 1
  }
  // Label the connected solid regions (4-neighbour flood fill) and measure each.
  const label = new Int32Array(n)
  const sizes: number[] = [0]
  const stack = new Int32Array(n)
  for (let i = 0; i < n; i++) {
    if (!solid[i] || label[i]) continue
    const id = sizes.length
    let top = 0
    let count = 0
    stack[top++] = i
    label[i] = id
    while (top) {
      const p = stack[--top]!
      count++
      const x = p % W
      if (x > 0 && solid[p - 1] && !label[p - 1]) { label[p - 1] = id; stack[top++] = p - 1 }
      if (x < W - 1 && solid[p + 1] && !label[p + 1]) { label[p + 1] = id; stack[top++] = p + 1 }
      if (p >= W && solid[p - W] && !label[p - W]) { label[p - W] = id; stack[top++] = p - W }
      if (p < n - W && solid[p + W] && !label[p + W]) { label[p + W] = id; stack[top++] = p + W }
    }
    sizes.push(count)
  }
  const largest = sizes.reduce((a, b) => Math.max(a, b), 0)
  // Keep the subject and anything sizeable (a second product, a held object); drop specks.
  const keep = sizes.map(sz => sz >= largest * 0.04)
  for (let i = 0; i < n; i++) if (data[i * 4 + 3]! && !keep[label[i]!]) data[i * 4 + 3] = 0
}

/** Crops away the empty (transparent) margins around the product. */
async function trimTransparent(img: HTMLImageElement): Promise<HTMLImageElement> {
  const c = document.createElement('canvas')
  c.width = img.naturalWidth
  c.height = img.naturalHeight
  const ctx = c.getContext('2d', { willReadFrequently: true })!
  ctx.drawImage(img, 0, 0)
  const im = ctx.getImageData(0, 0, c.width, c.height)
  cleanMask(im)
  ctx.putImageData(im, 0, 0)
  const { data, width, height } = im
  let x0 = width
  let y0 = height
  let x1 = -1
  let y1 = -1
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (data[(y * width + x) * 4 + 3]! > 24) {
        if (x < x0) x0 = x
        if (x > x1) x1 = x
        if (y < y0) y0 = y
        if (y > y1) y1 = y
      }
    }
  }
  if (x1 < 0) return img // nothing found: keep as is
  const out = document.createElement('canvas')
  out.width = x1 - x0 + 1
  out.height = y1 - y0 + 1
  out.getContext('2d')!.drawImage(c, x0, y0, out.width, out.height, 0, 0, out.width, out.height)
  return loadImage(out.toDataURL('image/png'))
}

/**
 * Studio packshots (a product on plain white or one flat colour) don't need the model: the
 * background is flood-filled away from the edges. Returns null when the background isn't plain.
 */
export async function plainBackgroundCutout(img: HTMLImageElement): Promise<HTMLImageElement | null> {
  if (!img.naturalWidth) return null
  const s = Math.min(1, 1400 / Math.max(img.naturalWidth, img.naturalHeight))
  const W = Math.max(1, Math.round(img.naturalWidth * s))
  const H = Math.max(1, Math.round(img.naturalHeight * s))
  const c = document.createElement('canvas')
  c.width = W
  c.height = H
  const ctx = c.getContext('2d', { willReadFrequently: true })!
  ctx.drawImage(img, 0, 0, W, H)
  const im = ctx.getImageData(0, 0, W, H)
  const d = im.data

  // The background colour: the median of the border pixels, which must nearly all match it.
  const border: number[] = []
  for (let x = 0; x < W; x++) border.push(x, (H - 1) * W + x)
  for (let y = 0; y < H; y++) border.push(y * W, y * W + W - 1)
  const ch = (k: number) => border.map(i => d[i * 4 + k]!).sort((a, b) => a - b)[border.length >> 1]!
  const bg = [ch(0), ch(1), ch(2)]
  const dist = (i: number) => Math.hypot(d[i * 4]! - bg[0]!, d[i * 4 + 1]! - bg[1]!, d[i * 4 + 2]! - bg[2]!)
  // Already transparent (a PNG with the background removed): it is the cutout, trimmed to the subject.
  const clear = border.filter(i => d[i * 4 + 3]! < 16).length / border.length
  if (clear > 0.6) return trimTransparent(img)
  if (border.some(i => d[i * 4 + 3]! < 250)) return null
  const TOL = 34
  const match = border.filter(i => dist(i) < TOL).length / border.length
  if (match < 0.9) return null

  // Flood fill from the edges through pixels close to the background colour.
  const seen = new Uint8Array(W * H)
  const stack: number[] = []
  for (const i of border) if (!seen[i] && dist(i) < TOL) { seen[i] = 1; stack.push(i) }
  let removed = 0
  while (stack.length) {
    const i = stack.pop()!
    d[i * 4 + 3] = 0
    removed++
    const x = i % W
    const y = (i / W) | 0
    for (const n of [x > 0 ? i - 1 : -1, x < W - 1 ? i + 1 : -1, y > 0 ? i - W : -1, y < H - 1 ? i + W : -1]) {
      if (n >= 0 && !seen[n] && dist(n) < TOL) { seen[n] = 1; stack.push(n) }
    }
  }
  // Enclosed background (inside a handle or between parts): sizeable, very close regions go too.
  const STRICT = TOL * 0.6
  const minArea = W * H * 0.0015
  const done = new Uint8Array(W * H)
  for (let start = 0; start < W * H; start++) {
    if (seen[start] || done[start] || dist(start) >= STRICT) continue
    const region: number[] = [start]
    done[start] = 1
    for (let k = 0; k < region.length; k++) {
      const i = region[k]!
      const x = i % W
      const y = (i / W) | 0
      for (const n of [x > 0 ? i - 1 : -1, x < W - 1 ? i + 1 : -1, y > 0 ? i - W : -1, y < H - 1 ? i + W : -1]) {
        if (n >= 0 && !seen[n] && !done[n] && dist(n) < STRICT) { done[n] = 1; region.push(n) }
      }
    }
    if (region.length >= minArea) for (const i of region) { seen[i] = 1; d[i * 4 + 3] = 0; removed++ }
  }
  // Too little or too much removed: not a packshot.
  const share = removed / (W * H)
  if (share < 0.15 || share > 0.95) return null
  // Soften the edge: pixels next to the background fade by how close they are to it.
  for (let i = 0; i < W * H; i++) {
    if (seen[i]) continue
    const x = i % W
    const y = (i / W) | 0
    const edge = (x > 0 && seen[i - 1]) || (x < W - 1 && seen[i + 1]) || (y > 0 && seen[i - W]) || (y < H - 1 && seen[i + W])
    if (edge) d[i * 4 + 3] = Math.round(255 * Math.min(1, Math.max(0.35, dist(i) / (TOL * 2.5))))
  }
  ctx.putImageData(im, 0, 0)
  return trimTransparent(await loadImage(c.toDataURL('image/png')))
}
