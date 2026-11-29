import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, getSetting, setSetting } from '../../db/db'
import { isInstalled, isIOS, requestPersistentStorage } from '../../lib/install'
import { lookupBarcode, type LookupResult } from '../../lib/off'
import { fmt } from '../../lib/targets'
import { BarcodeScanner, type ScanMethod } from '../scan/BarcodeScanner'

interface StorageProof {
  savedAt: string
  launchAtSave: number
  confirmed?: boolean
}
interface ScanProof {
  code: string
  method: ScanMethod
  at: string
  result: LookupResult
}

const when = (iso: string) =>
  new Date(iso).toLocaleString('en-AU', { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })

function Pill({ ok, label }: { ok: boolean; label?: string }) {
  return <span className={`pill ${ok ? 'ok' : 'wait'}`}>{label ?? (ok ? 'Passed' : 'Not yet')}</span>
}

export function PhoneCheck() {
  const installed = isInstalled()
  const ios = isIOS()
  const launchCount = useLiveQuery(() => getSetting<number>('launchCount'), [], 0) ?? 0
  const storage = useLiveQuery(() => getSetting<StorageProof>('proof.storage'), [])
  const scan = useLiveQuery(() => getSetting<ScanProof>('proof.scan'), [])
  const persisted = useLiveQuery(() => getSetting<boolean | null>('proof.persisted'), [])
  const [scanning, setScanning] = useState(false)
  const [looking, setLooking] = useState(false)

  const reopens = storage ? Math.max(0, launchCount - storage.launchAtSave) : 0
  const storageOk = Boolean(storage?.confirmed)
  const scanOk = Boolean(scan && scan.method !== 'manual')
  const passed = [installed, storageOk, scanOk].filter(Boolean).length

  async function saveTestItem() {
    await setSetting('proof.persisted', await requestPersistentStorage())
    await setSetting('proof.storage', { savedAt: new Date().toISOString(), launchAtSave: launchCount } satisfies StorageProof)
  }

  async function handleScan(code: string, method: ScanMethod) {
    setScanning(false)
    setLooking(true)
    const result = await lookupBarcode(code)
    await setSetting('proof.scan', { code, method, at: new Date().toISOString(), result } satisfies ScanProof)
    setLooking(false)
  }

  return (
    <div className="stack">
      <div>
        <h1>Phone check</h1>
        <p className="lead" style={{ marginBottom: 8 }}>
          Milestone 0. Three tests prove the risky parts work on your phone before anything depends on them.
        </p>
        <div className="progress-dots" aria-label={`${passed} of 3 passed`}>
          {[0, 1, 2].map((i) => (
            <i key={i} className={i < passed ? 'on' : ''} />
          ))}
        </div>
      </div>

      <section className="card">
        <div className="check-head">
          <h3>1. Installed on your home screen</h3>
          <Pill ok={installed} />
        </div>
        {installed ? (
          <p className="muted small" style={{ margin: 0 }}>You opened it from the home-screen icon.</p>
        ) : ios ? (
          <p className="small" style={{ margin: 0 }}>
            Open this page in <b>Safari</b>, tap <b>Share</b>, then <b>Add to Home Screen</b>. Then open it from the new
            icon and come back here.
          </p>
        ) : (
          <p className="small" style={{ margin: 0 }}>
            In Chrome, open the menu and tap <b>Install app</b> (or <b>Add to Home screen</b>). Then open it from the new
            icon.
          </p>
        )}
      </section>

      <section className="card">
        <div className="check-head">
          <h3>2. Data survives a restart</h3>
          <Pill ok={storageOk} />
        </div>
        {!storage ? (
          <>
            <p className="small">Save a test item, then close the app and restart your phone.</p>
            <button className="btn primary block" onClick={() => void saveTestItem()}>
              Save a test item
            </button>
          </>
        ) : (
          <div className="stack" style={{ gap: 10 }}>
            <div className="notice ok small">
              Test item found. Saved <b>{when(storage.savedAt)}</b>
              {reopens > 0 ? `, still here after ${reopens} reopen${reopens === 1 ? '' : 's'}.` : '.'}
            </div>
            {!storageOk && (
              <>
                <p className="small" style={{ margin: 0 }}>
                  Close the app fully (swipe it away), restart your phone, then open it from the icon. If the same time
                  shows above, tap below.
                </p>
                <button
                  className="btn primary block"
                  disabled={reopens < 1}
                  onClick={() => void setSetting('proof.storage', { ...storage, confirmed: true })}
                >
                  {reopens < 1 ? 'Reopen the app first' : "I restarted and it's still here"}
                </button>
              </>
            )}
            <p className="muted small" style={{ margin: 0 }}>
              Protected storage: {persisted === true ? 'granted' : persisted === false ? 'not granted (the Google backup in milestone 3 covers this)' : 'not reported by this browser'}.
            </p>
          </div>
        )}
      </section>

      <section className="card">
        <div className="check-head">
          <h3>3. Scan a barcode</h3>
          <Pill ok={scanOk} />
        </div>
        <p className="small">Scan a Chobani tub (or anything with a barcode) with the live camera or a photo.</p>
        {looking && <p className="muted small">Looking it up…</p>}
        {scan && !looking && <ScanResult scan={scan} />}
        <button className="btn primary block" style={{ marginTop: 12 }} onClick={() => setScanning(true)}>
          {scan ? 'Scan another' : 'Scan a barcode'}
        </button>
      </section>

      {passed === 3 && (
        <div className="notice ok">
          <b>Milestone 0 passed.</b> The risky parts work on this phone.
        </div>
      )}

      {scanning && <BarcodeScanner title="Scan a barcode" onResult={(c, m) => void handleScan(c, m)} onClose={() => setScanning(false)} />}
    </div>
  )
}

function ScanResult({ scan }: { scan: ScanProof }) {
  const how = { live: 'live camera', photo: 'photo', manual: 'typed number' }[scan.method]
  const r = scan.result
  return (
    <div className="card soft product">
      <span className="muted small">
        Read <b className="num">{scan.code}</b> by {how}
        {scan.method === 'manual' && ' (typing proves the lookup, not the scanner)'}
      </span>
      {r.status === 'found' && (
        <>
          <b>
            {r.product.brand ? `${r.product.brand} ` : ''}
            {r.product.name}
            {r.product.quantity ? `, ${r.product.quantity}` : ''}
          </b>
          {r.product.per100g ? (
            <div className="kv" aria-label="Per 100 g">
              <div><b>{fmt(r.product.per100g.kcal)}</b><span>kcal</span></div>
              <div><b>{fmt(r.product.per100g.protein, 1)}</b><span>protein g</span></div>
              <div><b>{fmt(r.product.per100g.carbs, 1)}</b><span>carbs g</span></div>
              <div><b>{fmt(r.product.per100g.fat, 1)}</b><span>fat g</span></div>
            </div>
          ) : (
            <span className="muted small">No full nutrition panel in Open Food Facts for this one.</span>
          )}
          <span className="muted small">Per 100 g, from Open Food Facts.</span>
        </>
      )}
      {r.status === 'not-found' && (
        <span className="small">
          Not in Open Food Facts yet. From milestone 2 you'll type the label's numbers once and it's saved for next time.
        </span>
      )}
      {r.status === 'offline' && <span className="small">You were offline, so the product wasn't looked up. The scan still counts.</span>}
      {r.status === 'error' && <span className="small">Lookup failed: {r.message}. The scan still counts.</span>}
    </div>
  )
}

export async function recordLaunch(): Promise<void> {
  await db.transaction('rw', db.settings, async () => {
    const n = (await getSetting<number>('launchCount')) ?? 0
    await setSetting('launchCount', n + 1)
  })
}
