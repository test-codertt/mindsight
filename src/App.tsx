import { useEffect, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from './db/db'
import { Icons } from './Icons'
import { PhoneCheck } from './features/check/PhoneCheck'
import { Placeholder } from './features/placeholder/Placeholder'
import { SetupScreen } from './features/setup/SetupScreen'
import { TodayScreen } from './features/today/TodayScreen'

type Tab = 'today' | 'pantry' | 'plan' | 'shop' | 'progress'
type View = Tab | 'check' | 'edit'

const TABS: { id: Tab; label: string }[] = [
  { id: 'today', label: 'Today' },
  { id: 'pantry', label: 'Pantry' },
  { id: 'plan', label: 'Plan' },
  { id: 'shop', label: 'Shop' },
  { id: 'progress', label: 'Progress' },
]

export function App() {
  // undefined while loading, null when there is no profile yet.
  const profile = useLiveQuery(async () => (await db.profile.get('me')) ?? null, [])
  const [view, setView] = useState<View>('today')
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [view, profile === null])

  if (profile === undefined) return null

  const needsSetup = profile === null
  const showTabs = !needsSetup && view !== 'edit'

  let body
  if (view === 'check') body = <PhoneCheck />
  else if (needsSetup) body = <SetupScreen onDone={() => setView('today')} />
  else if (view === 'edit') body = <SetupScreen existing={profile} onDone={() => setView('today')} />
  else if (view === 'today') body = <TodayScreen profile={profile} onEdit={() => setView('edit')} />
  else body = <Placeholder which={view} />

  return (
    <div className="app">
      <header className="topbar">
        <button className="wordmark" style={{ border: 0, background: 'none', padding: 0 }} onClick={() => setView('today')}>
          Pantry <span>to</span> Plate
        </button>
        <button
          className="btn small"
          aria-pressed={view === 'check'}
          onClick={() => setView(view === 'check' ? 'today' : 'check')}
        >
          {view === 'check' ? 'Done' : 'Phone check'}
        </button>
      </header>
      <main className={showTabs ? '' : 'no-tabs'}>{body}</main>
      {showTabs && (
        <nav className="tabbar" aria-label="Sections">
          {TABS.map((t) => {
            const Icon = Icons[t.id]
            return (
              <button key={t.id} aria-current={view === t.id ? 'page' : undefined} onClick={() => setView(t.id)}>
                <Icon />
                {t.label}
              </button>
            )
          })}
        </nav>
      )}
    </div>
  )
}
