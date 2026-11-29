import { useState } from 'react'
import { db } from '../../db/db'
import type { Profile, Sex } from '../../db/types'
import { calculateTargets, validateStats, LIMITS, type TargetInput } from '../../lib/targets'
import { TargetsCard } from './TargetsCard'

const DEFAULTS = { surplusPct: 10, proteinGPerKg: 2.0 }

interface Props {
  existing?: Profile
  onDone: () => void
}

function toNumber(s: string): number | undefined {
  if (s.trim() === '') return undefined
  const n = Number(s.replace(',', '.'))
  return Number.isFinite(n) ? n : undefined
}

export function SetupScreen({ existing, onDone }: Props) {
  const [sex, setSex] = useState<Sex>(existing?.sex ?? 'male')
  const [age, setAge] = useState(existing ? String(existing.age) : '')
  const [height, setHeight] = useState(existing ? String(existing.heightCm) : '')
  const [weight, setWeight] = useState(existing ? String(existing.weightKg) : '')
  const [touched, setTouched] = useState<Record<string, boolean>>({})
  const [saving, setSaving] = useState(false)

  const stats = { sex, age: toNumber(age), heightCm: toNumber(height), weightKg: toNumber(weight) }
  const errors = validateStats(stats)
  const valid = Object.keys(errors).length === 0
  const input: TargetInput | null = valid
    ? { sex, age: stats.age!, heightCm: stats.heightCm!, weightKg: stats.weightKg!, ...DEFAULTS }
    : null
  const show = (k: keyof typeof errors) => (touched[k] ? errors[k] : undefined)

  async function save() {
    if (!input) return
    setSaving(true)
    const profile: Profile = {
      id: 'me',
      ...input,
      goal: 'leanBulk',
      currentTargets: calculateTargets(input).targets,
      updatedAt: new Date().toISOString(),
    }
    await db.profile.put(profile)
    setSaving(false)
    onDone()
  }

  const numberField = (
    id: 'age' | 'heightCm' | 'weightKg',
    n: number,
    label: string,
    unit: string,
    value: string,
    set: (v: string) => void,
    hint?: string,
    decimal = false,
  ) => (
    <div className="field">
      <label htmlFor={id}>
        {n > 0 && <span className="qnum">{n}</span>}
        {label}
      </label>
      {hint && <span className="hint">{hint}</span>}
      <div className="input-unit">
        <input
          id={id}
          inputMode={decimal ? 'decimal' : 'numeric'}
          enterKeyHint="next"
          autoComplete="off"
          placeholder={`${LIMITS[id][0]}–${LIMITS[id][1]}`}
          value={value}
          onChange={(e) => set(e.target.value)}
          onBlur={() => setTouched((t) => ({ ...t, [id]: true }))}
          aria-invalid={Boolean(show(id))}
          aria-describedby={show(id) ? `${id}-err` : undefined}
        />
        <span>{unit}</span>
      </div>
      {show(id) && (
        <span className="error" id={`${id}-err`}>
          {show(id)}
        </span>
      )}
    </div>
  )

  return (
    <div className="stack">
      <div>
        <h1>{existing ? 'Your details' : 'Set your targets'}</h1>
        <p className="lead">Four questions. The app works out your daily calories and macros, and explains each one.</p>
      </div>

      <div className="card stack">
        <div className="field">
          <span className="label">
            <span className="qnum">1</span>Sex and age
          </span>
          <span className="hint">The calorie formula uses both.</span>
          <div className="segmented" role="group" aria-label="Sex">
            {(['male', 'female'] as const).map((s) => (
              <button key={s} type="button" aria-pressed={sex === s} onClick={() => setSex(s)}>
                {s === 'male' ? 'Male' : 'Female'}
              </button>
            ))}
          </div>
        </div>
        {numberField('age', 0, 'Age', 'years', age, setAge)}
        {numberField('heightCm', 2, 'Height', 'cm', height, setHeight)}
        {numberField('weightKg', 3, 'Weight', 'kg', weight, setWeight, 'Morning, after the toilet, before eating.', true)}
        <div className="field">
          <span className="label">
            <span className="qnum">4</span>Goal
          </span>
          <div className="choice" role="radio" aria-checked="true">
            <span className="dot" aria-hidden="true" />
            <span>
              <b>Build muscle, stay lean</b>
              <br />
              <span className="muted small">
                A lean bulk: eat about 10% more than you burn, with plenty of protein.
              </span>
            </span>
          </div>
        </div>
      </div>

      {input ? (
        <TargetsCard input={input} title="Your targets" />
      ) : (
        <p className="muted small">Fill in age, height and weight to see your targets.</p>
      )}

      <button className="btn primary block" disabled={!input || saving} onClick={save}>
        Save my targets
      </button>
      {existing && (
        <button className="btn quiet" onClick={onDone}>
          Cancel
        </button>
      )}
    </div>
  )
}
