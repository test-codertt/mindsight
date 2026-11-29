import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { registerSW } from 'virtual:pwa-register'
import { App } from './App'
import { recordLaunch } from './features/check/PhoneCheck'
import { warmUpBarcodeReader } from './lib/barcode'
import './styles/app.css'

registerSW({ immediate: true })
void recordLaunch()
warmUpBarcodeReader()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
