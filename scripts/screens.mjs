// Milestone check: drives the built app in Chromium at phone and desktop sizes, light/dark/offline,
// saves screenshots to ./screens and fails on cut-off text or a wrong worked example.
// Run: npm run build && npm run screens
import { spawn } from 'node:child_process'
import { createRequire } from 'node:module'
import { mkdirSync } from 'node:fs'

const require = createRequire(import.meta.url)
let pw
try { pw = require('playwright') } catch { pw = require('/opt/node-tools/node_modules/playwright') }
const { chromium, devices } = pw

const PORT = 4179
const URL = `http://localhost:${PORT}/`
const OUT = 'screens'
mkdirSync(OUT, { recursive: true })

// Stand-in for Open Food Facts so the run doesn't depend on the network. The real call is checked on the phone.
const MOCK_OFF = {
  status: 1,
  product: {
    product_name: 'FiT High Protein Greek Yogurt Vanilla',
    brands: 'Chobani',
    quantity: '170 g',
    nutriments: { 'energy-kcal_100g': 56.5, proteins_100g: 9.1, carbohydrates_100g: 4.4, fat_100g: 0.2 },
  },
}

const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe', detached: true })
const stopServer = () => { try { process.kill(-server.pid) } catch { /* already gone */ } }
process.on('exit', stopServer)
await new Promise((resolve, reject) => {
  server.stdout.on('data', (d) => String(d).includes(String(PORT)) && resolve())
  server.on('exit', (c) => reject(new Error(`preview exited ${c}`)))
  setTimeout(() => reject(new Error('preview did not start')), 20000)
})

const problems = []
const expect = (ok, msg) => { if (!ok) problems.push(msg) }

async function overflowCheck(page, label) {
  const bad = await page.evaluate(() => {
    const out = []
    const vw = document.documentElement.clientWidth
    if (document.documentElement.scrollWidth > vw + 1) out.push(`page is ${document.documentElement.scrollWidth}px wide on a ${vw}px screen`)
    for (const el of document.querySelectorAll('main *, .sheet *')) {
      if (el.getBoundingClientRect().right > vw + 1) { out.push(`${el.tagName.toLowerCase()}.${el.className} runs past the right edge`); break }
    }
    for (const el of document.querySelectorAll('body *')) {
      if (el.closest('svg') || ['INPUT', 'VIDEO'].includes(el.tagName)) continue
      const s = getComputedStyle(el)
      if (s.overflowX === 'visible' && el.scrollWidth > el.clientWidth + 1 && el.clientWidth > 0 && s.display !== 'inline') {
        out.push(`${el.tagName.toLowerCase()}.${el.className}: "${el.textContent.trim().slice(0, 40)}"`)
      }
    }
    return out.slice(0, 5)
  })
  for (const b of bad) problems.push(`${label}: overflow ${b}`)
}

const browser = await chromium.launch({
  args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'],
})

for (const scheme of ['light', 'dark']) {
  const ctx = await browser.newContext({ ...devices['iPhone 13'], colorScheme: scheme, permissions: ['camera'] })
  const page = await ctx.newPage()
  await page.route('https://world.openfoodfacts.org/**', (r) => r.fulfill({ json: MOCK_OFF }))
  const shot = async (name, full = false) => {
    await overflowCheck(page, `${scheme}/${name}`)
    await page.screenshot({ path: `${OUT}/phone-${scheme}-${name}.png`, fullPage: full })
  }

  await page.goto(URL)
  await page.getByRole('heading', { name: 'Set your targets' }).waitFor()
  await shot('1-setup-empty')

  await page.getByLabel('Age').fill('30')
  await page.getByLabel('Height').fill('178')
  await page.getByLabel('Weight').fill('78')
  await page.getByText('How this was worked out').click()
  const card = page.getByRole('region', { name: 'Your targets' })
  const text = await card.innerText()
  for (const want of ['2,980', '156 g', '403 g', '83 g', '1,747.5', '2,708.6']) expect(text.includes(want), `${scheme}: targets card missing ${want}`)
  await shot('2-setup-filled', true)

  await page.getByRole('button', { name: 'Save my targets' }).click()
  await page.getByRole('heading', { name: 'Today', exact: true }).waitFor()
  await shot('3-today')

  await page.getByRole('button', { name: 'Phone check' }).click()
  await page.getByRole('button', { name: 'Save a test item' }).click()
  await page.getByText('Test item found').waitFor()
  await page.reload() // stands in for closing and reopening the app
  await page.getByRole('button', { name: 'Phone check' }).click()
  await page.getByText('still here after 1 reopen').waitFor()
  await page.getByRole('button', { name: "I restarted and it's still here" }).click()

  await page.getByRole('button', { name: 'Scan a barcode' }).click()
  await page.waitForTimeout(1500)
  await shot('4-scanner-live')
  await page.getByRole('button', { name: 'Use a photo' }).click()
  await page.locator('input[type=file]').setInputFiles(`${OUT}/test-barcode.png`)
  await page.getByText('4006381333931').waitFor({ timeout: 15000 })
  await page.getByText('Chobani').first().waitFor()
  expect((await page.getByText('Passed').count()) >= 2, `${scheme}: expected storage and scan checks to pass`)
  await shot('5-check-done', true)

  // Offline: the service worker must serve the whole app.
  await page.evaluate(() => navigator.serviceWorker.ready)
  await page.waitForTimeout(1000)
  await ctx.setOffline(true)
  await page.reload()
  await page.getByRole('heading', { name: 'Today', exact: true }).waitFor({ timeout: 10000 })
  await shot('6-offline-today')
  await ctx.close()
}

const desk = await browser.newContext({ viewport: { width: 1280, height: 860 }, deviceScaleFactor: 1 })
const dp = await desk.newPage()
await dp.goto(URL)
await dp.getByLabel('Age').fill('30')
await dp.getByLabel('Height').fill('178')
await dp.getByLabel('Weight').fill('78')
await overflowCheck(dp, 'desktop/setup')
await dp.screenshot({ path: `${OUT}/desktop-setup.png`, fullPage: true })
await desk.close()

await browser.close()
stopServer()

if (problems.length) {
  console.error('PROBLEMS:\n' + problems.map((p) => ' - ' + p).join('\n'))
  process.exit(1)
}
console.log('All screen checks passed. Screenshots in ./screens')
