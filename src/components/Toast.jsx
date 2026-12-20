import { useEffect, useRef } from 'react'
import Icon from './Icon.jsx'

/**
 * Persistent status toast in the top layer using popover="manual".
 * Stays until dismissed (or replaced by a newer toast).
 */
export default function Toast({ toast, onDismiss }) {
  const ref = useRef(null)

  useEffect(() => {
    const node = ref.current
    if (!node) return undefined
    const supportsPopover = typeof node.showPopover === 'function'
    node.classList.add('is-open')
    if (supportsPopover) {
      try {
        node.showPopover()
      } catch {
        // The .is-open class still shows the toast if the top layer is busy.
      }
    }
    return () => {
      node.classList.remove('is-open')
      if (supportsPopover) {
        try {
          if (node.matches(':popover-open')) node.hidePopover()
        } catch {
          // Already hidden.
        }
      }
    }
  }, [])

  const runAction = () => {
    toast.action?.run?.()
    onDismiss(toast.id)
  }

  return (
    <div ref={ref} popover="manual" className="toast" role="status" aria-live="polite">
      <span className="toast-message">{toast.message}</span>
      {toast.action && (
        <button type="button" className="toast-action" onClick={runAction}>
          {toast.action.label}
        </button>
      )}
      <button
        type="button"
        className="toast-close"
        aria-label="Dismiss notification"
        onClick={() => onDismiss(toast.id)}
      >
        <Icon name="close" size={18} />
      </button>
    </div>
  )
}
