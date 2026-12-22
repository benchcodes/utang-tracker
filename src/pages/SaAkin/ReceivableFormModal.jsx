import { useEffect, useRef, useState } from 'react'
import { isISODate } from '../../lib/dates.js'
import { validateReceivableInput } from '../../lib/receivables.js'
import { formatAmountInput, parseAmountInput, sanitizeAmountInput } from '../../lib/format.js'
import Icon from '../../components/shared/Icon.jsx'
import Modal from '../../components/shared/Modal.jsx'

const FIELD_ORDER = ['name', 'totalAmount', 'remainingBalance', 'monthlyPayment', 'dueDate']

function FieldError({ id, message }) {
  if (!message) return null
  return (
    <p className="field-error" id={id}>
      <Icon name="alert" size={14} />
      <span>{message}</span>
    </p>
  )
}

export default function ReceivableFormModal({ receivable = null, onClose, onSave }) {
  const isEdit = Boolean(receivable)
  const [form, setForm] = useState(() => ({
    name: receivable?.name ?? '',
    totalAmount: receivable ? formatAmountInput(receivable.totalAmount) : '',
    remainingBalance: receivable ? formatAmountInput(receivable.remainingBalance) : '',
    frequency:
      receivable?.frequency ??
      (receivable?.monthlyPayment > 0 ? 'monthly' : 'once'),
    monthlyPayment:
      receivable && receivable.monthlyPayment > 0
        ? formatAmountInput(receivable.monthlyPayment)
        : '',
    dueDate: receivable?.dueDate ?? '',
    notes: receivable?.notes ?? '',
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
  const dueDateRef = useRef(null)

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
  }

  function valuesFromForm() {
    return {
      name: form.name.trim(),
      totalAmount: parseAmountInput(form.totalAmount),
      remainingBalance: parseAmountInput(form.remainingBalance),
      frequency: form.frequency,
      monthlyPayment:
        form.frequency === 'monthly'
          ? (form.monthlyPayment.trim() === '' ? 0 : parseAmountInput(form.monthlyPayment))
          : 0,
      dueDate: form.dueDate,
      notes: form.notes.trim(),
    }
  }

  function handleBlur(field) {
    if (discardPrompt) return
    const values = valuesFromForm()
    const nextErrors = validateReceivableInput(values)

    // Empty required fields wait for submit; optional fields never show an
    // error while blank.
    let message = nextErrors[field]
    if (field === 'name' && !form.name.trim()) message = undefined
    if (field === 'totalAmount' && form.totalAmount === '') message = undefined
    if (field === 'remainingBalance' && form.remainingBalance === '') message = undefined
    if (field === 'monthlyPayment' && form.monthlyPayment.trim() === '') message = undefined
    if (field === 'dueDate' && (!form.dueDate || !isISODate(form.dueDate))) message = undefined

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
    const nextErrors = validateReceivableInput(values)
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors)
      const firstField = FIELD_ORDER.find((field) => nextErrors[field])
      const refs = {
        name: nameRef,
        totalAmount: totalAmountRef,
        remainingBalance: remainingBalanceRef,
        monthlyPayment: monthlyPaymentRef,
        dueDate: dueDateRef,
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

  return (
    <Modal
      labelledBy="recv-form-title"
      onClose={onClose}
      onAttemptClose={attemptClose}
      className="modal-form-dialog"
    >
      <form className="modal-form" onSubmit={handleSubmit} noValidate>
        <header className="modal-head">
          <p className="modal-eyebrow">{isEdit ? 'I-edit ang entry' : 'Bagong may utang'}</p>
          <h1 id="recv-form-title" className="modal-title">
            {isEdit ? 'Edit entry' : 'Add may utang'}
          </h1>
          <p className="modal-sub">
            {isEdit
              ? 'I-update ang detalye. Mananatili ang payment history.'
              : 'Isulat kung sino ang may utang sa\u2019yo at magkano pa ang balanse.'}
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

          <div className="field">
            <label htmlFor="recv-name" className="field-label">
              Pangalan ng may utang
            </label>
            <input
              ref={nameRef}
              id="recv-name"
              name="name"
              className="input"
              type="text"
              value={form.name}
              onChange={(event) => updateField('name', event.target.value)}
              onBlur={() => handleBlur('name')}
              placeholder="Hal. Ate Joy, Mika · lunch group"
              maxLength={60}
              autoComplete="off"
              autoCapitalize="words"
              enterKeyHint="next"
              required
              aria-invalid={Boolean(errors.name)}
              aria-describedby={errors.name ? 'recv-name-error' : undefined}
            />
            <FieldError id="recv-name-error" message={errors.name} />
          </div>

          <div className="field-row">
            <div className="field">
              <label htmlFor="recv-total" className="field-label">
                Total amount
              </label>
              <div className="input-wrap">
                <span className="input-prefix" aria-hidden="true">
                  ₱
                </span>
                <input
                  ref={totalAmountRef}
                  id="recv-total"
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
                  aria-describedby={
                    errors.totalAmount ? 'recv-total-error recv-balance-hint' : 'recv-balance-hint'
                  }
                />
              </div>
              <FieldError id="recv-total-error" message={errors.totalAmount} />
            </div>

            <div className="field">
              <label htmlFor="recv-remaining" className="field-label">
                Remaining balance
              </label>
              <div className="input-wrap">
                <span className="input-prefix" aria-hidden="true">
                  ₱
                </span>
                <input
                  ref={remainingBalanceRef}
                  id="recv-remaining"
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
                  aria-describedby={
                    errors.remainingBalance
                      ? 'recv-remaining-error recv-balance-hint'
                      : 'recv-balance-hint'
                  }
                />
              </div>
              <FieldError id="recv-remaining-error" message={errors.remainingBalance} />
            </div>
          </div>
          <p className="field-hint field-hint-tight" id="recv-balance-hint">
            Ito ang hindi pa bayad sa&apos;yo ngayon. Bumababa ito kapag may na-record na bayad.
          </p>

          <fieldset className="field field-fieldset">
            <legend className="field-label">Paano babayaran?</legend>
            <div className="segmented">
              <label>
                <input
                  type="radio"
                  name="receivable-frequency"
                  value="monthly"
                  checked={form.frequency === 'monthly'}
                  onChange={() => {
                    markDirty()
                    setForm((previous) => ({ ...previous, frequency: 'monthly' }))
                    clearErrors('monthlyPayment')
                  }}
                  className="visually-hidden"
                />
                <span>Monthly</span>
              </label>
              <label>
                <input
                  type="radio"
                  name="receivable-frequency"
                  value="once"
                  checked={form.frequency === 'once'}
                  onChange={() => {
                    markDirty()
                    setForm((previous) => ({ ...previous, frequency: 'once' }))
                    clearErrors('monthlyPayment')
                  }}
                  className="visually-hidden"
                />
                <span>One-time</span>
              </label>
            </div>
          </fieldset>

          <div className="field-row">
            {form.frequency === 'monthly' && (
              <div className="field">
                <label htmlFor="recv-monthly" className="field-label">
                  Monthly payment
                </label>
                <div className="input-wrap">
                  <span className="input-prefix" aria-hidden="true">
                    ₱
                  </span>
                  <input
                    ref={monthlyPaymentRef}
                    id="recv-monthly"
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
                    aria-describedby={
                      errors.monthlyPayment
                        ? 'recv-monthly-error recv-monthly-hint'
                        : 'recv-monthly-hint'
                    }
                  />
                </div>
                <FieldError id="recv-monthly-error" message={errors.monthlyPayment} />
                <p className="field-hint" id="recv-monthly-hint">
                  Ito ang default amount kapag nag-record ng bayad.
                </p>
              </div>
            )}

            <div className="field">
              <label htmlFor="recv-due" className="field-label">
                Due date <span className="field-optional">(optional)</span>
              </label>
              <input
                ref={dueDateRef}
                id="recv-due"
                name="dueDate"
                className="input"
                type="date"
                value={form.dueDate}
                onChange={(event) => updateField('dueDate', event.target.value)}
                onBlur={() => handleBlur('dueDate')}
                aria-invalid={Boolean(errors.dueDate)}
                aria-describedby={errors.dueDate ? 'recv-due-error recv-due-hint' : 'recv-due-hint'}
              />
              <FieldError id="recv-due-error" message={errors.dueDate} />
              <p className="field-hint" id="recv-due-hint">
                Iwanang blangko kung walang usapan kung kailan babayaran.
              </p>
            </div>
          </div>

          <div className="field">
            <label htmlFor="recv-notes" className="field-label">
              Notes <span className="field-optional">(optional)</span>
            </label>
            <textarea
              id="recv-notes"
              name="notes"
              className="input textarea"
              rows={2}
              value={form.notes}
              onChange={(event) => updateField('notes', event.target.value)}
              placeholder="Hal. Share sa lunch, hulugan every payday"
              maxLength={240}
            />
          </div>
        </div>

        <footer className="modal-foot">
          <button type="button" className="button button-secondary" onClick={attemptClose}>
            Cancel
          </button>
          <button type="submit" className="button button-primary">
            {isEdit ? 'Save changes' : 'Add sa listahan'}
          </button>
        </footer>
      </form>
    </Modal>
  )
}
