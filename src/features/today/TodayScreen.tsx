import type { Profile } from '../../db/types'
import { TargetsCard } from '../setup/TargetsCard'

export function TodayScreen({ profile, onEdit }: { profile: Profile; onEdit: () => void }) {
  const today = new Date().toLocaleDateString('en-AU', { weekday: 'long', day: 'numeric', month: 'long' })
  return (
    <div className="stack">
      <div>
        <p className="muted small" style={{ margin: 0 }}>{today}</p>
        <h1>Today</h1>
      </div>
      <TargetsCard input={profile} title="Your daily targets" />
      <p className="muted small" style={{ margin: 0 }}>
        Meal cards, the day-type picker and the "ate it" button arrive in milestone 7.
      </p>
      <button className="btn block" onClick={onEdit}>
        Change my details
      </button>
    </div>
  )
}
