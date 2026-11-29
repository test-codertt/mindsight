import { describe, expect, it } from 'vitest'
import { PantryDB, getSetting, setSetting } from './db'
import { calculateTargets } from '../lib/targets'
import type { Profile } from './types'

describe('on-device database', () => {
  it('saves and reads back a profile with its targets', async () => {
    const db = new PantryDB('test-profile')
    const input = { sex: 'male' as const, age: 30, heightCm: 178, weightKg: 78, surplusPct: 10, proteinGPerKg: 2 }
    const profile: Profile = {
      id: 'me', ...input, goal: 'leanBulk', currentTargets: calculateTargets(input).targets, updatedAt: '2026-11-29T00:00:00Z',
    }
    await db.profile.put(profile)
    expect(await db.profile.get('me')).toEqual(profile)
    db.close()
  })

  it('keeps settings across a reopen of the database', async () => {
    const first = new PantryDB('test-settings')
    await setSetting('proof.storage', { savedAt: 'x', launchAtSave: 1 }, first)
    first.close()
    const second = new PantryDB('test-settings')
    expect(await getSetting('proof.storage', second)).toEqual({ savedAt: 'x', launchAtSave: 1 })
    second.close()
  })
})
