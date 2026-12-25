import { useCallback, useEffect, useId, useRef, useState } from 'react'
import { receiptToText } from '../../lib/receipts.js'
import Icon from './Icon.jsx'
import Modal from './Modal.jsx'

const IDLE_STATUS = 'Naka-save sa device na ito.'

function legacyCopy(text) {
  const previousFocus = document.activeElement
  const field = document.createElement('textarea')
  field.value = text
  field.setAttribute('readonly', '')
  field.style.cssText = 'position:fixed;inset-block-start:0;left:-9999px;opacity:0'
  document.body.append(field)
  field.select()
  let copied
  try {
    copied = document.execCommand('copy')
  } catch {
    copied = false
  }
  field.remove()
  if (previousFocus && typeof previousFocus.focus === 'function') {
    previousFocus.focus({ preventScroll: true })
  }
  return copied
}

async function copyText(text) {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text)
      return true
    }
  } catch {
    // Clipboard permission can be denied; try the legacy path below.
  }
  return legacyCopy(text)
}

export default function ReceiptModal({ receipt, onClose }) {
  const instanceId = useId().replace(/[^a-zA-Z0-9_-]/g, '')
  const titleId = `receipt-title-${instanceId}`
  const paperId = `receipt-paper-${instanceId}`
  const paperRef = useRef(null)
  const copyButtonRef = useRef(null)
  const copyTimerRef = useRef(0)
  const lastAnnouncementRef = useRef('')
  const [copyFeedback, setCopyFeedback] = useState({ state: '', message: IDLE_STATUS })

  const runCopy = useCallback(async () => {
    if (!paperRef.current) return
    const copied = await copyText(receiptToText(receipt))
    let message = copied ? 'Nakopya ang resibo.' : 'Hindi makopya. Subukan ulit.'
    if (lastAnnouncementRef.current === message) message += '\u00A0'
    lastAnnouncementRef.current = message
    setCopyFeedback({ state: copied ? 'copied' : 'failed', message })
    window.clearTimeout(copyTimerRef.current)
    copyTimerRef.current = window.setTimeout(() => {
      setCopyFeedback({ state: '', message: IDLE_STATUS })
    }, 2600)
  }, [receipt])

  useEffect(() => {
    const handleCommand = (event) => {
      if (event.command !== '--copy-receipt' || event.source !== copyButtonRef.current) return
      runCopy()
    }
    document.addEventListener('command', handleCommand, true)
    return () => document.removeEventListener('command', handleCommand, true)
  }, [runCopy])

  useEffect(() => () => window.clearTimeout(copyTimerRef.current), [])

  const setCopyButton = (node) => {
    copyButtonRef.current = node
    if (!node) return
    node.setAttribute('command', '--copy-receipt')
    node.setAttribute('commandfor', paperId)
  }

  const handleCopyClick = () => {
    // Invoker Commands browsers dispatch a separate `command` event.
    if ('CommandEvent' in window) return
    runCopy()
  }

  if (!receipt) return null

  const isReceive = receipt.kind === 'receive'
  const partyLabel = isReceive ? 'Mula kay' : 'Para sa'
  const amountLabel = isReceive ? 'Halagang natanggap' : 'Halagang binayad'
  const totalsLabel = isReceive ? 'Total nang natanggap' : 'Total nang nabayaran'
  const contextLabel = isReceive
    ? 'May utang sa akin'
    : receipt.category
      ? `Utang · ${receipt.category}`
      : 'Utang'
  const headline = receipt.paidInFull
    ? isReceive
      ? `Kumpleto na ang bayad ni ${receipt.party}.`
      : `Bayad na nang buo ang ${receipt.party}.`
    : `Naka-record ang ${receipt.amountLabel}.`
  const copyIcon =
    copyFeedback.state === 'copied'
      ? 'check'
      : copyFeedback.state === 'failed'
        ? 'alert'
        : 'copy'

  return (
    <Modal labelledBy={titleId} onClose={onClose} className="receipt-dialog">
      <header className="modal-head receipt-head">
        <p className="modal-eyebrow">{isReceive ? 'Natanggap na bayad' : 'Naka-record na bayad'}</p>
        <h1 id={titleId} className="modal-title">
          Resibo
        </h1>
        <p className="modal-sub">{headline}</p>
      </header>

      <div className="modal-body receipt-body">
        <div className="receipt-paper-wrap">
          <article
            ref={paperRef}
            id={paperId}
            className="receipt-paper"
            aria-label={`Resibo ${receipt.receiptNo}`}
          >
            <header className="receipt-brand">
              <span className="receipt-brand-mark" aria-hidden="true">
                ₱
              </span>
              <div className="receipt-brand-copy">
                <p className="receipt-brand-name">Utang Tracker</p>
                <p className="receipt-brand-sub">Personal payment record</p>
              </div>
            </header>

            <div className="receipt-rule" />

            <dl className="receipt-meta">
              <div className="receipt-meta-row">
                <dt>Resibo Blg.</dt>
                <dd>{receipt.receiptNo}</dd>
              </div>
              <div className="receipt-meta-row">
                <dt>Petsa</dt>
                <dd>{receipt.dateLabel}</dd>
              </div>
            </dl>

            <div className="receipt-rule receipt-rule-dashed" />

            <section className="receipt-party" aria-label={partyLabel}>
              <p className="receipt-label">{partyLabel}</p>
              <p className="receipt-party-name">{receipt.party}</p>
              <p className="receipt-party-sub">{contextLabel}</p>
            </section>

            <div className="receipt-amount-row">
              <div className="receipt-amount-main">
                <p className="receipt-label">{amountLabel}</p>
                <p className="receipt-amount">{receipt.amountLabel}</p>
              </div>
              <span
                className={`receipt-stamp ${
                  receipt.paidInFull ? 'receipt-stamp-paid' : 'receipt-stamp-partial'
                }`}
              >
                {receipt.paidInFull ? 'Bayad na' : 'Partial'}
              </span>
            </div>

            <div className="receipt-rule receipt-rule-dashed" />

            <dl className="receipt-totals">
              <div className="receipt-total-row receipt-total-row-primary">
                <dt>Natitirang balanse</dt>
                <dd>{receipt.balanceAfterLabel}</dd>
              </div>
              <div className="receipt-total-row">
                <dt>{totalsLabel}</dt>
                <dd>{receipt.paidToDateLabel}</dd>
              </div>
            </dl>

            {receipt.note && (
              <div className="receipt-note">
                <p className="receipt-label">Tala</p>
                <p className="receipt-note-text">{receipt.note}</p>
              </div>
            )}

            <div className="receipt-rule receipt-rule-dashed" />

            <div className="receipt-barcode" aria-hidden="true" />
            <p className="receipt-fineprint">
              <strong>Salamat!</strong>
              Personal na tala mula sa Utang Tracker. Naka-record offline sa device na ito at
              hindi opisyal na resibo.
            </p>
          </article>
        </div>
      </div>

      <footer className="modal-foot receipt-foot">
        <p
          className="receipt-copy-status"
          data-state={copyFeedback.state || undefined}
          role="status"
          aria-live="polite"
        >
          {copyFeedback.message}
        </p>
        <div className="receipt-actions">
          <button
            type="button"
            className="button button-primary receipt-print"
            onClick={() => window.print()}
          >
            <Icon name="printer" size={17} />
            Print / PDF
          </button>
          <button
            ref={setCopyButton}
            type="button"
            className="button button-secondary receipt-copy"
            data-copy-state={copyFeedback.state || undefined}
            aria-label="Copy receipt details"
            onClick={handleCopyClick}
          >
            <Icon name={copyIcon} size={17} />
            Copy
          </button>
          <button
            type="button"
            className="button button-secondary receipt-done"
            data-autofocus
            onClick={onClose}
          >
            Done
          </button>
        </div>
      </footer>
    </Modal>
  )
}
