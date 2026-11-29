# Pantry-to-Plate (working title)

## What it is
A free, personal nutrition PWA for one user in Australia. Flow: fitness goal -> daily targets -> pantry -> what to make -> what to buy -> buy -> cook and portion -> track. Goal: lean bulk. Beginner: explain every nutrition term in plain English on first use.

## Decisions (do not reopen)
- PWA hosted on Vercel (Hobby plan, deploys every push to main; GitHub Actions runs the tests), $0 running cost. Vercel serverless functions are allowed for things a browser can't do safely (long-lived Google sign-in, holding API keys). No paid APIs, no API keys, no AI calls, except the opt-in meal photo guess below.
- Stack: Vite + React + TypeScript, Dexie (IndexedDB), vite-plugin-pwa, barcode-detector (ZXing WASM polyfill), Vitest, Playwright.
- The phone is the database (IndexedDB), so the app works offline. The owner wants continuity across devices and easy syncing: plan sync as a core feature (target: Google sign-in that lasts, via a Vercel function holding the refresh token; in milestone 3 with backup), not an afterthought.
- Backup: auto-copy to the user's own Google Sheet via a Google Apps Script web app (script in /backup, deployed by the user). POST as text/plain (no CORS preflight), 30 s after any change, queued while offline. Plus a one-tap JSON backup file, offered on first open from Sunday. Restore from either. Backup URL + passphrase live on the device only, never in the repo. Not Notion (its API blocks browser calls).
- No timed alerts or notifications (a serverless PWA can't fire them).
- Meal photo guess (owner's choice, Nov 2026): live camera or photo -> Claude Opus 5.5 (claude-opus-5-5) via @anthropic-ai/sdk in the browser (dangerouslyAllowBrowser) on the owner's own API key, stored on device as setting `secret.anthropicKey`. Structured output lists each food with grams, a range and per-100 g values; the app computes macros from grams; the person adjusts grams before logging; LogEntry.estimate = true. Server-side refusal fallbacks on. Settings starting `secret.` are never backed up or committed. The SDK loads only on first use.
- Food data: AFCD Release 3 (FSANZ, CC BY-SA 3.0 AU, credit on About screen) bundled as JSON; Open Food Facts API for barcodes and online search (ODbL, credit; identify the app; search on submit only, 10 req/min).
- No Garmin. Day-type picker: rest/gym +0, medium +400 kcal, long +800 kcal.
- Macros are always calculated from grams, never typed.
- Groceries: generate list split by store (supermarket / asian). "Send to Claude" copies the list as plain text with a prompt to fill a Woolworths/Coles trolley. Never automate checkout.
- New recipes: import pasted JSON (schema below); recalculate macros; flag >10% mismatch.
- Public repo: no personal data (name, stats, logs) in code, tests or seed files.

## Screens (5 tabs + one-time setup)
Setup | Today | Pantry | Plan (incl. cook mode) | Shop | Progress. One primary button per screen. Minimal, editorial look, light and dark.
Shared "Find food" sheet: search (saved -> AFCD -> OFF), scan (live camera; fallback photo of barcode; fallback manual number), not-found -> enter label per 100 g, then grams/units -> Log or Add to pantry.
Today has an "Eaten today" card, a "Snap a meal" button (meal photo guess) and a "Low today?" button that shows no-cook top-ups (no timer).

## Data model
Profile, Food, PantryItem, Recipe, CookedBatch, MealPlan, LogEntry, WeighIn, DayType, ShoppingItem, Settings (fields as in the plan doc).
Recipe JSON: {name, cuisine, minutes, batchServings, fridgeDays, equipment[], ingredients[{food, grams}], steps[{text, minutes, parallel, crucial}]}.

## Rules (each needs unit tests)
1 recipe macros = sum(grams/100 x per100g)/servings
2 cook: subtract ingredients, create batch, useBy = today + fridgeDays (default 3)
3 ate it: log macros, decrement batch or pantry
4 make-now score = 0.5 stock coverage + 0.3 target fit + 0.2 uses food expiring <=2 days; show top 3
5 portion fit: if >15% off meal target, adjust carbs then protein in 50 g steps
6 week plan defaults to last week repeated, 2 batch cooks
7 shopping = planned grams - stock, rounded up to pack size, + items under low threshold, grouped by store
8 ticking bought adds pack to pantry
9 trend = prev + 0.1 x (weight - prev)
10 Sunday target: needs >=10 logged days of 14; TDEE = avg kcal - (trend change kg x 7700 / days); target = TDEE x 1.10, max change 150 kcal
11 use-by: red on day, amber day before; expired -> "use or bin"
12 backup: Sheet copy + Sunday file; restore must round-trip exactly; never includes `secret.*` settings
13 meal photo: item macros = grams/100 x per100g; meal total = sum; logged with estimate = true; photo guesses are left out of the shadow-trial calorie-accuracy check
Starting targets: Mifflin-St Jeor BMR x 1.55 x 1.10; protein 2.0 g/kg; fat 25% kcal; carbs remainder.
Test example: male, 78 kg, 178 cm, 30 y -> BMR 1,747.5; TDEE 2,708.6; target 2,980 kcal; protein 156 g; fat 83 g; carbs 403 g.

## Build order (stop after each for the owner's phone test)
0 phone proof (install, storage survives restart, barcode scan) -> 1 setup/targets -> 2 find food -> 3 pantry + backup + sync across devices (Google sign-in once per device; per-record newest-change-wins merge) -> 4 recipes + cook mode -> 5 plan + make-now -> 6 shopping -> 7 Today + Progress -> 8 weekly adjust.
Drop first if short on time: OFF online search, make-now scoring, Claude handoff.

## Quality bar
Works offline (meal photo guess needs a connection). Phone-first (iPhone Safari home-screen install). Text never cut off. All tests pass: `npm test`, `npm run screens`, `npm run test:camera`, `npm run test:meal` (the last three after `npm run build`). Screenshots at phone and desktop sizes, light/dark/offline, before each milestone is called done.

## Seed content
6 starter recipes, 4 cheat sheets, takeaway list (from the plan doc). The owner's own recipes to be added.
