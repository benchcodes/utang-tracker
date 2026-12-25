import { addDays, dueInfo, isISODate } from './dates.js'
import { advanceDueDate, makeId } from './debts.js'
import { clamp, round2 } from './format.js'
import { makeReceiptNo, normalizeBalanceAfter, normalizeReceiptNo } from './receipts.js'

const MAX_FORECAST_PAYMENTS = 1200

function cleanText(value, maxLength) {
  return String(value ?? '').trim().slice(0, maxLength)
}

export function isReceivableSettled(receivable) {
  return receivable.remainingBalance < 0.005
}

export function validateReceivableInput(input) {
  const errors = {}
  const name = cleanText(input.name, 60)
  if (!name) errors.name = 'Enter the name of the person who owes you.'

  const total = Number(input.totalAmount)
  if (!Number.isFinite(total) || total <= 0) {
    errors.totalAmount = 'Enter a total amount greater than ₱0.'
  }

  const remaining = Number(input.remainingBalance)
  if (!Number.isFinite(remaining) || remaining < 0) {
    errors.remainingBalance = 'Enter the remaining balance (₱0 or more).'
  } else if (Number.isFinite(total) && total > 0 && remaining > total + 0.004) {
    errors.remainingBalance = 'Remaining balance cannot be more than the total amount.'
  }

  const monthly = Number(input.monthlyPayment ?? 0)
  if (!Number.isFinite(monthly) || monthly < 0) {
    errors.monthlyPayment = 'Enter a monthly payment greater than ₱0, or leave it blank.'
  } else if (input.frequency === 'monthly' && monthly <= 0) {
    errors.monthlyPayment = 'Enter the monthly payment amount.'
  }

  if (input.dueDate && !isISODate(input.dueDate)) {
    errors.dueDate = 'Choose a valid due date, or leave it blank.'
  }

  return errors
}

function normalizeMonthlyPayment(value) {
  const amount = round2(value)
  return amount > 0 ? amount : 0
}

export function hasMonthlyPayment(receivable) {
  return (
    (receivable?.frequency === undefined || receivable?.frequency === 'monthly') &&
    Number.isFinite(receivable?.monthlyPayment) &&
    receivable.monthlyPayment > 0
  )
}

/** Amount to prefill when recording a payment from this person. */
export function defaultReceivablePayment(receivable) {
  if (isReceivableSettled(receivable)) return 0
  if (!hasMonthlyPayment(receivable)) return round2(receivable.remainingBalance)
  return round2(Math.min(receivable.monthlyPayment, receivable.remainingBalance))
}

/** How many monthly payments are needed to clear the remaining balance. */
export function receivablePaymentsLeft(receivable) {
  if (isReceivableSettled(receivable)) return 0
  if (!hasMonthlyPayment(receivable)) return 1
  return Math.max(1, Math.ceil((receivable.remainingBalance - 0.004) / receivable.monthlyPayment))
}

/** Builds a new "may utang sa akin" record from validated form values. */
export function createReceivable(input) {
  const totalAmount = round2(input.totalAmount)
  const remainingBalance = clamp(
    round2(input.remainingBalance ?? totalAmount),
    0,
    totalAmount,
  )
  return {
    id: makeId('recv'),
    name: cleanText(input.name, 60),
    totalAmount,
    remainingBalance,
    frequency: input.frequency === 'once' ? 'once' : 'monthly',
    monthlyPayment:
      input.frequency === 'once' ? 0 : normalizeMonthlyPayment(input.monthlyPayment),
    dueDate: isISODate(input.dueDate) ? input.dueDate : null,
    notes: cleanText(input.notes, 240),
    createdAt: new Date().toISOString(),
    payments: [],
  }
}

/** Applies edits to an existing record, keeping its payment history intact. */
export function editReceivable(existing, input) {
  const totalAmount = round2(input.totalAmount)
  const remainingBalance = clamp(
    round2(input.remainingBalance ?? totalAmount),
    0,
    totalAmount,
  )
  return {
    ...existing,
    name: cleanText(input.name, 60),
    totalAmount,
    remainingBalance,
    frequency: input.frequency === 'once' ? 'once' : 'monthly',
    monthlyPayment:
      input.frequency === 'once' ? 0 : normalizeMonthlyPayment(input.monthlyPayment),
    dueDate: isISODate(input.dueDate) ? input.dueDate : null,
    notes: cleanText(input.notes, 240),
  }
}

function normalizeReceivablePayment(raw, totalAmount = 0) {
  if (!raw || typeof raw !== 'object') return null
  const amount = round2(raw.amount)
  if (!Number.isFinite(amount) || amount <= 0) return null
  if (!isISODate(raw.date)) return null
  const receiptNo = normalizeReceiptNo(raw.receiptNo)
  const balanceAfter = normalizeBalanceAfter(raw.balanceAfter, totalAmount)
  return {
    id:
      typeof raw.id === 'string' && raw.id.trim()
        ? raw.id.trim().slice(0, 80)
        : makeId('recvpay'),
    ...(receiptNo ? { receiptNo } : {}),
    amount,
    date: raw.date,
    note: cleanText(raw.note, 160),
    ...(balanceAfter === null ? {} : { balanceAfter }),
  }
}

/** Sanitizes a receivable loaded from localStorage or an imported backup. */
export function normalizeReceivable(raw) {
  if (!raw || typeof raw !== 'object') return null
  const name = cleanText(raw.name, 60)
  if (!name) return null

  const totalAmount = round2(raw.totalAmount)
  if (!Number.isFinite(totalAmount) || totalAmount <= 0) return null

  const rawRemaining =
    raw.remainingBalance === undefined ? totalAmount : round2(raw.remainingBalance)
  const remainingBalance = clamp(
    Number.isFinite(rawRemaining) ? rawRemaining : totalAmount,
    0,
    totalAmount,
  )

  const payments = Array.isArray(raw.payments)
    ? raw.payments
        .map((entry) => normalizeReceivablePayment(entry, totalAmount))
        .filter(Boolean)
        .slice(0, 500)
    : []

  const createdAt =
    typeof raw.createdAt === 'string' && Number.isFinite(new Date(raw.createdAt).getTime())
      ? raw.createdAt
      : new Date().toISOString()

  const normalizedMonthly = normalizeMonthlyPayment(raw.monthlyPayment)
  const frequency =
    raw.frequency === 'once'
      ? 'once'
      : raw.frequency === 'monthly'
        ? 'monthly'
        : normalizedMonthly > 0
          ? 'monthly'
          : 'once'

  return {
    id:
      typeof raw.id === 'string' && raw.id.trim()
        ? raw.id.trim().slice(0, 80)
        : makeId('recv'),
    name,
    totalAmount,
    remainingBalance,
    frequency,
    monthlyPayment: frequency === 'monthly' ? normalizedMonthly : 0,
    dueDate: isISODate(raw.dueDate) ? raw.dueDate : null,
    notes: cleanText(raw.notes, 240),
    createdAt,
    payments,
  }
}

export function normalizeReceivables(rawList) {
  if (!Array.isArray(rawList)) return []
  const seen = new Set()
  const result = []
  for (const raw of rawList) {
    const receivable = normalizeReceivable(raw)
    if (!receivable) continue
    if (seen.has(receivable.id)) receivable.id = makeId('recv')
    seen.add(receivable.id)
    result.push(receivable)
  }
  return result
}

/** Records money received from someone who owes you. */
export function recordReceivablePayment(receivable, { amount, date, note = '' }) {
  const value = round2(amount)
  if (!Number.isFinite(value) || value <= 0) {
    throw new RangeError('Payment amount must be greater than zero.')
  }
  if (isReceivableSettled(receivable)) {
    throw new Error('Bayad na ang entry na ito.')
  }
  if (value > receivable.remainingBalance + 0.004) {
    throw new RangeError('Payment cannot be more than the remaining balance.')
  }
  if (!isISODate(date)) throw new RangeError('Payment date is invalid.')

  const paid = round2(Math.min(value, receivable.remainingBalance))
  const newRemaining = round2(Math.max(0, receivable.remainingBalance - paid))
  const paymentId = makeId('recvpay')
  const payment = {
    id: paymentId,
    receiptNo: makeReceiptNo('receive', date, paymentId),
    amount: paid,
    date,
    note: cleanText(note, 160),
    balanceAfter: newRemaining,
  }

  return {
    ...receivable,
    remainingBalance: newRemaining,
    payments: [payment, ...receivable.payments],
  }
}

/** Reverses a logged payment (delete or undo). */
export function undoReceivablePayment(receivable, paymentId) {
  const payment = receivable.payments.find((entry) => entry.id === paymentId)
  if (!payment) return receivable
  return {
    ...receivable,
    remainingBalance: round2(
      Math.min(receivable.totalAmount, receivable.remainingBalance + payment.amount),
    ),
    payments: receivable.payments.filter((entry) => entry.id !== paymentId),
  }
}

/** Puts a previously removed payment back (undo delete). */
export function reapplyReceivablePayment(receivable, payment) {
  if (!payment || receivable.payments.some((entry) => entry.id === payment.id)) {
    return receivable
  }
  return {
    ...receivable,
    remainingBalance: round2(Math.max(0, receivable.remainingBalance - payment.amount)),
    payments: [payment, ...receivable.payments],
  }
}

export function receivableDueInfo(receivable, today) {
  if (isReceivableSettled(receivable)) {
    return { tone: 'settled', days: null, label: 'Bayad na' }
  }
  if (!receivable.dueDate) {
    return { tone: 'open', days: null, label: 'Walang due date' }
  }
  return dueInfo(receivable.dueDate, today)
}

export function receivableChipLabel(receivable, today, short = false) {
  if (isReceivableSettled(receivable)) return 'Bayad na'
  if (!receivable.dueDate) return 'Walang due'
  const info = dueInfo(receivable.dueDate, today)
  if (short && info.tone === 'overdue') {
    return `Overdue · ${Math.abs(info.days)}d`
  }
  return info.label
}

/** Active records ordered by due date (open-ended last), then settled ones. */
export function sortReceivables(receivables) {
  const active = receivables
    .filter((receivable) => !isReceivableSettled(receivable))
    .sort((a, b) => {
      if (a.dueDate && b.dueDate) {
        const due = a.dueDate.localeCompare(b.dueDate)
        if (due !== 0) return due
      } else if (a.dueDate) {
        return -1
      } else if (b.dueDate) {
        return 1
      }
      return a.name.localeCompare(b.name)
    })
  const settled = receivables
    .filter((receivable) => isReceivableSettled(receivable))
    .sort((a, b) => a.name.localeCompare(b.name))
  return [...active, ...settled]
}

export function summarizeReceivables(receivables, today) {
  let totalAmount = 0
  let totalRemaining = 0
  let monthlyTotal = 0
  let monthlyCount = 0
  let settledCount = 0
  let overdueCount = 0
  let overdueAmount = 0

  for (const receivable of receivables) {
    totalAmount += receivable.totalAmount
    totalRemaining += receivable.remainingBalance
    if (isReceivableSettled(receivable)) {
      settledCount += 1
      continue
    }
    if (hasMonthlyPayment(receivable)) {
      monthlyCount += 1
      monthlyTotal += Math.min(receivable.monthlyPayment, receivable.remainingBalance)
    }
    if (receivable.dueDate && receivable.dueDate < today) {
      overdueCount += 1
      overdueAmount += receivable.remainingBalance
    }
  }

  totalAmount = round2(totalAmount)
  totalRemaining = round2(totalRemaining)
  const totalCollected = round2(Math.max(0, totalAmount - totalRemaining))
  const percentCollected =
    totalAmount > 0 ? clamp(Math.round((totalCollected / totalAmount) * 100), 0, 100) : 0

  return {
    totalAmount,
    totalRemaining,
    totalCollected,
    percentCollected,
    monthlyTotal: round2(monthlyTotal),
    monthlyCount,
    totalCount: receivables.length,
    activeCount: receivables.length - settledCount,
    settledCount,
    overdueCount,
    overdueAmount: round2(overdueAmount),
  }
}

/** Projects expected incoming payments into monthly buckets. */
export function buildReceivableForecast(receivables, today) {
  const buckets = new Map()
  const currentMonth = `${today.slice(0, 7)}-01`

  function addPayment(key, item) {
    if (!buckets.has(key)) {
      buckets.set(key, { key, total: 0, items: [], isCurrent: key === today.slice(0, 7) })
    }
    const bucket = buckets.get(key)
    bucket.total = round2(bucket.total + item.amount)
    bucket.items.push(item)
  }

  for (const receivable of receivables) {
    if (isReceivableSettled(receivable)) continue

    if (hasMonthlyPayment(receivable)) {
      const count = Math.min(receivablePaymentsLeft(receivable), MAX_FORECAST_PAYMENTS)
      const baseDate = receivable.dueDate
        ? receivable.dueDate < today
          ? today
          : receivable.dueDate
        : null
      let remaining = receivable.remainingBalance

      for (let index = 0; index < count; index += 1) {
        const date = baseDate
          ? advanceDueDate(
              baseDate,
              'monthly',
              index,
              Number(receivable.dueDate.slice(-2)),
            )
          : null
        const key = date ? date.slice(0, 7) : advanceDueDate(currentMonth, 'monthly', index).slice(0, 7)
        const amount = round2(Math.min(receivable.monthlyPayment, remaining))
        if (amount < 0.005) break
        addPayment(key, {
          receivableId: receivable.id,
          name: receivable.name,
          amount,
          date,
          isLast: index === count - 1 || amount >= remaining - 0.004,
        })
        remaining = round2(Math.max(0, remaining - amount))
      }
      continue
    }

    if (!receivable.dueDate) continue
    const date = receivable.dueDate < today ? today : receivable.dueDate
    addPayment(date.slice(0, 7), {
      receivableId: receivable.id,
      name: receivable.name,
      amount: receivable.remainingBalance,
      date,
      isLast: true,
    })
  }

  return [...buckets.values()]
    .sort((a, b) => a.key.localeCompare(b.key))
    .map((bucket) => ({
      ...bucket,
      items: bucket.items.sort(
        (a, b) =>
          (a.date ?? '').localeCompare(b.date ?? '') || a.name.localeCompare(b.name),
      ),
    }))
}

/** Demo "may utang sa akin" entries relative to today. */
export function createSampleReceivables(today) {
  return [
    {
      id: 'sample_recv_joy',
      name: 'Ate Joy',
      totalAmount: 3000,
      remainingBalance: 1500,
      frequency: 'monthly',
      monthlyPayment: 500,
      dueDate: addDays(today, 3),
      notes: 'Hulugan buwan-buwan. ₱1,500 na ang bayad.',
      createdAt: `${addDays(today, -24)}T08:00:00.000Z`,
      payments: [
        {
          id: 'sample_recv_joy_pay_1',
          amount: 1500,
          date: addDays(today, -12),
          note: 'First half via GCash',
        },
      ],
    },
    {
      id: 'sample_recv_mika',
      name: 'Mika · lunch group',
      totalAmount: 1200,
      remainingBalance: 1200,
      frequency: 'once',
      monthlyPayment: 0,
      dueDate: addDays(today, -2),
      notes: 'Share sa group lunch.',
      createdAt: `${addDays(today, -8)}T08:00:00.000Z`,
      payments: [],
    },
    {
      id: 'sample_recv_ben',
      name: 'Kuya Ben · office fund',
      totalAmount: 5000,
      remainingBalance: 0,
      frequency: 'once',
      monthlyPayment: 0,
      dueDate: null,
      notes: 'Bayad na nang buo.',
      createdAt: `${addDays(today, -20)}T08:00:00.000Z`,
      payments: [
        {
          id: 'sample_recv_ben_pay_1',
          amount: 5000,
          date: addDays(today, -5),
          note: 'Full payment',
        },
      ],
    },
    {
      id: 'sample_recv_ryan',
      name: 'Cousin Ryan',
      totalAmount: 800,
      remainingBalance: 800,
      frequency: 'once',
      monthlyPayment: 0,
      dueDate: null,
      notes: 'Walang deadline muna.',
      createdAt: `${addDays(today, -3)}T08:00:00.000Z`,
      payments: [],
    },
  ]
}
