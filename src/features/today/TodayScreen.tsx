import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, getSetting } from '../../db/db'
import type { Profile } from '../../db/types'
import { fmt } from '../../lib/targets'
import { MealPhoto, KEY_SETTING } from '../meal/MealPhoto'
import { TargetsCard } from '../setup/TargetsCard'

function startOfToday(): string {
  const d = new Date()
  d.setHours(0, 0, 0, 0)
  return d.toISOString()
}

export function TodayScreen({ profile, onEdit }: { profile: Profile; onEdit: () => void }) {
  const today = new Date().toLocaleDateString('en-AU', { weekday: 'long', day: 'numeric', month: 'long' })
  const entries = useLiveQuery(() => db.logEntries.where('dateTime').aboveOrEqual(startOfToday()).sortBy('dateTime'), []) ?? []
  const hasKey = useLiveQuery(async () => Boolean(await getSetting<string>(KEY_SETTING)), [], false)
  const [snapping, setSnapping] = useState(false)

  const eaten = entries.reduce((a, e) => ({ kcal: a.kcal + e.macros.kcal, protein: a.protein + e.macros.protein }), { kcal: 0, protein: 0 })
  const t = profile.currentTargets
  const pct = (v: number, of: number) => `${Math.min(100, (v / of) * 100).toFixed(0)}%`
  const anyEstimate = entries.some((e) => e.estimate)

  return (
    <div className="stack">
      <div>
        <p className="muted small" style={{ margin: 0 }}>{today}</p>
        <h1>Today</h1>
      </div>

      <section className="card stack" style={{ gap: 12 }} aria-label="Eaten today">
        <h2>Eaten today</h2>
        <div className="meter">
          <div className="meter-head">
            <span>Calories</span>
            <span className="num"><b>{fmt(eaten.kcal)}</b> / {fmt(t.kcal)} kcal</span>
          </div>
          <div className="bar"><i style={{ width: pct(eaten.kcal, t.kcal) }} /></div>
        </div>
        <div className="meter">
          <div className="meter-head">
            <span>Protein</span>
            <span className="num"><b>{fmt(eaten.protein)}</b> / {t.proteinG} g</span>
          </div>
          <div className="bar"><i style={{ width: pct(eaten.protein, t.proteinG) }} /></div>
        </div>
        {entries.length > 0 ? (
          <ul className="log-list">
            {entries.map((e) => (
              <li key={e.id}>
                <span className="what">
                  <b>{e.label ?? 'Meal'}</b>
                  <span className="muted small">
                    {new Date(e.dateTime).toLocaleTimeString('en-AU', { hour: 'numeric', minute: '2-digit' })} ·{' '}
                    {fmt(e.macros.kcal)} kcal · {fmt(e.macros.protein)} g protein{e.estimate ? ' · estimate' : ''}
                  </span>
                </span>
                <button className="btn quiet small" aria-label={`Remove ${e.label ?? 'meal'}`} onClick={() => void db.logEntries.delete(e.id)}>
                  Remove
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="muted small" style={{ margin: 0 }}>Nothing logged yet today.</p>
        )}
        {anyEstimate && (
          <p className="muted small" style={{ margin: 0 }}>Photo guesses can be 20–40% off. The Sunday weight check corrects for it over time.</p>
        )}
      </section>

      <button className="btn primary block" onClick={() => setSnapping(true)}>
        Snap a meal
      </button>

      <TargetsCard input={profile} title="Your daily targets" />
      <button className="btn block" onClick={onEdit}>
        Change my details
      </button>

      {snapping && <MealPhoto hasKey={Boolean(hasKey)} onClose={() => setSnapping(false)} onLogged={() => setSnapping(false)} />}
    </div>
  )
}
