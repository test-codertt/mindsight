import { describe, expect, it } from 'vitest'
import { bmrMifflinStJeor, calculateTargets, kcalToKj, validateStats } from './targets'

describe('starting targets', () => {
  // The worked example from the plan: male, 78 kg, 178 cm, 30 y.
  const example = { sex: 'male' as const, age: 30, heightCm: 178, weightKg: 78, surplusPct: 10, proteinGPerKg: 2.0 }

  it('BMR matches Mifflin–St Jeor worked by hand', () => {
    // 10 x 78 + 6.25 x 178 - 5 x 30 + 5 = 780 + 1112.5 - 150 + 5
    expect(bmrMifflinStJeor(example)).toBe(1747.5)
  })

  it('TDEE = BMR x 1.55', () => {
    expect(calculateTargets(example).tdee).toBeCloseTo(2708.625, 3)
  })

  it('daily targets match the plan doc', () => {
    expect(calculateTargets(example).targets).toEqual({ kcal: 2980, proteinG: 156, fatG: 83, carbsG: 403 })
  })

  it('weekly gain range is 0.25–0.5% of bodyweight', () => {
    const [low, high] = calculateTargets(example).weeklyGainKg
    expect(low).toBeCloseTo(0.195, 3)
    expect(high).toBeCloseTo(0.39, 3)
  })

  it('uses the female constant (-161) for female profiles', () => {
    const female = { ...example, sex: 'female' as const, weightKg: 60, heightCm: 165 }
    expect(bmrMifflinStJeor(female)).toBe(1320.25)
    expect(calculateTargets(female).targets).toEqual({ kcal: 2250, proteinG: 120, fatG: 63, carbsG: 302 })
  })

  it('macro calories add back up to the calorie target within rounding', () => {
    const { kcal, proteinG, fatG, carbsG } = calculateTargets(example).targets
    expect(Math.abs(proteinG * 4 + fatG * 9 + carbsG * 4 - kcal)).toBeLessThanOrEqual(10)
  })
})

describe('units and validation', () => {
  it('converts kcal to kJ (1 kcal = 4.184 kJ)', () => {
    expect(kcalToKj(100)).toBeCloseTo(418.4, 5)
  })

  it('flags missing and out-of-range stats', () => {
    expect(validateStats({ age: 30, heightCm: 178, weightKg: 78 })).toEqual({})
    expect(validateStats({ age: 12, heightCm: 178 })).toEqual({
      age: 'Age should be 16–90 years',
      weightKg: 'Weight is needed',
    })
  })
})
