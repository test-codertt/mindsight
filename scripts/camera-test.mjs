// Live-camera scanner tests in Chromium with a fake camera. Run after `npm run build`:
//   python3 scripts/make-test-barcode.py 4006381333931 screens/test-barcode.png
//   python3 scripts/make-test-video.py screens/test-barcode.png screens/test-camera.y4m
//   node scripts/camera-test.mjs
import { spawn } from 'node:child_process'
import { createRequire } from 'node:module'
import { resolve } from 'node:path'

const require = createRequire(import.meta.url)
let pw
try { pw = require('playwright') } catch { pw = require('/opt/node-tools/node_modules/playwright') }
const { chromium, devices } = pw

const PORT = 4181
const URL = `http://localhost:${PORT}/`
const VIDEO = resolve('screens/test-camera.y4m')
const CODE = '4006381333931'

const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe', detached: true })
process.on('exit', () => { try { process.kill(-server.pid) } catch { /* gone */ } })
await new Promise((ok, fail) => {
  server.stdout.on('data', (d) => String(d).includes(String(PORT)) && ok())
  setTimeout(() => fail(new Error('preview did not start')), 20000)
})

// Keeps a handle on every camera stream so a test can check the camera was switched off.
const TRACK_STREAMS = () => {
  const orig = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices)
  window.__streams = []
  navigator.mediaDevices.getUserMedia = async (c) => { const s = await orig(c); window.__streams.push(s); return s }
}

const results = []
async function run(name, launchArgs, ctxOpts, body) {
  const browser = await chromium.launch({ args: launchArgs })
  const ctx = await browser.newContext({ ...devices['iPhone 13'], ...ctxOpts })
  const page = await ctx.newPage()
  await page.route('https://world.openfoodfacts.org/**', (r) => r.fulfill({ json: { status: 0 }, status: 404 }))
  try {
    await page.goto(URL)
    await page.getByRole('button', { name: 'Phone check' }).click()
    await page.getByRole('button', { name: 'Scan a barcode' }).click()
    const detail = await body(page)
    results.push({ name, ok: true, detail })
  } catch (e) {
    await page.screenshot({ path: `screens/camera-fail-${name.replace(/\W+/g, '-')}.png` })
    results.push({ name, ok: false, detail: String(e.message).split('\n')[0] })
  }
  await browser.close()
}

const FAKE_CAM = ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', `--use-file-for-fake-video-capture=${VIDEO}`]

await run('live camera reads a barcode that comes into view', FAKE_CAM, { permissions: ['camera'] }, async (page) => {
  const t0 = Date.now()
  await page.getByText(`Read ${CODE} by live camera`).waitFor({ timeout: 15000 })
  // The video shows blank paper for the first second, so this includes that wait.
  return `read in ${((Date.now() - t0) / 1000).toFixed(1)} s from opening the scanner`
})

await run('camera switches off after a scan and after Close', FAKE_CAM, { permissions: ['camera'] }, async (page) => {
  await page.addInitScript(TRACK_STREAMS)
  await page.reload()
  await page.getByRole('button', { name: 'Phone check' }).click()
  await page.getByRole('button', { name: /Scan (a barcode|another)/ }).click()
  await page.getByText(`Read ${CODE} by live camera`).waitFor({ timeout: 15000 })
  await page.getByRole('button', { name: 'Scan another' }).click()
  await page.waitForTimeout(800)
  await page.getByRole('button', { name: 'Close' }).click()
  await page.waitForTimeout(300)
  const states = await page.evaluate(() => window.__streams.flatMap((s) => s.getTracks().map((t) => t.readyState)))
  if (states.length < 2 || states.some((s) => s !== 'ended')) throw new Error(`tracks still live: ${states.join(',')}`)
  return `${states.length} camera tracks opened, all ended`
})

await run('blocked camera permission falls back to photo', [], { permissions: [] }, async (page) => {
  // Headless Chromium can't show a permission prompt, so reproduce what Safari raises after "Don't Allow".
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = async () => { throw new DOMException('Permission denied', 'NotAllowedError') }
  })
  await page.reload()
  await page.getByRole('button', { name: 'Phone check' }).click()
  await page.getByRole('button', { name: /Scan (a barcode|another)/ }).click()
  await page.getByText('Camera permission was blocked').waitFor({ timeout: 8000 })
  await page.getByText('Take a photo of the barcode', { exact: true }).waitFor()
  return 'shows the photo option with a clear message'
})

await run('frozen camera falls back to photo after 4 s', [], { permissions: ['camera'] }, async (page) => {
  // A stream that never delivers a frame, like the iPhone home-screen freeze bug.
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = async () => {
      const c = document.createElement('canvas'); c.width = 640; c.height = 480
      return c.captureStream(0)
    }
  })
  await page.reload()
  await page.getByRole('button', { name: 'Phone check' }).click()
  await page.getByRole('button', { name: /Scan (a barcode|another)/ }).click()
  const t0 = Date.now()
  await page.getByText('The live camera seems stuck').waitFor({ timeout: 8000 })
  return `switched to photo after ${((Date.now() - t0) / 1000).toFixed(1)} s`
})

await run('phone with no camera falls back to photo', [], { permissions: ['camera'] }, async (page) => {
  await page.getByText('No camera was found').waitFor({ timeout: 8000 })
  await page.getByText('Take a photo of the barcode', { exact: true }).waitFor()
  return 'shows the photo option'
})

for (const r of results) console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.name} — ${r.detail}`)
process.exit(results.every((r) => r.ok) ? 0 : 1)
