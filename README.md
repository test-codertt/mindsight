# Pantry to Plate

A free phone app (PWA) for a lean bulk: goal → daily targets → pantry → what to make → what to buy → cook → track.
No subscriptions, no AI guessing at calories. Your data stays on your phone.

**Status:** milestone 0 (phone proof) and milestone 1 (setup and targets) are built. See `CLAUDE.md` for the full brief.

## Use it

Open the GitHub Pages link on your phone, then add it to your home screen:
- **iPhone:** Safari → Share → Add to Home Screen.
- **Android:** Chrome → menu → Install app.

Tap **Phone check** (top right) to run the milestone 0 tests.

## Develop

```bash
npm install
npm run dev        # local dev server
npm test           # unit tests
npm run build      # production build into dist/
npm run screens    # after a build: phone/desktop, light/dark/offline screenshots into screens/
```

## Deploy

Pushing to `main` runs the tests and publishes to GitHub Pages. One-time setup:
repo **Settings → Pages → Build and deployment → Source: GitHub Actions**.

## Credits

Barcode reading: [zxing-wasm](https://github.com/Sec-ant/zxing-wasm) via [barcode-detector](https://github.com/Sec-ant/barcode-detector).
Product data: [Open Food Facts](https://world.openfoodfacts.org), available under the Open Database Licence.
