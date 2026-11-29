import Dexie, { type EntityTable } from 'dexie'
import type {
  CookedBatch, DayType, Food, LogEntry, MealPlan, PantryItem, Profile, Recipe, Setting,
  ShoppingItem, WeighIn,
} from './types'

export class PantryDB extends Dexie {
  profile!: EntityTable<Profile, 'id'>
  foods!: EntityTable<Food, 'id'>
  pantryItems!: EntityTable<PantryItem, 'id'>
  recipes!: EntityTable<Recipe, 'id'>
  cookedBatches!: EntityTable<CookedBatch, 'id'>
  mealPlans!: EntityTable<MealPlan, 'weekStart'>
  logEntries!: EntityTable<LogEntry, 'id'>
  weighIns!: EntityTable<WeighIn, 'date'>
  dayTypes!: EntityTable<DayType, 'date'>
  shoppingItems!: Dexie.Table<ShoppingItem, [string, string]>
  settings!: EntityTable<Setting, 'key'>

  constructor(name = 'pantry-to-plate') {
    super(name)
    this.version(1).stores({
      profile: 'id',
      foods: 'id, name, barcode, *aliases, source, store',
      pantryItems: 'id, foodId, location, useBy',
      recipes: 'id, name',
      cookedBatches: 'id, recipeId, useBy',
      mealPlans: 'weekStart',
      logEntries: 'id, dateTime, kind',
      weighIns: 'date',
      dayTypes: 'date',
      shoppingItems: '[weekStart+foodId], weekStart, store',
      settings: 'key',
    })
  }
}

export const db = new PantryDB()

export async function getSetting<T>(key: string, database: PantryDB = db): Promise<T | undefined> {
  const row = await database.settings.get(key)
  return row?.value as T | undefined
}

export async function setSetting(key: string, value: unknown, database: PantryDB = db): Promise<void> {
  await database.settings.put({ key, value })
}
