import { useEffect, useRef, useState } from 'react'
import { formatDate, isISODate } from '../../lib/dates.js'
import { formatAmountInput, formatMoney, parseAmountInput, round2, sanitizeAmountInput } from '../../lib/format.js'
import { defaultReceivablePayment, receivableDueInfo } from '../../lib/receivables.js'
import Icon from '../../components/shared/Icon.jsx'
import Modal from '../../components/shared/Modal.jsx'

function quickOptionsFor(receivable) {
  const remaining = round2(receivable.remainingBalance)
  const monthly = round2(receivable.monthlyPayment ?? 0)
  const half = round2(remaining / 2)
  const options = []
  if (receivable.frequency !== 'once' && monthly > 0 && monthly < remaining - 0.004) {
    options.push({ id: 'monthly', label: 'Monthly', value: monthly })
  }
  if (half > 0 && half < remaining - 0.004 && (!monthly || half !== monthly)) {
    options.push({ id: 'half', label: 'Half balance', value: half })
  }
  options.push({ id: 'full', label: 'Full balance', value: remaining })
  return options
}

export default function ReceivablePaymentModal({ receivable, today, onClose, onSubmit }) {
  const initialAmount = formatAmountInput(defaultReceivablePayment(receivable))
  const [amount, setAmount] = useState(initialAmount)
  const [date, setDate] = useState(today)
  const [note, setNote] = useState('')
  const [errors, setErrors] = useState({})
  const [discardPrompt, setDiscardPrompt] = useState(false)

  const dirtyRef = useRef(false)
  const savedRef = useRef(false)
  const amountRef = useRef(null)
  const dateRef = useRef(null)
  const keepEditingRef = useRef(null)
  const info = receivableDueInfo(receivable, today)
  const options = quickOptionsFor(receivable)

  useEffect(() => {
    if (discardPrompt) keepEditingRef.current?.focus()
  }, [discardPrompt])

  function markDirty() {
    dirtyRef.current = true
    if (discardPrompt) setDiscardPrompt(false)
  }

  function clearError(key) {
    setErrors((previous) => {
      if (!previous[key]) return previous
      const next = { ...previous }
      delete next[key]
      return next
    })
  }

  function validate() {
    const nextErrors = {}
    const parsed = parseAmountInput(amount)
    if (!Number.isFinite(parsed) || parsed <= 0) {
      nextErrors.amount = 'Enter an amount greater than ₱0.'
    } else if (parsed > receivable.remainingBalance + 0.004) {
      nextErrors.amount = `Cannot be more than the remaining balance (${formatMoney(receivable.remainingBalance)}).`
    }
    if (!isISODate(date)) {
      nextErrors.date = 'Choose the payment date.'
    } else if (date > today) {
      nextErrors.date = 'Payment date cannot be in the future.'
    }
    return { nextErrors, parsed }
  }

  function handleAmountChange(raw) {
    markDirty()
    setAmount(sanitizeAmountInput(raw))
    clearError('amount')
  }

  function handleBlurAmount() {
    if (amount.trim() === '') return
    const { nextErrors } = validate()
    setErrors((previous) => {
      const next = { ...previous }
      if (nextErrors.amount) next.amount = nextErrors.amount
      else delete next.amount
      return next
    })
  }

  function handleBlurDate() {
    const { nextErrors } = validate()
    setErrors((previous) => {
      const next = { ...previous }
      if (nextErrors.date) next.date = nextErrors.date
      else delete next.date
      return next
    })
  }

  function handleSubmit(event) {
    event.preventDefault()
    const { nextErrors, parsed } = validate()
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors)
      if (nextErrors.amount) amountRef.current?.focus()
      else if (nextErrors.date) dateRef.current?.focus()
      return
    }
    savedRef.current = true
    onSubmit({ amount: parsed, date, note: note.trim() })
  }

  function attemptClose() {
    if (savedRef.current || !dirtyRef.current) {
      onClose()
      return
    }
    setDiscardPrompt(true)
  }

  const parsedAmount = parseAmountInput(amount)
  const amountValid =
    Number.isFinite(parsedAmount) &&
    parsedAmount > 0 &&
    parsedAmount <= receivable.remainingBalance + 0.004
  const applied = amountValid ? round2(Math.min(parsedAmount, receivable.remainingBalance)) : 0
  const newBalance = amountValid ? round2(Math.max(0, receivable.remainingBalance - applied)) : null
  const willSettle = newBalance !== null && newBalance < 0.005
  const dueTone = info.tone === 'open' ? 'muted' : info.tone

  return (
    <Modal labelledBy="recv-payment-title" onClose={onClose} onAttemptClose={attemptClose}>
      <form className="modal-form" onSubmit={handleSubmit} noValidate>
        <header className="modal-head">
          <p className="modal-eyebrow">Natanggap na bayad</p>
          <h1 id="recv-payment-title" className="modal-title">
            Record payment
          </h1>
          <p className="modal-sub">{receivable.name}</p>
        </header>

        <div className="modal-body">
          {discardPrompt && (
            <div className="discard-banner" role="alert">
              <p>
                <strong>May hindi pa naka-save.</strong> Itapon ang bayad na ito?
              </p>
              <div className="discard-actions">
                <button
                  ref={keepEditingRef}
                  type="button"
                  className="button button-secondary button-sm"
                  onClick={() => {
                    setDiscardPrompt(false)
                    amountRef.current?.focus()
                  }}
                >
                  Keep editing
                </button>
                <button
                  type="button"
                  className="button button-danger button-sm"
                  onClick={() => {
                    savedRef.current = true
                    onClose()
                  }}
                >
                  Discard
                </button>
              </div>
            </div>
          )}

          <div className="pay-context">
            <div>
              <span className="mini-label">Remaining balance</span>
              <strong className="pay-context-amount">{formatMoney(receivable.remainingBalance)}</strong>
            </div>
            <div className="pay-context-due">
              <span className="mini-label">Due date</span>
              <span className={`pay-context-date due-text-${dueTone}`}>
                {receivable.dueDate
                  ? formatDate(receivable.dueDate, { month: 'short', day: 'numeric', year: 'numeric' })
                  : 'Walang due date'}
              </span>
            </div>
          </div>

          {info.tone === 'overdue' && (
            <p className="pay-overdue-note">
              <Icon name="alert" size={16} />
              <span>{info.label}. Bumababa agad ang balanse pag na-record ito.</span>
            </p>
          )}

          <div className="field">
            <label htmlFor="recv-pay-amount" className="field-label">
              Amount received
            </label>
            <div className="input-wrap">
              <span className="input-prefix" aria-hidden="true">
                ₱
              </span>
              <input
                ref={amountRef}
                id="recv-pay-amount"
                name="amount"
                className="input"
                type="text"
                inputMode="decimal"
                value={amount}
                onChange={(event) => handleAmountChange(event.target.value)}
                onBlur={handleBlurAmount}
                pattern="[0-9]+([.][0-9]{1,2})?"
                maxLength={15}
                autoComplete="off"
                enterKeyHint="done"
                required
                data-autofocus
                aria-invalid={Boolean(errors.amount)}
                aria-describedby={errors.amount ? 'recv-pay-amount-error' : undefined}
              />
            </div>
            {errors.amount && (
              <p className="field-error" id="recv-pay-amount-error">
                <Icon name="alert" size={14} />
                <span>{errors.amount}</span>
              </p>
            )}

            <div className="quick-amounts" role="group" aria-label="Quick payment amounts">
              {options.map((option) => (
                <button
                  key={option.id}
                  type="button"
                  className="quick-chip"
                  aria-pressed={amountValid && round2(applied) === option.value}
                  onClick={() => {
                    markDirty()
                    setAmount(formatAmountInput(option.value))
                    clearError('amount')
                  }}
                >
                  <span>{option.label}</span>
                  <strong>{formatMoney(option.value)}</strong>
                </button>
              ))}
            </div>

            {receivable.monthlyPayment > 0 && (
              <p className="field-hint">
                Naka-set ang monthly payment na{' '}
                <strong>{formatMoney(receivable.monthlyPayment)}</strong>. Pwede mo pa ring
                baguhin ang amount.
              </p>
            )}

            {newBalance !== null && (
              <p className={`pay-preview${willSettle ? ' pay-preview-done' : ''}`} role="status">
                <Icon name={willSettle ? 'check' : 'info'} size={17} />
                {willSettle ? (
                  <span>
                    <strong>Kumpleto na!</strong> Marked as paid na ang entry na ito.
                  </span>
                ) : (
                  <span>
                    Bagong balanse pagkatapos ng bayad na ito:{' '}
                    <strong>{formatMoney(newBalance)}</strong>
                  </span>
                )}
              </p>
            )}
          </div>

          <div className="field">
            <label htmlFor="recv-pay-date" className="field-label">
              Payment date
            </label>
            <input
              ref={dateRef}
              id="recv-pay-date"
              name="date"
              className="input"
              type="date"
              value={date}
              max={today}
              onChange={(event) => {
                markDirty()
                setDate(event.target.value)
                clearError('date')
              }}
              onBlur={handleBlurDate}
              required
              aria-invalid={Boolean(errors.date)}
              aria-describedby={errors.date ? 'recv-pay-date-error recv-pay-date-hint' : 'recv-pay-date-hint'}
            />
            {errors.date && (
              <p className="field-error" id="recv-pay-date-error">
                <Icon name="alert" size={14} />
                <span>{errors.date}</span>
              </p>
            )}
            <p className="field-hint" id="recv-pay-date-hint">
              Use the date you actually received the money — today or earlier.
            </p>
          </div>

          <div className="field">
            <label htmlFor="recv-pay-note" className="field-label">
              Note <span className="field-optional">(optional)</span>
            </label>
            <input
              id="recv-pay-note"
              name="note"
              className="input"
              type="text"
              value={note}
              onChange={(event) => {
                markDirty()
                setNote(event.target.value)
              }}
              maxLength={160}
              placeholder="Hal. GCash, partial muna"
              autoComplete="off"
              enterKeyHint="done"
            />
          </div>
        </div>

        <footer className="modal-foot">
          <button type="button" className="button button-secondary" onClick={attemptClose}>
            Cancel
          </button>
          <button type="submit" className="button button-primary">
            {amountValid ? `Record ${formatMoney(applied)}` : 'Record payment'}
          </button>
        </footer>
      </form>
    </Modal>
  )
}
