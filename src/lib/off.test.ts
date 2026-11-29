import { describe, expect, it } from 'vitest'
import { lookupBarcode, parseOffResponse } from './off'

const sample = {
  status: 1,
  product: {
    product_name: 'FiT High Protein Greek Yogurt',
    brands: 'Chobani, Chobani Australia',
    quantity: '170 g',
    nutriments: { 'energy-kcal_100g': 56.5, proteins_100g: 9.1, carbohydrates_100g: 4.2, fat_100g: 0.2 },
  },
}

describe('Open Food Facts parsing', () => {
  it('reads name, first brand, pack size and per-100 g macros', () => {
    expect(parseOffResponse(sample, '123')).toEqual({
      barcode: '123',
      name: 'FiT High Protein Greek Yogurt',
      brand: 'Chobani',
      quantity: '170 g',
      per100g: { kcal: 57, protein: 9.1, carbs: 4.2, fat: 0.2, fibre: undefined },
    })
  })

  it('falls back to kJ when kcal is missing (Australian labels)', () => {
    const kjOnly = { status: 1, product: { product_name: 'Oats', nutriments: { 'energy-kj_100g': 1569, proteins_100g: 13, carbohydrates_100g: 58, fat_100g: 8.5 } } }
    expect(parseOffResponse(kjOnly, '1')?.per100g?.kcal).toBe(375)
  })

  it('keeps the product but no macros when the label data is incomplete', () => {
    const partial = { status: 1, product: { product_name: 'Mystery', nutriments: { 'energy-kcal_100g': 100 } } }
    expect(parseOffResponse(partial, '1')?.per100g).toBeNull()
  })

  it('returns null for a not-found body', () => {
    expect(parseOffResponse({ status: 0 }, '1')).toBeNull()
  })

  it('maps HTTP 404 to not-found and a network failure to offline', async () => {
    const notFound = (async () => new Response('{"status":0}', { status: 404 })) as typeof fetch
    expect(await lookupBarcode('1', notFound)).toEqual({ status: 'not-found' })
    const down = (async () => { throw new TypeError('Failed to fetch') }) as typeof fetch
    expect(await lookupBarcode('1', down)).toEqual({ status: 'offline' })
  })
})
