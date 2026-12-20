import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/manrope'
import '@fontsource-variable/fraunces'
import './styles.css'
import App from './App.jsx'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

// Register the generated offline service worker in production builds.
// Resolve it relative to the manifest so subpath deployments keep working.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    const manifestUrl = document.querySelector('link[rel="manifest"]')?.href
    const swUrl = manifestUrl ? new URL('sw.js', manifestUrl).href : './sw.js'
    navigator.serviceWorker.register(swUrl).catch((error) => {
      console.warn('Service worker registration failed:', error)
    })
  })
}
