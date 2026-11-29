// Meal-photo flow in Chromium, with a fake camera and a stand-in for Claude's API (no key or network needed).
// Run after `npm run build` and `python3 scripts/make-test-meal.py screens/test-meal.png screens/test-meal.y4m`.
import { spawn } from 'node:child_process'
import { createRequire } from 'node:module'
import { resolve } from 'node:path'

const require = createRequire(import.meta.url)
let pw
try { pw = require('playwright') } catch { pw = require('/opt/node-tools/node_modules/playwright') }
const { chromium, devices } = pw

const PORT = 4182
const URL = `http://localhost:${PORT}/`
const KEY = 'sk-ant-test-0000000000'
const GUESS = {
  isFood: true,
  mealName: 'Chicken, rice and broccoli',
  items: [
    { name: 'White rice, cooked', grams: 220, gramsLow: 180, gramsHigh: 270, per100g: { kcal: 130, protein: 2.4, carbs: 28.6, fat: 0.3 }, hidden: false },
    { name: 'Chicken thigh, pan-fried', grams: 160, gramsLow: 130, gramsHigh: 190, per100g: { kcal: 195, protein: 24, carbs: 0, fat: 10.9 }, hidden: false },
    { name: 'Broccoli, steamed', grams: 90, gramsLow: 70, gramsHigh: 120, per100g: { kcal: 35, protein: 2.4, carbs: 4, fat: 0.4 }, hidden: false },
    { name: 'Cooking oil', grams: 8, gramsLow: 4, gramsHigh: 14, per100g: { kcal: 884, protein: 0, carbs: 0, fat: 100 }, hidden: true },
  ],
  scaleCue: 'Dinner plate about 27 cm and a fork',
  note: 'The chicken looks pan-fried, so some oil is likely.',
}
const message = (guess, extra = {}) => ({
  id: 'msg_test', type: 'message', role: 'assistant', model: 'claude-opus-5-5',
  content: [{ type: 'thinking', thinking: '', signature: 'sig' }, { type: 'text', text: JSON.stringify(guess) }],
  stop_reason: 'end_turn', stop_sequence: null, usage: { input_tokens: 2100, output_tokens: 1150 }, ...extra,
})
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': 'POST, OPTIONS' }

const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe', detached: true })
process.on('exit', () => { try { process.kill(-server.pid) } catch { /* gone */ } })
await new Promise((ok, fail) => {
  server.stdout.on('data', (d) => String(d).includes(String(PORT)) && ok())
  setTimeout(() => fail(new Error('preview did not start')), 20000)
})

const results = []
async function run(name, { reply, camera = true, scheme = 'light', delay = 0 }, body) {
  const browser = await chromium.launch({
    args: camera ? ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', `--use-file-for-fake-video-capture=${resolve('screens/test-meal.y4m')}`] : [],
  })
  const ctx = await browser.newContext({ ...devices['iPhone 13'], colorScheme: scheme, permissions: camera ? ['camera'] : [] })
  const page = await ctx.newPage()
  const calls = []
  await page.route('https://api.anthropic.com/**', async (route) => {
    const req = route.request()
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: CORS })
    calls.push({ headers: req.headers(), body: JSON.parse(req.postData() ?? '{}') })
    if (delay) await new Promise((r) => setTimeout(r, delay))
    const [status, json] = reply()
    return route.fulfill({ status, headers: { ...CORS, 'content-type': 'application/json' }, body: JSON.stringify(json) })
  })
  try {
    // Set up a profile so Today shows.
    await page.goto(URL)
    await page.getByLabel('Age').fill('30')
    await page.getByLabel('Height').fill('178')
    await page.getByLabel('Weight').fill('78')
    await page.getByRole('button', { name: 'Save my targets' }).click()
    await page.getByRole('heading', { name: 'Today', exact: true }).waitFor()
    const detail = await body(page, calls, scheme)
    results.push({ name, ok: true, detail })
  } catch (e) {
    await page.screenshot({ path: `screens/meal-fail-${name.replace(/\W+/g, '-')}.png` })
    results.push({ name, ok: false, detail: String(e.message).split('\n')[0] })
  }
  await browser.close()
}

async function saveKey(page) {
  await page.getByRole('button', { name: 'Snap a meal' }).click()
  await page.getByLabel('Anthropic API key').fill(KEY)
  await page.getByRole('button', { name: 'Save key' }).click()
}

for (const scheme of ['light', 'dark']) {
  await run(`snap, check and log a meal (${scheme})`, { reply: () => [200, message(GUESS)], scheme, delay: 1200 }, async (page, calls) => {
    await page.getByRole('button', { name: 'Snap a meal' }).click()
    await page.getByRole('heading', { name: 'Meal photo setup' }).waitFor()
    await page.screenshot({ path: `screens/meal-${scheme}-1-key.png` })
    await page.getByLabel('Anthropic API key').fill('not-a-key-at-all')
    await page.getByRole('button', { name: 'Save key' }).click()
    await page.getByText('API keys start with "sk-"').waitFor()
    await page.getByLabel('Anthropic API key').fill(KEY)
    await page.getByRole('button', { name: 'Save key' }).click()

    await page.getByRole('button', { name: 'Snap', exact: true }).waitFor({ timeout: 8000 })
    await page.getByLabel(/Anything the photo can't show/).fill('cooked in a little oil')
    await page.waitForTimeout(500)
    await page.screenshot({ path: `screens/meal-${scheme}-2-camera.png` })
    await page.getByRole('button', { name: 'Snap', exact: true }).click()
    await page.getByText('Looking at your meal').waitFor()
    await page.screenshot({ path: `screens/meal-${scheme}-3-thinking.png` })
    await page.getByRole('heading', { name: 'Check the guess' }).waitFor({ timeout: 15000 })

    // What went to Claude.
    const c = calls[0]
    const img = c.body.messages[0].content[0]
    const problems = []
    if (c.headers['authorization'] !== `Bearer ${KEY}`) problems.push('key header')
    if (c.headers['anthropic-dangerous-direct-browser-access'] !== 'true') problems.push('browser header')
    if (c.body.model !== 'claude-opus-5-5') problems.push('model')
    if (img.type !== 'image' || img.source.media_type !== 'image/jpeg' || !img.source.data.startsWith('/9j/')) problems.push('image is not a JPEG')
    if (!c.body.messages[0].content[1].text.includes('cooked in a little oil')) problems.push('hint missing')
    if (problems.length) throw new Error('request: ' + problems.join(', '))
    const kb = Math.round((img.source.data.length * 3) / 4 / 1024)

    // 220 g rice 286 + 160 g chicken 312 + 90 g broccoli 31.5 + 8 g oil 70.7 = 700 kcal
    const total = () => page.getByRole('region', { name: 'Meal total' }).innerText()
    if (!(await total()).includes('700')) throw new Error('expected 700 kcal, got ' + (await total()))
    await page.screenshot({ path: `screens/meal-${scheme}-4-review.png` })
    await page.getByRole('button', { name: 'Log it' }).scrollIntoViewIfNeeded()
    await page.screenshot({ path: `screens/meal-${scheme}-4b-review-bottom.png` })
    await page.getByRole('button', { name: 'More White rice, cooked' }).click() // +10 g rice = +13 kcal
    await page.getByRole('button', { name: 'Remove Cooking oil' }).click() // -70.7 kcal: 299 + 312 + 31.5 = 642.5, shown as 643
    if (!(await total()).includes('643')) throw new Error('expected 643 kcal after edits, got ' + (await total()))
    await page.getByRole('button', { name: 'Log it' }).click()

    const eaten = page.getByRole('region', { name: 'Eaten today' })
    await eaten.getByText('Chicken, rice and broccoli').waitFor()
    const text = await eaten.innerText()
    if (!text.includes('643') || !text.includes('estimate')) throw new Error('Today card: ' + text.replace(/\n/g, ' | '))
    await page.screenshot({ path: `screens/meal-${scheme}-5-today.png` })
    return `photo sent as ${kb} KB JPEG; 700 kcal guessed, 643 kcal after edits, logged as an estimate`
  })
}

await run('rejected key leads back to key settings', { reply: () => [401, { type: 'error', error: { type: 'authentication_error', message: 'invalid' } }] }, async (page) => {
  await saveKey(page)
  await page.getByRole('button', { name: 'Snap', exact: true }).click()
  await page.getByText("Your API key wasn't accepted").waitFor({ timeout: 15000 })
  await page.getByRole('button', { name: 'Check my API key' }).click()
  await page.getByRole('heading', { name: 'Meal photo setup' }).waitFor()
  return 'shows the key screen again'
})

await run('not food gets a clear answer', { reply: () => [200, message({ ...GUESS, isFood: false, items: [], note: 'This looks like a desk, not a meal.' })] }, async (page) => {
  await saveKey(page)
  await page.getByRole('button', { name: 'Snap', exact: true }).click()
  await page.getByText('This looks like a desk, not a meal.').waitFor({ timeout: 15000 })
  return 'passes on the reason'
})

await run('no camera: choose a photo instead', { reply: () => [200, message(GUESS)], camera: false }, async (page) => {
  await saveKey(page)
  await page.getByText('No camera was found').waitFor({ timeout: 8000 })
  await page.locator('input[type=file]').setInputFiles(resolve('screens/test-meal.png'))
  await page.getByRole('heading', { name: 'Check the guess' }).waitFor({ timeout: 15000 })
  return 'photo path reaches the review'
})

for (const r of results) console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.name} — ${r.detail}`)
process.exit(results.every((r) => r.ok) ? 0 : 1)
