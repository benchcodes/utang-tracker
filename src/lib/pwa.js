export const UPDATE_READY_EVENT = 'utang:update-ready'

let registration = null
let reloadRequested = false
let reloadTimer = 0

function announceUpdate() {
  window.dispatchEvent(new Event(UPDATE_READY_EVENT))
}

function watchInstalling(worker) {
  if (!worker) return
  worker.addEventListener('statechange', () => {
    // A worker that finished installing while an older one still controls this
    // page is an update, not the first install.
    if (worker.state === 'installed' && navigator.serviceWorker.controller) {
      announceUpdate()
    }
  })
}

/**
 * Registers the production service worker and announces when a new version is
 * installed and waiting. The app shows a Refresh button; applying the update
 * asks the waiting worker to activate, then reloads once it takes control.
 */
export function registerServiceWorker() {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return

  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!reloadRequested) return
    window.clearTimeout(reloadTimer)
    window.location.reload()
  })

  window.addEventListener(
    'load',
    async () => {
      try {
        const manifestUrl = document.querySelector('link[rel="manifest"]')?.href
        const swUrl = manifestUrl ? new URL('sw.js', manifestUrl).href : './sw.js'
        registration = await navigator.serviceWorker.register(swUrl)

        // A previous visit may have left a new version waiting.
        if (registration.waiting && navigator.serviceWorker.controller) {
          announceUpdate()
        }
        watchInstalling(registration.installing)
        registration.addEventListener('updatefound', () => {
          watchInstalling(registration.installing)
        })

        // Re-check when the installed app comes back to the foreground.
        document.addEventListener('visibilitychange', () => {
          if (!document.hidden) registration?.update().catch(() => {})
        })
      } catch (error) {
        console.warn('Service worker registration failed:', error)
      }
    },
    { once: true },
  )
}

export function applyServiceWorkerUpdate() {
  if (!registration) {
    window.location.reload()
    return
  }
  if (registration.waiting) {
    reloadRequested = true
    registration.waiting.postMessage({ type: 'SKIP_WAITING' })
    // Fallback in case controllerchange never fires.
    reloadTimer = window.setTimeout(() => window.location.reload(), 2000)
    return
  }
  window.location.reload()
}
