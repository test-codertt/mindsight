const s = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round' } as const

export const Icons = {
  today: () => (
    <svg viewBox="0 0 24 24" {...s} aria-hidden="true"><circle cx="12" cy="12" r="4" /><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M5.6 18.4 7 17M17 7l1.4-1.4" /></svg>
  ),
  pantry: () => (
    <svg viewBox="0 0 24 24" {...s} aria-hidden="true"><rect x="6" y="7" width="12" height="14" rx="2" /><path d="M8 3h8v4H8zM6 12h12" /></svg>
  ),
  plan: () => (
    <svg viewBox="0 0 24 24" {...s} aria-hidden="true"><rect x="4" y="5" width="16" height="15" rx="2" /><path d="M4 10h16M9 3v4M15 3v4" /></svg>
  ),
  shop: () => (
    <svg viewBox="0 0 24 24" {...s} aria-hidden="true"><path d="M5 8h14l-1.2 12H6.2z" /><path d="M9 8V6a3 3 0 0 1 6 0v2" /></svg>
  ),
  progress: () => (
    <svg viewBox="0 0 24 24" {...s} aria-hidden="true"><path d="M4 19h16" /><path d="m5 15 4-4 3 3 6-7" /></svg>
  ),
}
