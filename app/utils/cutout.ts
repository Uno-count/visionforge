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

/** Crops away the empty (transparent) margins around the product. */
async function trimTransparent(img: HTMLImageElement): Promise<HTMLImageElement> {
  const c = document.createElement('canvas')
  c.width = img.naturalWidth
  c.height = img.naturalHeight
  const ctx = c.getContext('2d', { willReadFrequently: true })!
  ctx.drawImage(img, 0, 0)
  const { data, width, height } = ctx.getImageData(0, 0, c.width, c.height)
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
