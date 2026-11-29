const COPY = {
  pantry: { title: 'Pantry', milestone: 3, body: 'Fridge, freezer and pantry, sorted by use-by date, and backed up to your Google Sheet.' },
  plan: { title: 'Plan', milestone: 4, body: "The week's meals and cook mode: equipment, numbered steps, timers and grams per container." },
  shop: { title: 'Shop', milestone: 6, body: 'Only what you are missing, split into supermarket and Asian grocer.' },
  progress: { title: 'Progress', milestone: 7, body: 'Trend weight, average calories and protein, and your Sunday review.' },
} as const

export type PlaceholderKey = keyof typeof COPY

export function Placeholder({ which }: { which: PlaceholderKey }) {
  const c = COPY[which]
  return (
    <div className="placeholder">
      <h1>{c.title}</h1>
      <span className="pill wait ms">Milestone {c.milestone}</span>
      <p className="lead">{c.body}</p>
    </div>
  )
}
