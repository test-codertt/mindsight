import { BarcodeDetector, prepareZXingModule } from 'barcode-detector/ponyfill'
import wasmUrl from 'zxing-wasm/reader/zxing_reader.wasm?url'

// Serve the reader's .wasm from this app (precached for offline), not from a CDN.
prepareZXingModule({
  overrides: {
    locateFile: (path: string, prefix: string) => (path.endsWith('.wasm') ? wasmUrl : prefix + path),
  },
})

const FORMATS = ['ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_128'] as const

let detector: BarcodeDetector | null = null
function getDetector(): BarcodeDetector {
  detector ??= new BarcodeDetector({ formats: [...FORMATS] })
  return detector
}

type Source = HTMLVideoElement | HTMLCanvasElement | ImageBitmap | Blob

export async function detectBarcode(source: Source): Promise<string | null> {
  const found = await getDetector().detect(source)
  return found[0]?.rawValue ?? null
}

/** Reads a still photo. Big phone photos are scaled down first, then retried at full size. */
export async function detectFromPhoto(file: Blob, maxSide = 1600): Promise<string | null> {
  let bitmap: ImageBitmap
  try {
    bitmap = await createImageBitmap(file)
  } catch {
    return detectBarcode(file)
  }
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height))
  if (scale < 1) {
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(bitmap.width * scale)
    canvas.height = Math.round(bitmap.height * scale)
    canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
    const small = await detectBarcode(canvas)
    if (small) return small
  }
  return detectBarcode(bitmap)
}

/** Starts loading the reader early so the first scan is quick. */
export function warmUpBarcodeReader(): void {
  void prepareZXingModule({ fireImmediately: true }).catch(() => undefined)
}
