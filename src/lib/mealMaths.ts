// Meal maths with no dependencies, so screens can use it without loading the Claude SDK.

export interface Totals {
  kcal: number
  protein: number
  carbs: number
  fat: number
}

/** Macros for an amount, from per-100 g values: grams / 100 x per100g. */
export function macrosFor(per100g: Totals, grams: number): Totals {
  const f = grams / 100
  return { kcal: per100g.kcal * f, protein: per100g.protein * f, carbs: per100g.carbs * f, fat: per100g.fat * f }
}

export function sumTotals(list: Totals[]): Totals {
  return list.reduce(
    (a, t) => ({ kcal: a.kcal + t.kcal, protein: a.protein + t.protein, carbs: a.carbs + t.carbs, fat: a.fat + t.fat }),
    { kcal: 0, protein: 0, carbs: 0, fat: 0 },
  )
}

export function roundTotals(t: Totals): Totals {
  return { kcal: Math.round(t.kcal), protein: Math.round(t.protein), carbs: Math.round(t.carbs), fat: Math.round(t.fat) }
}
