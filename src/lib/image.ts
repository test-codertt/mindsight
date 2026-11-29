/** Scales an image down so its long side is at most maxSide and returns it as base64 JPEG (no data: prefix). */
export async function toJpegBase64(source: Blob | HTMLVideoElement, maxSide = 1280, quality = 0.85): Promise<{ base64: string; dataUrl: string }> {
  let drawable: CanvasImageSource
  let w: number
  let h: number
  if (source instanceof HTMLVideoElement) {
    drawable = source
    w = source.videoWidth
    h = source.videoHeight
  } else {
    const bitmap = await createImageBitmap(source)
    drawable = bitmap
    w = bitmap.width
    h = bitmap.height
  }
  if (!w || !h) throw new Error('The image has no size')
  const scale = Math.min(1, maxSide / Math.max(w, h))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(w * scale)
  canvas.height = Math.round(h * scale)
  canvas.getContext('2d')!.drawImage(drawable, 0, 0, canvas.width, canvas.height)
  const dataUrl = canvas.toDataURL('image/jpeg', quality)
  return { base64: dataUrl.slice(dataUrl.indexOf(',') + 1), dataUrl }
}
