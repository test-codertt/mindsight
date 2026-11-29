import type { Macros } from '../db/types'
import { KJ_PER_KCAL } from './targets'

// Open Food Facts: free, no login, open data (ODbL, credit on the About screen).
// Browsers don't let a page set its own User-Agent, so the app can't add one here.
const OFF_PRODUCT_URL = 'https://world.openfoodfacts.org/api/v2/product/'
const FIELDS = 'code,product_name,product_name_en,brands,quantity,nutriments'

export interface OffProduct {
  barcode: string
  name: string
  brand?: string
  quantity?: string
  per100g: Macros | null
}

export type LookupResult =
  | { status: 'found'; product: OffProduct }
  | { status: 'not-found' }
  | { status: 'offline' }
  | { status: 'error'; message: string }

type Nutriments = Record<string, number | string | undefined>

function num(n: Nutriments, key: string): number | undefined {
  const v = n[key]
  const x = typeof v === 'string' ? Number(v) : v
  return typeof x === 'number' && Number.isFinite(x) ? x : undefined
}

export function parseOffResponse(json: unknown, barcode: string): OffProduct | null {
  const body = json as { status?: number; product?: Record<string, unknown> }
  if (!body || body.status !== 1 || !body.product) return null
  const p = body.product
  const n = (p.nutriments ?? {}) as Nutriments
  const kcal = num(n, 'energy-kcal_100g') ?? (num(n, 'energy-kj_100g') ?? NaN) / KJ_PER_KCAL
  const protein = num(n, 'proteins_100g')
  const carbs = num(n, 'carbohydrates_100g')
  const fat = num(n, 'fat_100g')
  const per100g =
    Number.isFinite(kcal) && protein !== undefined && carbs !== undefined && fat !== undefined
      ? { kcal: Math.round(kcal), protein, carbs, fat, fibre: num(n, 'fiber_100g') }
      : null
  const name = String(p.product_name_en || p.product_name || '').trim() || 'Unnamed product'
  const brand = String(p.brands ?? '').split(',')[0].trim() || undefined
  const quantity = String(p.quantity ?? '').trim() || undefined
  return { barcode, name, brand, quantity, per100g }
}

export async function lookupBarcode(barcode: string, fetchImpl: typeof fetch = fetch): Promise<LookupResult> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return { status: 'offline' }
  try {
    const res = await fetchImpl(`${OFF_PRODUCT_URL}${encodeURIComponent(barcode)}.json?fields=${FIELDS}`)
    if (res.status === 404) return { status: 'not-found' }
    if (!res.ok) return { status: 'error', message: `Open Food Facts answered ${res.status}` }
    const product = parseOffResponse(await res.json(), barcode)
    return product ? { status: 'found', product } : { status: 'not-found' }
  } catch {
    return { status: 'offline' }
  }
}
