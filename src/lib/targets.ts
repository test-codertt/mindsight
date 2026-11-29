import type { Sex, Targets } from '../db/types'

/** Lifting plus regular hiking, climbing, running. */
export const ACTIVITY_FACTOR = 1.55
export const KJ_PER_KCAL = 4.184
export const FAT_SHARE = 0.25
export const KCAL_PER_G = { protein: 4, carbs: 4, fat: 9 } as const

export interface BodyStats {
  sex: Sex
  age: number
  heightCm: number
  weightKg: number
}

export interface TargetInput extends BodyStats {
  surplusPct: number
  proteinGPerKg: number
}

export interface TargetWorking {
  bmr: number
  tdee: number
  kcalExact: number
  fatKcal: number
  targets: Targets
  weeklyGainKg: [number, number]
}

export const LIMITS = {
  age: [16, 90],
  heightCm: [120, 230],
  weightKg: [35, 250],
} as const

/** Mifflin–St Jeor: what your body burns lying still, in kcal per day. */
export function bmrMifflinStJeor({ sex, age, heightCm, weightKg }: BodyStats): number {
  return 10 * weightKg + 6.25 * heightCm - 5 * age + (sex === 'male' ? 5 : -161)
}

export function roundTo(value: number, step: number): number {
  return Math.round(value / step) * step
}

/** Starting targets: BMR x 1.55 x (1 + surplus); protein by bodyweight; fat 25% of kcal; carbs the rest. */
export function calculateTargets(input: TargetInput): TargetWorking {
  const bmr = bmrMifflinStJeor(input)
  const tdee = bmr * ACTIVITY_FACTOR
  const kcalExact = tdee * (1 + input.surplusPct / 100)
  const kcal = roundTo(kcalExact, 10)
  const proteinG = Math.round(input.proteinGPerKg * input.weightKg)
  const fatKcal = kcal * FAT_SHARE
  const fatG = Math.round(fatKcal / KCAL_PER_G.fat)
  const carbsG = Math.round((kcal - proteinG * KCAL_PER_G.protein - fatKcal) / KCAL_PER_G.carbs)
  return {
    bmr,
    tdee,
    kcalExact,
    fatKcal,
    targets: { kcal, proteinG, fatG, carbsG },
    // Target gain 0.25–0.5% of bodyweight per week (Iraki et al. 2019).
    weeklyGainKg: [input.weightKg * 0.0025, input.weightKg * 0.005],
  }
}

export function kcalToKj(kcal: number): number {
  return kcal * KJ_PER_KCAL
}

export type StatsErrors = Partial<Record<keyof typeof LIMITS, string>>

export function validateStats(stats: Partial<BodyStats>): StatsErrors {
  const errors: StatsErrors = {}
  const labels = { age: 'Age', heightCm: 'Height', weightKg: 'Weight' } as const
  const units = { age: 'years', heightCm: 'cm', weightKg: 'kg' } as const
  for (const key of Object.keys(LIMITS) as (keyof typeof LIMITS)[]) {
    const value = stats[key]
    const [min, max] = LIMITS[key]
    if (value === undefined || Number.isNaN(value)) errors[key] = `${labels[key]} is needed`
    else if (value < min || value > max) errors[key] = `${labels[key]} should be ${min}–${max} ${units[key]}`
  }
  return errors
}

export const fmt = (n: number, digits = 0) =>
  n.toLocaleString('en-AU', { minimumFractionDigits: digits, maximumFractionDigits: digits })
