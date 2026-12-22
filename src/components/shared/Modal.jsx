import { useEffect, useRef } from 'react'
import Icon from './Icon.jsx'

/**
 * Native <dialog> wrapper. The parent controls closing through onClose; the
 * optional onAttemptClose lets forms intercept Esc, X, and Cancel to guard
 * unsaved edits before the dialog unmounts.
 */
export default function Modal({
  labelledBy,
  onClose,
  onAttemptClose,
  children,
  className = '',
  hideClose = false,
}) {
  const dialogRef = useRef(null)
  const closeRef = useRef(onClose)
  const attemptRef = useRef(onAttemptClose)

  useEffect(() => {
    closeRef.current = onClose
    attemptRef.current = onAttemptClose
  })

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return undefined
    let unmounting = false

    const handleCancel = (event) => {
      event.preventDefault()
      const attempt = attemptRef.current
      if (attempt) attempt()
      else closeRef.current?.()
    }
    const handleNativeClose = () => {
      if (!unmounting && !dialog.open) closeRef.current?.()
    }

    dialog.addEventListener('cancel', handleCancel)
    dialog.addEventListener('close', handleNativeClose)

    if (typeof dialog.showModal === 'function') {
      if (!dialog.open) dialog.showModal()
    } else {
      dialog.setAttribute('open', '')
    }

    const target =
      dialog.querySelector('[data-autofocus]') ||
      dialog.querySelector(
        'input:not([type="hidden"]):not([disabled]), select:not([disabled]), textarea:not([disabled]), button:not([disabled])',
      )
    target?.focus({ preventScroll: true })

    return () => {
      unmounting = true
      dialog.removeEventListener('cancel', handleCancel)
      dialog.removeEventListener('close', handleNativeClose)
      if (dialog.open) dialog.close()
    }
  }, [])

  const handleCloseButton = () => {
    const attempt = attemptRef.current
    if (attempt) attempt()
    else closeRef.current?.()
  }

  return (
    <dialog ref={dialogRef} className={`modal ${className}`} aria-labelledby={labelledBy}>
      {!hideClose && (
        <button
          type="button"
          className="modal-x"
          aria-label="Close dialog"
          onClick={handleCloseButton}
        >
          <Icon name="close" size={20} />
        </button>
      )}
      {children}
    </dialog>
  )
}
