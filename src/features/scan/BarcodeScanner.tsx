import { useEffect, useRef, useState } from 'react'
import { detectBarcode, detectFromPhoto } from '../../lib/barcode'
import { isValidGtin } from '../../lib/gtin'

export type ScanMethod = 'live' | 'photo' | 'manual'
type Mode = 'live' | 'photo' | 'manual'

interface Props {
  title?: string
  onResult: (code: string, method: ScanMethod) => void
  onClose: () => void
}

const acceptable = (code: string) => (/^\d+$/.test(code) ? isValidGtin(code) : code.length > 0)

export function BarcodeScanner({ title = 'Scan a barcode', onResult, onClose }: Props) {
  const canLive = typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getUserMedia
  const [mode, setMode] = useState<Mode>(canLive ? 'live' : 'photo')
  const [message, setMessage] = useState<string | null>(
    canLive ? null : "This browser can't open the live camera. Take a photo of the barcode instead.",
  )

  return (
    <div className="sheet" role="dialog" aria-modal="true" aria-label={title}>
      <div className="sheet-inner">
        <div className="sheet-head">
          <h2>{title}</h2>
          <button className="btn small" onClick={onClose}>
            Close
          </button>
        </div>
        {message && <div className="notice warn">{message}</div>}

        {mode === 'live' && (
          <LiveCamera
            onCode={(c) => onResult(c, 'live')}
            onFail={(why) => {
              setMessage(why)
              setMode('photo')
            }}
          />
        )}
        {mode === 'photo' && <PhotoReader onCode={(c) => onResult(c, 'photo')} />}
        {mode === 'manual' && <ManualEntry onCode={(c) => onResult(c, 'manual')} />}

        <div className="alt-actions">
          {mode !== 'live' && canLive && (
            <button className="btn" onClick={() => { setMessage(null); setMode('live') }}>
              Live camera
            </button>
          )}
          {mode !== 'photo' && (
            <button className="btn" onClick={() => { setMessage(null); setMode('photo') }}>
              Use a photo
            </button>
          )}
          {mode !== 'manual' && (
            <button className="btn" onClick={() => { setMessage(null); setMode('manual') }}>
              Type the number
            </button>
          )}
        </div>
      </div>
    </div>
  )
}

function LiveCamera({ onCode, onFail }: { onCode: (c: string) => void; onFail: (why: string) => void }) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const [status, setStatus] = useState('Starting the camera…')
  const done = useRef(false)

  useEffect(() => {
    let stream: MediaStream | null = null
    let timer: number | undefined
    let watchdog: number | undefined
    let cancelled = false
    const video = videoRef.current!

    async function start() {
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } },
          audio: false,
        })
      } catch (e) {
        const name = e instanceof DOMException ? e.name : ''
        onFail(
          name === 'NotAllowedError'
            ? 'Camera permission was blocked. Take a photo of the barcode instead, or allow the camera in Settings.'
            : name === 'NotFoundError'
              ? 'No camera was found. Take a photo of the barcode instead.'
              : "The live camera didn't start. Take a photo of the barcode instead.",
        )
        return
      }
      if (cancelled) return
      video.srcObject = stream
      // Don't wait on play(): with a frozen camera it never settles, and the watchdog must still run.
      video.play().catch(() => undefined)
      setStatus('Hold the barcode inside the box.')

      // Installed iPhone web apps have had live-camera freezes (WebKit bug 273046). If no frames arrive, fall back.
      watchdog = window.setTimeout(() => {
        if (!done.current && (video.readyState < 2 || video.currentTime === 0)) {
          onFail('The live camera seems stuck. Take a photo of the barcode instead.')
        }
      }, 4000)

      let busy = false
      timer = window.setInterval(async () => {
        if (busy || done.current || video.readyState < 2) return
        busy = true
        try {
          const code = await detectBarcode(video)
          if (code && acceptable(code) && !done.current) {
            done.current = true
            onCode(code)
          }
        } catch {
          /* a frame that can't be read; try the next one */
        } finally {
          busy = false
        }
      }, 200)
    }

    void start()
    return () => {
      cancelled = true
      window.clearInterval(timer)
      window.clearTimeout(watchdog)
      stream?.getTracks().forEach((t) => t.stop())
    }
  }, [])

  return (
    <>
      <div className="viewfinder">
        <video ref={videoRef} playsInline muted autoPlay />
        <div className="guide" aria-hidden="true" />
      </div>
      <p className="muted small" role="status">
        {status}
      </p>
    </>
  )
}

function PhotoReader({ onCode }: { onCode: (c: string) => void }) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [state, setState] = useState<'idle' | 'reading' | 'failed'>('idle')

  async function handle(file: File | undefined) {
    if (!file) return
    setState('reading')
    try {
      const code = await detectFromPhoto(file)
      if (code && acceptable(code)) onCode(code)
      else setState('failed')
    } catch {
      setState('failed')
    }
    if (inputRef.current) inputRef.current.value = ''
  }

  return (
    <div className="card stack">
      <p style={{ margin: 0 }}>Take a close, sharp photo with the whole barcode in the frame.</p>
      <label className="btn primary block">
        {state === 'reading' ? 'Reading…' : 'Take a photo of the barcode'}
        <input
          ref={inputRef}
          className="visually-hidden"
          type="file"
          accept="image/*"
          capture="environment"
          onChange={(e) => void handle(e.target.files?.[0])}
        />
      </label>
      {state === 'failed' && (
        <div className="notice warn" role="alert">
          Couldn't read that one. Try closer, in good light, with the barcode flat. Or type the number.
        </div>
      )}
    </div>
  )
}

function ManualEntry({ onCode }: { onCode: (c: string) => void }) {
  const [value, setValue] = useState('')
  const [error, setError] = useState<string | null>(null)
  const digits = value.replace(/\s/g, '')

  return (
    <form
      className="card stack"
      onSubmit={(e) => {
        e.preventDefault()
        if (isValidGtin(digits)) onCode(digits)
        else setError("That number doesn't check out. Type every digit under the barcode, including the small ones at each end.")
      }}
    >
      <div className="field">
        <label htmlFor="manual-code">The number under the barcode</label>
        <div className="input-unit">
          <input
            id="manual-code"
            inputMode="numeric"
            autoComplete="off"
            placeholder="e.g. 9300000000000"
            value={value}
            onChange={(e) => { setValue(e.target.value); setError(null) }}
          />
        </div>
        {error && <span className="error">{error}</span>}
      </div>
      <button className="btn primary block" type="submit" disabled={digits.length < 8}>
        Use this number
      </button>
    </form>
  )
}
