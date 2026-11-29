import { describe, expect, it } from 'vitest'
import { cleanGuess, guessMeal, macrosFor, roundTotals, sumTotals, type MealGuess } from './mealGuess'

const GUESS: MealGuess = {
  isFood: true,
  mealName: 'Teriyaki chicken rice bowl',
  items: [
    { name: 'White rice, cooked', grams: 250, gramsLow: 200, gramsHigh: 300, per100g: { kcal: 130, protein: 2.4, carbs: 28.6, fat: 0.3 }, hidden: false },
    { name: 'Chicken thigh, teriyaki', grams: 150, gramsLow: 120, gramsHigh: 180, per100g: { kcal: 190, protein: 22, carbs: 6, fat: 8.5 }, hidden: false },
    { name: 'Cooking oil', grams: 7, gramsLow: 3, gramsHigh: 12, per100g: { kcal: 884, protein: 0, carbs: 0, fat: 100 }, hidden: true },
  ],
  scaleCue: 'Bowl about 15 cm across',
  note: 'Rice may be deeper than it looks.',
}

function reply(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })
}
const message = (guess: unknown, extra: Record<string, unknown> = {}) => ({
  id: 'msg_test', type: 'message', role: 'assistant', model: 'claude-opus-5-5',
  content: [{ type: 'thinking', thinking: '', signature: 'sig' }, { type: 'text', text: JSON.stringify(guess) }],
  stop_reason: 'end_turn', stop_sequence: null,
  usage: { input_tokens: 2000, output_tokens: 1200 },
  ...extra,
})

describe('guessMeal request', () => {
  it('sends the photo to Claude Opus 5.5 with structured output, fallbacks and browser access', async () => {
    let seen: { url: string; headers: Headers; body: any } | null = null
    const fetchStub = (async (url: string | URL | Request, init?: RequestInit) => {
      seen = { url: String(url), headers: new Headers(init?.headers), body: JSON.parse(String(init?.body)) }
      return reply(message(GUESS))
    }) as typeof fetch

    const r = await guessMeal({ apiKey: 'sk-test', imageBase64: 'AAAA', hint: 'fried in a tablespoon of oil', fetch: fetchStub })
    expect(r.status).toBe('ok')
    expect(seen!.url).toContain('/v1/messages')
    expect(seen!.headers.get('authorization')).toBe('Bearer sk-test')
    expect(seen!.headers.get('anthropic-dangerous-direct-browser-access')).toBe('true')
    expect(seen!.headers.get('anthropic-beta')).toContain('server-side-fallback-2026-07-01')
    const b = seen!.body
    expect(b.model).toBe('claude-opus-5-5')
    expect(b.fallbacks).toBe('default')
    expect(b.output_config.effort).toBe('medium')
    expect(b.output_config.format.type).toBe('json_schema')
    expect(b.messages[0].content[0]).toEqual({ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: 'AAAA' } })
    expect(b.messages[0].content[1].text).toContain('fried in a tablespoon of oil')
    expect(b.thinking).toBeUndefined() // Opus 5.5 thinks adaptively; disabling it is a 400
  })

  it('returns the foods and the cost of the call', async () => {
    const r = await guessMeal({ apiKey: 'k', imageBase64: 'A', fetch: (async () => reply(message(GUESS))) as typeof fetch })
    if (r.status !== 'ok') throw new Error(r.status)
    expect(r.guess.items.map((i) => i.name)).toEqual(['White rice, cooked', 'Chicken thigh, teriyaki', 'Cooking oil'])
    expect(r.costUsd).toBeCloseTo((2000 * 4 + 1200 * 20) / 1e6, 6) // US$0.032
  })
})

describe('guessMeal failures', () => {
  const run = (f: () => Response | Promise<Response>) =>
    guessMeal({ apiKey: 'k', imageBase64: 'A', fetch: (async () => f()) as typeof fetch })

  it('maps a rejected key to bad-key', async () => {
    const r = await run(() => reply({ type: 'error', error: { type: 'authentication_error', message: 'invalid x-api-key' } }, 401))
    expect(r.status).toBe('bad-key')
  })
  it('maps a refusal', async () => {
    const r = await run(() => reply(message(GUESS, { stop_reason: 'refusal', content: [] })))
    expect(r.status).toBe('refused')
  })
  it('passes on "not food" with its reason', async () => {
    const r = await run(() => reply(message({ ...GUESS, isFood: false, items: [], note: 'This is a photo of a keyboard.' })))
    expect(r).toEqual({ status: 'not-food', message: 'This is a photo of a keyboard.' })
  })
  it('maps a network failure to offline', async () => {
    const r = await run(() => { throw new TypeError('Failed to fetch') })
    expect(r.status).toBe('offline')
  })
})

describe('meal maths', () => {
  it('works out macros from grams and per-100 g values', () => {
    expect(macrosFor({ kcal: 130, protein: 2.4, carbs: 28.6, fat: 0.3 }, 250)).toEqual({ kcal: 325, protein: 6, carbs: 71.5, fat: 0.75 })
  })
  it('adds a meal up', () => {
    const t = roundTotals(sumTotals(GUESS.items.map((i) => macrosFor(i.per100g, i.grams))))
    // rice 325 + chicken 285 + oil 61.9 = 671.9 kcal
    // fat 0.75 + 12.75 + 7 = 20.5, rounds to 21
    expect(t).toEqual({ kcal: 672, protein: 39, carbs: 81, fat: 21 })
  })
  it('cleans odd numbers: whole grams, a range around the guess, no negatives or zero items', () => {
    const odd = cleanGuess({
      ...GUESS,
      items: [
        { ...GUESS.items[0], grams: 212.6, gramsLow: 260, gramsHigh: 100 },
        { ...GUESS.items[1], grams: 0 },
        { ...GUESS.items[2], per100g: { kcal: -5, protein: 0, carbs: 0, fat: 100 } },
      ],
    })
    expect(odd.items).toHaveLength(2)
    expect(odd.items[0]).toMatchObject({ grams: 213, gramsLow: 213, gramsHigh: 213 })
    expect(odd.items[1].per100g.kcal).toBe(0)
  })
})
