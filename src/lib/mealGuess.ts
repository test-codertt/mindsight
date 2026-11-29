import Anthropic from '@anthropic-ai/sdk'
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod'
import { z } from 'zod'

// One photo in, a list of foods with estimated grams out. Claude only guesses what and how much;
// the app does the calorie maths from grams (macros are never typed or taken as a total).
export const MEAL_MODEL = 'claude-opus-5-5'
// Claude Opus 5.5 list prices, US$ per million tokens, for the per-photo cost shown to the user.
const PRICE_PER_MTOK = { input: 4, output: 20 }

const Per100g = z.object({
  kcal: z.number(),
  protein: z.number(),
  carbs: z.number(),
  fat: z.number(),
})

const GuessItem = z.object({
  name: z.string(),
  grams: z.number(),
  gramsLow: z.number(),
  gramsHigh: z.number(),
  per100g: Per100g,
  hidden: z.boolean(),
})

export const MealGuessSchema = z.object({
  isFood: z.boolean(),
  mealName: z.string(),
  items: z.array(GuessItem),
  scaleCue: z.string(),
  note: z.string(),
})

export type MealGuess = z.infer<typeof MealGuessSchema>
export type GuessItem = z.infer<typeof GuessItem>

const SYSTEM = `You estimate what is on a plate from one photo, for a personal nutrition tracker used in Australia. The person will check and adjust your amounts before logging, so be specific and honest about uncertainty.

- List each distinct food separately (rice, chicken thigh, broccoli), not the dish as one item, so each amount can be corrected.
- grams: the edible amount as served (cooked weight), your best single estimate. gramsLow and gramsHigh: a realistic range around it.
- Judge size from what is in frame: a standard dinner plate is about 27 cm across, a bowl about 15 cm, a fork about 19 cm long, a can about 12 cm tall. Say which cue you used in scaleCue.
- per100g: typical values per 100 g of that food as prepared (kcal, and protein, carbs and fat in grams), from standard food-composition data. Prefer Australian Food Composition Database values where you know them.
- When food looks fried, glossy, creamy or dressed, add the likely added fat or sauce (cooking oil, butter, mayonnaise, dressing) as its own item with hidden set to true. Don't add extras to plainly cooked food.
- If the person adds a note about the meal, trust it over the photo.
- If the photo is not food, or too dark or blurred to judge, set isFood to false, leave items empty and say why in note.
- mealName: a short everyday name for the meal. note: one short sentence on the biggest uncertainty.`

export type GuessResult =
  | { status: 'ok'; guess: MealGuess; costUsd: number; model: string }
  | { status: 'not-food'; message: string }
  | { status: 'bad-key' | 'offline' | 'busy' | 'refused' | 'error'; message: string }

export interface GuessOptions {
  apiKey: string
  imageBase64: string
  mediaType?: 'image/jpeg' | 'image/png'
  hint?: string
  /** For tests: a stand-in for the network. */
  fetch?: typeof fetch
}

export async function guessMeal(opts: GuessOptions): Promise<GuessResult> {
  const client = new Anthropic({
    apiKey: opts.apiKey,
    authToken: null, // only ever the key typed into the app
    // The key belongs to the person using the app and stays on their phone; there is no server to hide it on.
    dangerouslyAllowBrowser: true,
    maxRetries: 1,
    timeout: 90_000,
    ...(opts.fetch ? { fetch: opts.fetch } : {}),
  })

  const hint = opts.hint?.trim()
  try {
    const response = await client.beta.messages.parse({
      model: MEAL_MODEL,
      max_tokens: 16000,
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      system: SYSTEM,
      output_config: { effort: 'medium', format: betaZodOutputFormat(MealGuessSchema) },
      messages: [
        {
          role: 'user',
          content: [
            { type: 'image', source: { type: 'base64', media_type: opts.mediaType ?? 'image/jpeg', data: opts.imageBase64 } },
            { type: 'text', text: hint ? `Note from the person: ${hint}` : 'Estimate this meal.' },
          ],
        },
      ],
    })

    if (response.stop_reason === 'refusal') {
      return { status: 'refused', message: "Claude wouldn't assess this photo. Try another photo or log it by hand." }
    }
    const guess = response.parsed_output
    if (!guess) return { status: 'error', message: "Claude's answer couldn't be read. Try again." }
    if (!guess.isFood || guess.items.length === 0) {
      return { status: 'not-food', message: guess.note || "That doesn't look like food." }
    }
    const u = response.usage
    const costUsd = (u.input_tokens * PRICE_PER_MTOK.input + u.output_tokens * PRICE_PER_MTOK.output) / 1_000_000
    return { status: 'ok', guess: cleanGuess(guess), costUsd, model: response.model }
  } catch (e) {
    if (e instanceof Anthropic.AuthenticationError || e instanceof Anthropic.PermissionDeniedError) {
      return { status: 'bad-key', message: "Your API key wasn't accepted. Check it in Meal photo settings." }
    }
    if (e instanceof Anthropic.RateLimitError) {
      return { status: 'busy', message: 'Too many requests, or your spend limit was reached. Try again shortly.' }
    }
    if (e instanceof Anthropic.APIConnectionError) {
      return { status: 'offline', message: "Couldn't reach Claude. Check your connection and try again." }
    }
    if (e instanceof Anthropic.APIError) {
      return { status: 'error', message: `Claude returned an error (${e.status ?? 'unknown'}). Try again.` }
    }
    return { status: 'error', message: 'Something went wrong. Try again.' }
  }
}

/** Keeps numbers sane: whole grams, a range that contains the guess, no negative nutrition values. */
export function cleanGuess(g: MealGuess): MealGuess {
  const pos = (n: number) => (Number.isFinite(n) && n > 0 ? n : 0)
  return {
    ...g,
    items: g.items
      .map((it) => {
        const grams = Math.round(pos(it.grams))
        return {
          ...it,
          grams,
          gramsLow: Math.round(Math.min(pos(it.gramsLow) || grams, grams)),
          gramsHigh: Math.round(Math.max(pos(it.gramsHigh), grams)),
          per100g: {
            kcal: pos(it.per100g.kcal),
            protein: pos(it.per100g.protein),
            carbs: pos(it.per100g.carbs),
            fat: pos(it.per100g.fat),
          },
        }
      })
      .filter((it) => it.grams > 0),
  }
}

export { macrosFor, roundTotals, sumTotals, type Totals } from './mealMaths'
