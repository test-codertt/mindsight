// The data model from the plan. Later milestones fill in the screens that use each record.

export type Sex = 'male' | 'female'
export type Goal = 'leanBulk'

export interface Macros {
  kcal: number
  protein: number
  carbs: number
  fat: number
  fibre?: number
}

export interface Targets {
  kcal: number
  proteinG: number
  fatG: number
  carbsG: number
}

export interface Profile {
  id: 'me'
  sex: Sex
  age: number
  heightCm: number
  weightKg: number
  goal: Goal
  surplusPct: number
  proteinGPerKg: number
  currentTargets: Targets
  updatedAt: string
}

export type FoodSource = 'AFCD' | 'OFF' | 'label'
export type Store = 'supermarket' | 'asian'

export interface Food {
  id: string
  name: string
  aliases: string[]
  per100g: Macros
  source: FoodSource
  barcode?: string
  gramsPerUnit?: number
  store: Store
  reorderQty?: number
}

export type Location = 'fridge' | 'freezer' | 'pantry'

export interface PantryItem {
  id: string
  foodId: string
  grams?: number
  units?: number
  location: Location
  addedDate: string
  useBy?: string
  lowThreshold?: number
}

export interface RecipeStep {
  text: string
  minutes?: number
  parallel?: boolean
  crucial?: boolean
}

export interface Recipe {
  id: string
  name: string
  cuisine: string
  minutes: number
  batchServings: number
  ingredients: { foodId: string; grams: number }[]
  cookedYieldGrams?: number
  steps: RecipeStep[]
  equipment: string[]
  fridgeDays: number
}

export interface CookedBatch {
  id: string
  recipeId: string
  cookedDate: string
  servingsLeft: number
  useBy: string
  gramsPerServe?: number
}

export type MealSlot = 'B' | 'L' | 'D' | 'S'

export interface MealPlan {
  weekStart: string
  slots: { date: string; meal: MealSlot; recipeId?: string; foodId?: string; servings: number }[]
}

export interface LogEntry {
  id: string
  dateTime: string
  kind: 'recipe' | 'food' | 'takeaway' | 'photo'
  refId: string
  servings?: number
  grams?: number
  macros: Macros
  /** Meal photos: the meal's name and each food with its grams, as confirmed by the person. */
  label?: string
  items?: { name: string; grams: number; macros: Macros }[]
  /** True when the amounts are a guess (meal photo), so weekly checks can tell guesses from weighed food. */
  estimate?: boolean
}

export interface WeighIn {
  date: string
  kg: number
}

export type DayKind = 'rest' | 'gym' | 'hike' | 'long'

export interface DayType {
  date: string
  type: DayKind
}

export interface ShoppingItem {
  weekStart: string
  foodId: string
  qtyNeeded: number
  store: Store
  bought: boolean
}

// Key-value settings that stay on the phone (backup link, passphrase, phone-check results).
export interface Setting {
  key: string
  value: unknown
}
