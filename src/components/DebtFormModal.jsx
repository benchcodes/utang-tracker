import { useEffect, useRef, useState } from 'react'
import { addDays, formatDate, isISODate, parseISODate } from '../lib/dates.js'
import {
  DEBT_TYPES,
  isLongPayoff,
  projectPayoff,
  validateDebtInput,
} from '../lib/debts.js'
import { formatAmountInput, parseAmountInput, sanitizeAmountInput } from '../lib/format.js'
import Icon from '../components/Icon.jsx'
import Modal from '../components/Modal.jsx'
import TypeTile from '../components/TypeTile.jsx'

const FIELD_ORDER = ['name', 'totalAmount', 'remainingBalance', 'monthlyPayment', 'nextDueDate']

function dueHint(frequency, nextDueDate) {
  if (frequency === 'once') return 'Isang beses lang ito babayaran sa date na ito.'
  if (!isISODate(nextDueDate)) return 'Uulit buwan-buwan sa araw na ito.'
  const parts = parseISODate(nextDueDate)
  if (parts.day >= 29) {
    return `Uulit buwan-buwan tuwing ika-${parts.day}, o katapusan kung mas maikli ang buwan.`
  }
  return `Uulit buwan-buwan tuwing ika-${parts.day} ng buwan.`
}

function FieldError({ id, message }) {
  if (!message) return null
  return (
    <p className="field-error" id={id}>
      <Icon name="alert" size={14} />
      <span>{message}</span>
    </p>
  )
}

export default function DebtFormModal({ debt = null, today, onClose, onSave }) {
  const isEdit = Boolean(debt)
  const [form, setForm] = useState(() => ({
    type: debt?.type ?? 'spaylater',
    name: debt?.name ?? '',
    totalAmount: debt ? formatAmountInput(debt.totalAmount) : '',
    remainingBalance: debt ? formatAmountInput(debt.remainingBalance) : '',
    frequency: debt?.frequency ?? 'monthly',
    monthlyPayment:
      debt && debt.frequency === 'monthly' ? formatAmountInput(debt.monthlyPayment) : '',
    nextDueDate: debt?.nextDueDate ?? addDays(today, 14),
    notes: debt?.notes ?? '',
  }))
  const [remainingTouched, setRemainingTouched] = useState(isEdit)
  const [errors, setErrors] = useState({})
  const [discardPrompt, setDiscardPrompt] = useState(false)

  const dirtyRef = useRef(false)
  const savedRef = useRef(false)
  const keepEditingRef = useRef(null)
  const nameRef = useRef(null)
  const totalAmountRef = useRef(null)
  const remainingBalanceRef = useRef(null)
  const monthlyPaymentRef = useRef(null)
  const nextDueDateRef = useRef(null)

  useEffect(() => {
    if (discardPrompt) keepEditingRef.current?.focus()
  }, [discardPrompt])

  function clearErrors(...keys) {
    setErrors((previous) => {
      if (!keys.some((key) => previous[key])) return previous
      const next = { ...previous }
      keys.forEach((key) => delete next[key])
      return next
    })
  }

  function markDirty() {
    dirtyRef.current = true
    if (discardPrompt) setDiscardPrompt(false)
  }

  function updateField(field, value) {
    markDirty()
    setForm((previous) => ({ ...previous, [field]: value }))
    clearErrors(field)
  }

  function handleTypeChange(type) {
    updateField('type', type)
  }

  function handleTotalChange(raw) {
    const value = sanitizeAmountInput(raw)
    markDirty()
    setForm((previous) => ({
      ...previous,
      totalAmount: value,
      remainingBalance: remainingTouched ? previous.remainingBalance : value,
    }))
    clearErrors('totalAmount', 'remainingBalance')
  }

  function handleRemainingChange(raw) {
    setRemainingTouched(true)
    updateField('remainingBalance', sanitizeAmountInput(raw))
    clearErrors('remainingBalance')
  }

  function handleFrequencyChange(frequency) {
    markDirty()
    setForm((previous) => ({ ...previous, frequency }))
    clearErrors('monthlyPayment')
  }

  function valuesFromForm() {
    return {
      type: form.type,
      name: form.name.trim(),
      totalAmount: parseAmountInput(form.totalAmount),
      remainingBalance: parseAmountInput(form.remainingBalance),
      frequency: form.frequency,
      monthlyPayment: form.frequency === 'monthly' ? parseAmountInput(form.monthlyPayment) : 0,
      nextDueDate: form.nextDueDate,
      notes: form.notes.trim(),
    }
  }

  function handleBlur(field) {
    if (discardPrompt) return
    const values = valuesFromForm()
    const nextErrors = validateDebtInput(values)

    // Only surface a blur-time error when the field has content or another
    // value already makes it invalid; untouched empty fields wait for submit.
    let message = nextErrors[field]
    if (field === 'name' && !form.name.trim()) message = undefined
    if (field === 'monthlyPayment' && form.monthlyPayment.trim() === '') message = undefined
    if (field === 'nextDueDate' && !isISODate(form.nextDueDate)) message = undefined
    if (field === 'totalAmount' && form.totalAmount === '') message = undefined
    if (field === 'remainingBalance' && form.remainingBalance === '') message = undefined

    setErrors((previous) => {
      const next = { ...previous }
      if (message) next[field] = message
      else delete next[field]
      return next
    })
  }

  function handleSubmit(event) {
    event.preventDefault()
    const values = valuesFromForm()
    const nextErrors = validateDebtInput(values)
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors)
      const firstField = FIELD_ORDER.find((field) => nextErrors[field])
      const refs = {
        name: nameRef,
        totalAmount: totalAmountRef,
        remainingBalance: remainingBalanceRef,
        monthlyPayment: monthlyPaymentRef,
        nextDueDate: nextDueDateRef,
      }
      refs[firstField]?.current?.focus()
      return
    }
    savedRef.current = true
    onSave(values)
  }

  function attemptClose() {
    if (savedRef.current || !dirtyRef.current) {
      onClose()
      return
    }
    setDiscardPrompt(true)
  }

  function discardChanges() {
    savedRef.current = true
    onClose()
  }

  const hasErrors = Object.keys(errors).length > 0
  const previewValues = valuesFromForm()
  const previewPlan =
    form.frequency === 'monthly' &&
    Number.isFinite(previewValues.remainingBalance) &&
    previewValues.remainingBalance > 0 &&
    Number.isFinite(previewValues.monthlyPayment) &&
    previewValues.monthlyPayment > 0 &&
    isISODate(form.nextDueDate)
      ? projectPayoff(
          {
            remainingBalance: previewValues.remainingBalance,
            monthlyPayment: previewValues.monthlyPayment,
            frequency: 'monthly',
            nextDueDate: form.nextDueDate,
            anchorDay: parseISODate(form.nextDueDate).day,
          },
          today,
        )
      : null
  const previewLong = previewPlan ? isLongPayoff(previewPlan) : false

  return (
    <Modal
      labelledBy="debt-form-title"
      onClose={onClose}
      onAttemptClose={attemptClose}
      className="modal-form-dialog"
    >
      <form className="modal-form" onSubmit={handleSubmit} noValidate>
        <header className="modal-head">
          <p className="modal-eyebrow">{isEdit ? 'I-edit ang utang' : 'Bagong utang'}</p>
          <h1 id="debt-form-title" className="modal-title">
            {isEdit ? 'Edit utang' : 'Add utang'}
          </h1>
          <p className="modal-sub">
            {isEdit
              ? 'Update the details. Your payment history stays intact.'
              : 'Isulat ang detalye para makita ang due date at finish date.'}
          </p>
        </header>

        <div className="modal-body">
          {discardPrompt && (
            <div className="discard-banner" role="alert">
              <p>
                <strong>May hindi pa naka-save.</strong> Itapon ang changes?
              </p>
              <div className="discard-actions">
                <button
                  ref={keepEditingRef}
                  type="button"
                  className="button button-secondary button-sm"
                  onClick={() => {
                    setDiscardPrompt(false)
                    nameRef.current?.focus()
                  }}
                >
                  Keep editing
                </button>
                <button type="button" className="button button-danger button-sm" onClick={discardChanges}>
                  Discard
                </button>
              </div>
            </div>
          )}

          {hasErrors && (
            <div className="form-alert" role="alert">
              <Icon name="alert" size={18} />
              <span>Check the highlighted fields and try again.</span>
            </div>
          )}

          <fieldset className="field field-fieldset">
            <legend className="field-label">Uri ng utang</legend>
            <div className="type-grid">
              {DEBT_TYPES.map((type) => (
                <label key={type.id} className={`type-option type-${type.id}`}>
                  <input
                    type="radio"
                    name="debt-type"
                    value={type.id}
                    checked={form.type === type.id}
                    onChange={() => handleTypeChange(type.id)}
                    className="visually-hidden"
                  />
                  <span className="type-option-inner">
                    <TypeTile type={type.id} size="sm" />
                    <span>{type.label}</span>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>

          <div className="field">
            <label htmlFor="debt-name" className="field-label">
              Name ng utang
            </label>
            <input
              ref={nameRef}
              id="debt-name"
              name="name"
              className="input"
              type="text"
              value={form.name}
              onChange={(event) => updateField('name', event.target.value)}
              onBlur={() => handleBlur('name')}
              placeholder="Hal. SPayLater iPhone 15"
              maxLength={60}
              autoComplete="off"
              autoCapitalize="sentences"
              enterKeyHint="next"
              required
              aria-invalid={Boolean(errors.name)}
              aria-describedby={errors.name ? 'debt-name-error' : undefined}
            />
            <FieldError id="debt-name-error" message={errors.name} />
          </div>

          <div className="field-row">
            <div className="field">
              <label htmlFor="debt-total" className="field-label">
                Total amount
              </label>
              <div className="input-wrap">
                <span className="input-prefix" aria-hidden="true">
                  ₱
                </span>
                <input
                  ref={totalAmountRef}
                  id="debt-total"
                  name="totalAmount"
                  className="input"
                  type="text"
                  inputMode="decimal"
                  value={form.totalAmount}
                  onChange={(event) => handleTotalChange(event.target.value)}
                  onBlur={() => handleBlur('totalAmount')}
                  placeholder="0"
                  pattern="[0-9]+([.][0-9]{1,2})?"
                  maxLength={15}
                  autoComplete="off"
                  enterKeyHint="next"
                  required
                  aria-invalid={Boolean(errors.totalAmount)}
                  aria-describedby={errors.totalAmount ? 'debt-total-error' : 'debt-balance-hint'}
                />
              </div>
              <FieldError id="debt-total-error" message={errors.totalAmount} />
            </div>

            <div className="field">
              <label htmlFor="debt-remaining" className="field-label">
                Remaining balance
              </label>
              <div className="input-wrap">
                <span className="input-prefix" aria-hidden="true">
                  ₱
                </span>
                <input
                  ref={remainingBalanceRef}
                  id="debt-remaining"
                  name="remainingBalance"
                  className="input"
                  type="text"
                  inputMode="decimal"
                  value={form.remainingBalance}
                  onChange={(event) => handleRemainingChange(event.target.value)}
                  onBlur={() => handleBlur('remainingBalance')}
                  placeholder="0"
                  pattern="[0-9]+([.][0-9]{1,2})?"
                  maxLength={15}
                  autoComplete="off"
                  enterKeyHint="next"
                  required
                  aria-invalid={Boolean(errors.remainingBalance)}
                  aria-describedby={errors.remainingBalance ? 'debt-remaining-error' : 'debt-balance-hint'}
                />
              </div>
              <FieldError id="debt-remaining-error" message={errors.remainingBalance} />
            </div>
          </div>
          <p className="field-hint field-hint-tight" id="debt-balance-hint">
            Remaining balance is what you still owe today. Payments you log here reduce it.
          </p>

          <fieldset className="field field-fieldset">
            <legend className="field-label">Paano mo ito binabayaran?</legend>
            <div className="segmented">
              <label>
                <input
                  type="radio"
                  name="debt-frequency"
                  value="monthly"
                  checked={form.frequency === 'monthly'}
                  onChange={() => handleFrequencyChange('monthly')}
                  className="visually-hidden"
                />
                <span>Monthly</span>
              </label>
              <label>
                <input
                  type="radio"
                  name="debt-frequency"
                  value="once"
                  checked={form.frequency === 'once'}
                  onChange={() => handleFrequencyChange('once')}
                  className="visually-hidden"
                />
                <span>One-time</span>
              </label>
            </div>
          </fieldset>

          <div className="field-row">
            {form.frequency === 'monthly' && (
              <div className="field">
                <label htmlFor="debt-monthly" className="field-label">
                  Monthly installment
                </label>
                <div className="input-wrap">
                  <span className="input-prefix" aria-hidden="true">
                    ₱
                  </span>
                  <input
                    ref={monthlyPaymentRef}
                    id="debt-monthly"
                    name="monthlyPayment"
                    className="input"
                    type="text"
                    inputMode="decimal"
                    value={form.monthlyPayment}
                    onChange={(event) =>
                      updateField('monthlyPayment', sanitizeAmountInput(event.target.value))
                    }
                    onBlur={() => handleBlur('monthlyPayment')}
                    placeholder="0"
                    pattern="[0-9]+([.][0-9]{1,2})?"
                    maxLength={15}
                    autoComplete="off"
                    enterKeyHint="next"
                    required
                    aria-invalid={Boolean(errors.monthlyPayment)}
                    aria-describedby={errors.monthlyPayment ? 'debt-monthly-error' : undefined}
                  />
                </div>
                <FieldError id="debt-monthly-error" message={errors.monthlyPayment} />
              </div>
            )}

            <div className="field">
              <label htmlFor="debt-due" className="field-label">
                {form.frequency === 'monthly'
                  ? isEdit
                    ? 'Next due date'
                    : 'First payment date'
                  : 'Due date'}
              </label>
              <input
                ref={nextDueDateRef}
                id="debt-due"
                name="nextDueDate"
                className="input"
                type="date"
                value={form.nextDueDate}
                onChange={(event) => updateField('nextDueDate', event.target.value)}
                onBlur={() => handleBlur('nextDueDate')}
                required
                aria-invalid={Boolean(errors.nextDueDate)}
                aria-describedby={
                  errors.nextDueDate ? 'debt-due-error debt-due-hint' : 'debt-due-hint'
                }
              />
              <FieldError id="debt-due-error" message={errors.nextDueDate} />
              <p className="field-hint" id="debt-due-hint">
                {dueHint(form.frequency, form.nextDueDate)}
              </p>
            </div>
          </div>

          {previewPlan && (
            <p
              className={`field-hint payoff-preview${previewLong ? ' payoff-preview-warn' : ''}`}
              role={previewLong ? 'status' : undefined}
            >
              <Icon name={previewLong ? 'alert' : 'info'} size={15} />
              <span>
                {previewLong
                  ? `≈ ${previewPlan.paymentsLeft.toLocaleString('en-PH')} payments · over ${Math.floor(previewPlan.paymentsLeft / 12)} years. Check the monthly installment.`
                  : `≈ ${previewPlan.paymentsLeft} payment${previewPlan.paymentsLeft === 1 ? '' : 's'} · last payment ${formatDate(previewPlan.finalDate, { month: 'short', day: 'numeric', year: 'numeric' })}`}
              </span>
            </p>
          )}

          <div className="field">
            <label htmlFor="debt-notes" className="field-label">
              Notes <span className="field-optional">(optional)</span>
            </label>
            <textarea
              id="debt-notes"
              name="notes"
              className="input textarea"
              rows={2}
              value={form.notes}
              onChange={(event) => updateField('notes', event.target.value)}
              placeholder="Hal. 0% installment, utang kay Kuya Mark, due every payday"
              maxLength={240}
            />
          </div>
        </div>

        <footer className="modal-foot">
          <button type="button" className="button button-secondary" onClick={attemptClose}>
            Cancel
          </button>
          <button type="submit" className="button button-primary">
            {isEdit ? 'Save changes' : 'Add utang'}
          </button>
        </footer>
      </form>
    </Modal>
  )
}
