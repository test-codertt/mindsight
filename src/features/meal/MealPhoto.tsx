import { useRef, useState } from 'react'
import { db, getSetting, setSetting } from '../../db/db'
import { toJpegBase64 } from '../../lib/image'
import type { GuessResult, MealGuess } from '../../lib/mealGuess'
import { fmt } from '../../lib/targets'
import { useCamera } from '../camera/useCamera'
import { useLockBodyScroll } from '../camera/useLockBodyScroll'
import { macrosFor, roundTotals, sumTotals } from '../../lib/mealMaths'

// Never included in backups: settings whose key starts with "secret." stay on this phone.
export const KEY_SETTING = 'secret.anthropicKey'

type Step =
  | { kind: 'key' }
  | { kind: 'capture' }
  | { kind: 'thinking'; photo: string }
  | { kind: 'review'; photo: string; guess: MealGuess; costUsd: number }
  | { kind: 'problem'; photo?: string; message: string; fixKey?: boolean }

interface Props {
  hasKey: boolean
  onClose: () => void
  onLogged: () => void
}

export function MealPhoto({ hasKey, onClose, onLogged }: Props) {
  const [step, setStep] = useState<Step>(hasKey ? { kind: 'capture' } : { kind: 'key' })
  const [hint, setHint] = useState('')
  const run = useRef(0)
  useLockBodyScroll()

  async function analyse(source: Blob | HTMLVideoElement) {
    const id = ++run.current
    let image: { base64: string; dataUrl: string }
    try {
      image = await toJpegBase64(source)
    } catch {
      setStep({ kind: 'problem', message: "That photo couldn't be opened. Try another one." })
      return
    }
    setStep({ kind: 'thinking', photo: image.dataUrl })
    const apiKey = (await getSetting<string>(KEY_SETTING)) ?? ''
    // Loaded on first use so the rest of the app stays small and fast.
    const { guessMeal } = await import('../../lib/mealGuess')
    const result: GuessResult = await guessMeal({ apiKey, imageBase64: image.base64, hint })
    if (id !== run.current) return // cancelled or retaken meanwhile
    if (result.status === 'ok') setStep({ kind: 'review', photo: image.dataUrl, guess: result.guess, costUsd: result.costUsd })
    else setStep({ kind: 'problem', photo: image.dataUrl, message: result.message, fixKey: result.status === 'bad-key' })
  }

  const title = step.kind === 'key' ? 'Meal photo setup' : step.kind === 'review' ? 'Check the guess' : 'Snap a meal'

  return (
    <div className="sheet" role="dialog" aria-modal="true" aria-label={title}>
      <div className="sheet-inner">
        <div className="sheet-head">
          <h2>{title}</h2>
          <button className="btn small" onClick={() => { run.current++; onClose() }}>
            Close
          </button>
        </div>

        {step.kind === 'key' && <KeySetup hasKey={hasKey} onSaved={() => setStep({ kind: 'capture' })} />}

        {step.kind === 'capture' && (
          <Capture hint={hint} setHint={setHint} onShot={(s) => void analyse(s)} onKeySettings={() => setStep({ kind: 'key' })} />
        )}

        {step.kind === 'thinking' && (
          <div className="stack">
            <img className="meal-photo" src={step.photo} alt="Your meal" />
            <p role="status" style={{ margin: 0 }}>
              <b>Looking at your meal…</b>
              <br />
              <span className="muted small">Usually 10–30 seconds.</span>
            </p>
            <button className="btn" onClick={() => { run.current++; setStep({ kind: 'capture' }) }}>
              Cancel
            </button>
          </div>
        )}

        {step.kind === 'review' && (
          <Review
            photo={step.photo}
            guess={step.guess}
            costUsd={step.costUsd}
            onRetake={() => setStep({ kind: 'capture' })}
            onLog={async (entry) => {
              await db.logEntries.add(entry)
              onLogged()
            }}
          />
        )}

        {step.kind === 'problem' && (
          <div className="stack">
            {step.photo && <img className="meal-photo" src={step.photo} alt="Your meal" />}
            <div className="notice warn" role="alert">{step.message}</div>
            {step.fixKey ? (
              <button className="btn primary block" onClick={() => setStep({ kind: 'key' })}>Check my API key</button>
            ) : (
              <button className="btn primary block" onClick={() => setStep({ kind: 'capture' })}>Try again</button>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

function KeySetup({ hasKey, onSaved }: { hasKey: boolean; onSaved: () => void }) {
  const [key, setKey] = useState('')
  const [error, setError] = useState<string | null>(null)
  const trimmed = key.trim()

  return (
    <div className="stack">
      <p style={{ margin: 0 }}>
        Meal photos use Claude, Anthropic's AI, to name each food and guess its grams. You pay Anthropic directly:
        about <b>US$0.03 a photo</b>. Everything else in the app stays free.
      </p>
      <ol className="steps">
        <li>
          Sign in at{' '}
          <a href="https://platform.claude.com/settings/keys" target="_blank" rel="noopener noreferrer">
            platform.claude.com
          </a>{' '}
          and create an API key just for this app.
        </li>
        <li>Set a monthly spend limit there (US$10 covers about 300 photos).</li>
        <li>Paste the key below.</li>
      </ol>
      <form
        className="card stack"
        onSubmit={async (e) => {
          e.preventDefault()
          if (!trimmed.startsWith('sk-')) {
            setError('API keys start with "sk-". Copy the whole key.')
            return
          }
          await setSetting(KEY_SETTING, trimmed)
          onSaved()
        }}
      >
        <div className="field">
          <label htmlFor="api-key">Anthropic API key</label>
          <div className="input-unit">
            <input
              id="api-key"
              type="password"
              autoComplete="off"
              autoCapitalize="off"
              spellCheck={false}
              placeholder={hasKey ? 'Saved. Paste a new one to replace it.' : 'sk-ant-…'}
              value={key}
              onChange={(e) => { setKey(e.target.value); setError(null) }}
            />
          </div>
          {error && <span className="error">{error}</span>}
          <span className="hint">The key stays on this phone. It is never backed up or shared.</span>
        </div>
        <button className="btn primary block" type="submit" disabled={trimmed.length < 10}>
          Save key
        </button>
      </form>
      {hasKey && (
        <button
          className="btn quiet"
          onClick={async () => { await db.settings.delete(KEY_SETTING); location.reload() }}
        >
          Remove my key from this phone
        </button>
      )}
    </div>
  )
}

function Capture({
  hint, setHint, onShot, onKeySettings,
}: { hint: string; setHint: (s: string) => void; onShot: (s: Blob | HTMLVideoElement) => void; onKeySettings: () => void }) {
  const canLive = typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getUserMedia
  const [liveFailed, setLiveFailed] = useState<string | null>(canLive ? null : "This browser can't open the live camera. Use a photo instead.")

  const photoInput = (label: string, primary: boolean) => (
    <label className={`btn block ${primary ? 'primary' : ''}`}>
      {label}
      {/* No capture attribute: the phone offers the camera or a photo you already took. */}
      <input className="visually-hidden" type="file" accept="image/*" onChange={(e) => { const f = e.target.files?.[0]; if (f) onShot(f) }} />
    </label>
  )

  return (
    <div className="stack">
      {liveFailed ? (
        <>
          <div className="notice warn">{liveFailed}</div>
          {photoInput('Take or choose a photo', true)}
        </>
      ) : (
        <LiveMealCamera onFail={setLiveFailed} onShot={onShot} />
      )}
      <div className="field">
        <label htmlFor="meal-hint">Anything the photo can't show? (optional)</label>
        <div className="input-unit">
          <input
            id="meal-hint"
            style={{ fontSize: 16 }}
            placeholder="e.g. fried in 1 tbsp oil, rice under the curry"
            value={hint}
            onChange={(e) => setHint(e.target.value)}
          />
        </div>
      </div>
      {!liveFailed && photoInput('Use a photo instead', false)}
      <p className="muted small" style={{ margin: 0 }}>
        Tip: shoot from above at arm's length with the whole plate and a fork in frame, so Claude can judge size.{' '}
        <button className="linkish" onClick={onKeySettings}>API key</button>
      </p>
    </div>
  )
}

function LiveMealCamera({ onFail, onShot }: { onFail: (why: string) => void; onShot: (v: HTMLVideoElement) => void }) {
  const { videoRef, live } = useCamera({ onFail, width: 1920, height: 1080 })
  return (
    <>
      <div className="viewfinder meal">
        <video ref={videoRef} playsInline muted autoPlay />
      </div>
      <button className="btn primary block" disabled={!live} onClick={() => videoRef.current && onShot(videoRef.current)}>
        {live ? 'Snap' : 'Starting the camera…'}
      </button>
    </>
  )
}

function Review({
  photo, guess, costUsd, onRetake, onLog,
}: {
  photo: string
  guess: MealGuess
  costUsd: number
  onRetake: () => void
  onLog: (entry: import('../../db/types').LogEntry) => Promise<void>
}) {
  const [items, setItems] = useState(guess.items)
  const [saving, setSaving] = useState(false)
  const totals = roundTotals(sumTotals(items.map((i) => macrosFor(i.per100g, i.grams))))
  const setGrams = (idx: number, grams: number) =>
    setItems((list) => list.map((it, i) => (i === idx ? { ...it, grams: Math.max(0, Math.round(grams)) } : it)))

  return (
    <div className="stack">
      <div className="review-head">
        <img className="meal-thumb" src={photo} alt="Your meal" />
        <div>
          <span className="pill warn">Estimate</span>
          <h3 style={{ marginTop: 6 }}>{guess.mealName}</h3>
        </div>
      </div>

      <section className="card" aria-label="Meal total">
        <div className="kcal-hero">
          <strong className="num">{fmt(totals.kcal)}</strong>
          <span>kcal</span>
        </div>
        <div className="kv" style={{ gridTemplateColumns: 'repeat(3, minmax(0, 1fr))' }}>
          <div><b>{totals.protein} g</b><span>protein</span></div>
          <div><b>{totals.carbs} g</b><span>carbs</span></div>
          <div><b>{totals.fat} g</b><span>fat</span></div>
        </div>
      </section>

      <p className="small" style={{ margin: 0 }}>
        Check each amount. Tap − or + to change it by 10 g; the total updates.
      </p>
      <ul className="items" aria-label="Foods in this meal">
        {items.map((it, i) => {
          const kcal = Math.round(macrosFor(it.per100g, it.grams).kcal)
          return (
            <li key={`${it.name}-${i}`} className="item-row">
              <div className="item-main">
                <b>{it.name}</b>
                <span className="small item-meta">
                  <span className="nowrap"><b className="num">{kcal}</b> kcal</span>
                  <span className="muted nowrap">likely {it.gramsLow}–{it.gramsHigh} g</span>
                  {it.hidden && <span className="muted nowrap">not visible, guessed</span>}
                </span>
              </div>
              <div className="stepper" role="group" aria-label={`${it.name} grams`}>
                <button aria-label={`Less ${it.name}`} onClick={() => setGrams(i, it.grams - 10)}>−</button>
                <span className="num">{it.grams} g</span>
                <button aria-label={`More ${it.name}`} onClick={() => setGrams(i, it.grams + 10)}>+</button>
              </div>
              <button className="remove" aria-label={`Remove ${it.name}`} onClick={() => setItems((l) => l.filter((_, j) => j !== i))}>
                ×
              </button>
            </li>
          )
        })}
      </ul>

      <p className="muted small" style={{ margin: 0 }}>
        {guess.note} Size judged from: {guess.scaleCue.toLowerCase()}.
      </p>

      <button
        className="btn primary block"
        disabled={saving || items.every((i) => i.grams === 0)}
        onClick={async () => {
          setSaving(true)
          const kept = items.filter((i) => i.grams > 0)
          await onLog({
            id: crypto.randomUUID(),
            dateTime: new Date().toISOString(),
            kind: 'photo',
            refId: '',
            label: guess.mealName,
            items: kept.map((i) => ({ name: i.name, grams: i.grams, macros: macrosFor(i.per100g, i.grams) })),
            macros: roundTotals(sumTotals(kept.map((i) => macrosFor(i.per100g, i.grams)))),
            estimate: true,
          })
        }}
      >
        Log it
      </button>
      <button className="btn" onClick={onRetake}>Retake</button>
      <p className="muted small" style={{ margin: 0, textAlign: 'center' }}>
        This guess cost about US${costUsd < 0.01 ? '0.01' : fmt(costUsd, 2)}.
      </p>
    </div>
  )
}
