import { describe, expect, it } from 'vitest'
import { isValidGtin } from './gtin'

describe('isValidGtin', () => {
  it('accepts valid EAN-13, EAN-8 and UPC-A codes', () => {
    expect(isValidGtin('4006381333931')).toBe(true) // EAN-13 (GS1 example)
    expect(isValidGtin('96385074')).toBe(true) // EAN-8
    expect(isValidGtin('036000291452')).toBe(true) // UPC-A
  })
  it('rejects a wrong check digit, letters and odd lengths', () => {
    expect(isValidGtin('4006381333932')).toBe(false)
    expect(isValidGtin('400638133393a')).toBe(false)
    expect(isValidGtin('12345')).toBe(false)
  })
})
