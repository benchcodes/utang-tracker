import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/manrope'
import '@fontsource-variable/fraunces'
import './styles.css'
import App from './App.jsx'
import { registerServiceWorker } from './lib/pwa.js'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

// Register the generated offline service worker in production builds.
// Resolve it relative to the manifest so subpath deployments keep working.
registerServiceWorker()
