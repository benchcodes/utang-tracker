import {
  addDays,
  addMonths,
  dueInfo,
  diffDays,
  humanizeUntil,
  isISODate,
  monthKey,
  parseISODate,
} from './dates.js'
import { clamp, round2 } from './format.js'
import { makeReceiptNo, normalizeBalanceAfter, normalizeReceiptNo } from './receipts.js'

export const DEBT_TYPES = [
  { id: 'spaylater', label: 'SPayLater', icon: 'bag', description: 'Shopee installments' },
  { id: 'sloan', label: 'Sloan', icon: 'banknote', description: 'Cash loan' },
  { id: 'personal', label: 'Personal', icon: 'users', description: 'Utang sa tao' },
  { id: 'credit', label: 'Credit card', icon: 'card', description: 'Card installment' },
  { id: 'other', label: 'Other', icon: 'more', description: 'Bills o iba pa' },
]

export const DEBT_TYPE_MAP = Object.fromEntries(DEBT_TYPES.map((type) => [type.id, type]))

export const MAX_PAYOFF_MONTHS = 1200

export function isLongPayoff(plan) {
  return Boolean(
    plan &&
      !plan.done &&
      (plan.monthsLeft ?? plan.paymentsLeft) > MAX_PAYOFF_MONTHS,
  )
}

export function isRecurringFrequency(frequency) {
  return frequency !== 'once'
}

export function calculateEarningTargets(monthlyDue) {
  const amount = round2(monthlyDue)
  if (amount <= 0) return { daily: 0, weekly: 0 }
  return {
    daily: round2(amount / 30),
    weekly: round2((amount * 7) / 30),
  }
}

export function paymentFrequencyLabel(frequency) {
  if (frequency === 'weekly') return 'Weekly'
  if (frequency === 'biweekly') return 'Every 2 weeks'
  if (frequency === 'once') return 'One-time'
  return 'Monthly'
}

export function advanceDueDate(date, frequency, cycles = 1, anchorDay) {
  if (frequency === 'weekly') return addDays(date, cycles * 7)
  if (frequency === 'biweekly') return addDays(date, cycles * 14)
  if (frequency === 'once') return date
  return addMonths(date, cycles, anchorDay)
}

function monthsPerCycle(frequency) {
  if (frequency === 'weekly') return 7 / 30.4375
  if (frequency === 'biweekly') return 14 / 30.4375
  return 1
}

export function getType(typeId) {
  return DEBT_TYPE_MAP[typeId] ?? DEBT_TYPE_MAP.other
}

export function makeId(prefix = 'debt') {
  const uuid = globalThis.crypto?.randomUUID?.()
  if (uuid) return `${prefix}_${uuid}`
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`
}

function cleanText(value, maxLength) {
  return String(value ?? '').trim().slice(0, maxLength)
}

export function isPaid(debt) {
  return debt.remainingBalance < 0.005
}

export function defaultPaymentAmount(debt) {
  if (isPaid(debt)) return 0
  if (debt.frequency === 'once') return debt.remainingBalance
  return round2(Math.min(debt.monthlyPayment, debt.remainingBalance))
}

export function validateDebtInput(input) {
  const errors = {}
  const name = cleanText(input.name, 60)
  if (!name) errors.name = 'Enter a name for this utang, e.g. SPayLater iPhone.'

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

  if (isRecurringFrequency(input.frequency ?? 'monthly')) {
    const installment = Number(input.monthlyPayment)
    if (!Number.isFinite(installment) || installment <= 0) {
      errors.monthlyPayment = 'Enter the installment amount.'
    } else if (Number.isFinite(remaining) && remaining > 0) {
      const count = Math.ceil((remaining - 0.004) / installment)
      const months = Math.max(0, count - 1) * monthsPerCycle(input.frequency ?? 'monthly')
      if (months > MAX_PAYOFF_MONTHS) {
        const years = Math.floor(months / 12)
        errors.monthlyPayment = `That schedule would take over ${years} years to finish. Check the installment amount.`
      }
    }
  }

  if (!isISODate(input.nextDueDate)) {
    errors.nextDueDate = 'Choose the next due date.'
  }

  return errors
}

/** Builds a new debt record from already-validated values. */
export function createDebt(input) {
  const frequency = ['once', 'weekly', 'biweekly'].includes(input.frequency)
    ? input.frequency
    : 'monthly'
  const totalAmount = round2(input.totalAmount)
  const remainingBalance = clamp(round2(input.remainingBalance ?? totalAmount), 0, totalAmount)
  const { nextDueDate } = input
  return {
    id: makeId('debt'),
    name: cleanText(input.name, 60),
    type: DEBT_TYPE_MAP[input.type] ? input.type : 'other',
    totalAmount,
    remainingBalance,
    monthlyPayment: isRecurringFrequency(frequency) ? round2(input.monthlyPayment) : 0,
    frequency,
    nextDueDate,
    anchorDay: parseISODate(nextDueDate).day,
    notes: cleanText(input.notes, 240),
    createdAt: new Date().toISOString(),
    payments: [],
  }
}

/** Applies edits from the debt form, keeping payment history intact. */
export function editDebt(existing, input) {
  const frequency = ['once', 'weekly', 'biweekly'].includes(input.frequency)
    ? input.frequency
    : 'monthly'
  const totalAmount = round2(input.totalAmount)
  const remainingBalance = clamp(round2(input.remainingBalance ?? totalAmount), 0, totalAmount)
  const dueChanged = input.nextDueDate !== existing.nextDueDate
  return {
    ...existing,
    name: cleanText(input.name, 60),
    type: DEBT_TYPE_MAP[input.type] ? input.type : 'other',
    totalAmount,
    remainingBalance,
    monthlyPayment: isRecurringFrequency(frequency) ? round2(input.monthlyPayment) : 0,
    frequency,
    nextDueDate: input.nextDueDate,
    anchorDay: dueChanged ? parseISODate(input.nextDueDate).day : existing.anchorDay ?? parseISODate(input.nextDueDate).day,
    notes: cleanText(input.notes, 240),
  }
}

function normalizePayment(raw, totalAmount = 0) {
  if (!raw || typeof raw !== 'object') return null
  const amount = round2(raw.amount)
  if (!Number.isFinite(amount) || amount <= 0) return null
  if (!isISODate(raw.date)) return null
  const cycles = Number.isInteger(raw.cyclesAdvanced) && raw.cyclesAdvanced >= 0 ? raw.cyclesAdvanced : 0
  const receiptNo = normalizeReceiptNo(raw.receiptNo)
  const balanceAfter = normalizeBalanceAfter(raw.balanceAfter, totalAmount)
  return {
    id: typeof raw.id === 'string' && raw.id.trim() ? raw.id.trim().slice(0, 80) : makeId('pay'),
    ...(receiptNo ? { receiptNo } : {}),
    amount,
    date: raw.date,
    note: cleanText(raw.note, 160),
    cyclesAdvanced: cycles,
    ...(balanceAfter === null ? {} : { balanceAfter }),
  }
}

/** Sanitizes a debt loaded from localStorage or an imported backup. */
export function normalizeDebt(raw) {
  if (!raw || typeof raw !== 'object') return null
  const name = cleanText(raw.name, 60)
  if (!name) return null

  const totalAmount = round2(raw.totalAmount)
  if (!Number.isFinite(totalAmount) || totalAmount <= 0) return null
  if (!isISODate(raw.nextDueDate)) return null

  const frequency = ['once', 'weekly', 'biweekly'].includes(raw.frequency)
    ? raw.frequency
    : 'monthly'
  let monthlyPayment = round2(raw.monthlyPayment)
  if (
    isRecurringFrequency(frequency) &&
    (!Number.isFinite(monthlyPayment) || monthlyPayment <= 0)
  ) {
    monthlyPayment = totalAmount
  }
  if (frequency === 'once') monthlyPayment = 0

  const rawRemaining = raw.remainingBalance === undefined ? totalAmount : round2(raw.remainingBalance)
  const remainingBalance = clamp(Number.isFinite(rawRemaining) ? rawRemaining : totalAmount, 0, totalAmount)

  const payments = Array.isArray(raw.payments)
    ? raw.payments.map((entry) => normalizePayment(entry, totalAmount)).filter(Boolean).slice(0, 500)
    : []

  const createdAt =
    typeof raw.createdAt === 'string' && Number.isFinite(new Date(raw.createdAt).getTime())
      ? raw.createdAt
      : new Date().toISOString()

  return {
    id: typeof raw.id === 'string' && raw.id.trim() ? raw.id.trim().slice(0, 80) : makeId('debt'),
    name,
    type: DEBT_TYPE_MAP[raw.type] ? raw.type : 'other',
    totalAmount,
    remainingBalance,
    monthlyPayment,
    frequency,
    nextDueDate: raw.nextDueDate,
    anchorDay:
      Number.isInteger(raw.anchorDay) && raw.anchorDay >= 1 && raw.anchorDay <= 31
        ? raw.anchorDay
        : parseISODate(raw.nextDueDate).day,
    notes: cleanText(raw.notes, 240),
    createdAt,
    payments,
  }
}

export function normalizeDebts(rawList) {
  if (!Array.isArray(rawList)) return []
  const seen = new Set()
  const result = []
  for (const raw of rawList) {
    const debt = normalizeDebt(raw)
    if (!debt) continue
    if (seen.has(debt.id)) debt.id = makeId('debt')
    seen.add(debt.id)
    result.push(debt)
  }
  return result
}

export function getDebtStatus(debt, today) {
  if (isPaid(debt)) return 'paid'
  return dueInfo(debt.nextDueDate, today).tone
}

/** Active debts ordered by urgency, followed by paid-off debts. */
export function sortDebts(debts, today) {
  const active = debts.filter((debt) => !isPaid(debt, today)).sort((a, b) => {
    const due = a.nextDueDate.localeCompare(b.nextDueDate)
    if (due !== 0) return due
    return a.name.localeCompare(b.name)
  })
  const paid = debts
    .filter((debt) => isPaid(debt))
    .sort((a, b) => a.name.localeCompare(b.name))
  return [...active, ...paid]
}

export function paymentsLeft(debt) {
  if (isPaid(debt)) return 0
  if (debt.frequency === 'once') return 1
  return Math.max(1, Math.ceil((debt.remainingBalance - 0.004) / debt.monthlyPayment))
}

export function projectionBaseDate(debt, today) {
  return debt.nextDueDate < today ? today : debt.nextDueDate
}

/**
 * Projects when a debt will be finished if the user catches up today (when
 * overdue) and then pays the installment on every due date.
 */
export function projectPayoff(debt, today) {
  if (isPaid(debt)) {
    return { done: true, paymentsLeft: 0, monthsLeft: 0, baseDate: null, finalDate: null }
  }
  const count = paymentsLeft(debt)
  const baseDate = projectionBaseDate(debt, today)
  const finalDate =
    debt.frequency === 'once'
      ? baseDate
      : advanceDueDate(
          baseDate,
          debt.frequency,
          count - 1,
          debt.anchorDay ?? parseISODate(baseDate).day,
        )
  const monthsLeft =
    debt.frequency === 'once' ? 0 : diffDays(baseDate, finalDate) / 30.4375
  return { done: false, paymentsLeft: count, monthsLeft, baseDate, finalDate }
}

/**
 * Records a payment and advances the due date by the installments it covers.
 * Returns a new debt object; the original is left untouched.
 */
export function applyPayment(debt, { amount, date, note = '' }) {
  const value = round2(amount)
  if (!Number.isFinite(value) || value <= 0) {
    throw new RangeError('Payment amount must be greater than zero.')
  }
  if (isPaid(debt)) throw new Error('This utang is already paid off.')
  if (value > debt.remainingBalance + 0.004) {
    throw new RangeError('Payment cannot be more than the remaining balance.')
  }
  if (!isISODate(date)) throw new RangeError('Payment date is invalid.')

  const before = debt.remainingBalance
  const paid = round2(Math.min(value, before))
  const newRemaining = round2(Math.max(0, before - paid))
  let cycles = 0
  let nextDueDate = debt.nextDueDate

  if (isRecurringFrequency(debt.frequency) && debt.monthlyPayment > 0) {
    const installment = debt.monthlyPayment
    const totalNeeded = paymentsLeft(debt)
    if (newRemaining < 0.005) {
      cycles = totalNeeded
    } else if (paid + 0.004 >= installment) {
      cycles = Math.min(totalNeeded - 1, Math.max(1, Math.floor((paid + 0.004) / installment)))
    }
    if (cycles > 0) {
      nextDueDate = advanceDueDate(
        nextDueDate,
        debt.frequency,
        cycles,
        debt.anchorDay ?? parseISODate(nextDueDate).day,
      )
    }
  }

  const paymentId = makeId('pay')
  const payment = {
    id: paymentId,
    receiptNo: makeReceiptNo('utang', date, paymentId),
    amount: paid,
    date,
    note: cleanText(note, 160),
    cyclesAdvanced: cycles,
    balanceAfter: newRemaining,
  }

  return {
    ...debt,
    remainingBalance: newRemaining,
    nextDueDate,
    payments: [payment, ...debt.payments],
  }
}

/** Reverses a logged payment (used for delete and undo). */
export function undoPayment(debt, paymentId) {
  const payment = debt.payments.find((entry) => entry.id === paymentId)
  if (!payment) return debt

  const newRemaining = round2(Math.min(debt.totalAmount, debt.remainingBalance + payment.amount))
  const anchorDay = debt.anchorDay ?? parseISODate(debt.nextDueDate).day
  const nextDueDate =
    isRecurringFrequency(debt.frequency) && payment.cyclesAdvanced > 0
      ? advanceDueDate(debt.nextDueDate, debt.frequency, -payment.cyclesAdvanced, anchorDay)
      : debt.nextDueDate

  return {
    ...debt,
    remainingBalance: newRemaining,
    nextDueDate,
    payments: debt.payments.filter((entry) => entry.id !== paymentId),
  }
}

/** Puts a previously removed payment back (undo delete). */
export function reapplyPayment(debt, payment) {
  if (!payment || debt.payments.some((entry) => entry.id === payment.id)) return debt
  const newRemaining = round2(Math.max(0, debt.remainingBalance - payment.amount))
  const anchorDay = debt.anchorDay ?? parseISODate(debt.nextDueDate).day
  const nextDueDate =
    isRecurringFrequency(debt.frequency) && payment.cyclesAdvanced > 0
      ? advanceDueDate(debt.nextDueDate, debt.frequency, payment.cyclesAdvanced, anchorDay)
      : debt.nextDueDate
  return {
    ...debt,
    remainingBalance: newRemaining,
    nextDueDate,
    payments: [payment, ...debt.payments],
  }
}

export function summarizeDebts(debts, today) {
  let totalAmount = 0
  let totalRemaining = 0
  let monthlyCommitment = 0
  let paidCount = 0
  let unrealisticCount = 0
  const activeItems = []

  for (const debt of debts) {
    totalAmount += debt.totalAmount
    totalRemaining += debt.remainingBalance
    if (isPaid(debt)) {
      paidCount += 1
      continue
    }
    if (isRecurringFrequency(debt.frequency)) {
      const paymentsPerYear =
        debt.frequency === 'weekly' ? 52 : debt.frequency === 'biweekly' ? 26 : 12
      monthlyCommitment += Math.min(
        debt.remainingBalance,
        debt.monthlyPayment * (paymentsPerYear / 12),
      )
    }
    const projection = projectPayoff(debt, today)
    if (isLongPayoff(projection)) unrealisticCount += 1
    activeItems.push({ debt, projection })
  }

  totalAmount = round2(totalAmount)
  totalRemaining = round2(totalRemaining)
  const totalPaid = round2(Math.max(0, totalAmount - totalRemaining))
  const percentPaid = totalAmount > 0 ? clamp(Math.round((totalPaid / totalAmount) * 100), 0, 100) : 0

  activeItems.sort((a, b) => {
    const due = a.debt.nextDueDate.localeCompare(b.debt.nextDueDate)
    return due !== 0 ? due : a.debt.name.localeCompare(b.debt.name)
  })

  const overdueItems = activeItems.filter((item) => item.debt.nextDueDate < today)
  const overdueAmount = round2(
    overdueItems.reduce((sum, item) => sum + defaultPaymentAmount(item.debt), 0),
  )

  const byPayoff = [...activeItems].sort((a, b) => {
    const done = a.projection.finalDate.localeCompare(b.projection.finalDate)
    if (done !== 0) return done
    return a.debt.nextDueDate.localeCompare(b.debt.nextDueDate)
  })

  const closestToDone = byPayoff[0] ?? null
  const debtFreeDate = byPayoff.length
    ? byPayoff.reduce((latest, item) =>
        item.projection.finalDate > latest.projection.finalDate ? item : latest,
      ).projection.finalDate
    : null

  return {
    totalAmount,
    totalRemaining,
    totalPaid,
    percentPaid,
    monthlyCommitment: round2(monthlyCommitment),
    activeCount: activeItems.length,
    paidCount,
    unrealisticCount,
    debtFreeDate,
    countdown: debtFreeDate ? humanizeUntil(today, debtFreeDate) : null,
    closestToDone,
    overdueCount: overdueItems.length,
    overdueAmount,
    activeItems,
    payoffOrder: byPayoff,
  }
}

export function summarizeBalancesByType(debts) {
  const balances = new Map()
  for (const debt of debts) {
    balances.set(debt.type, (balances.get(debt.type) ?? 0) + debt.remainingBalance)
  }
  for (const [type, balance] of balances) {
    balances.set(type, round2(balance))
  }
  return balances
}

/**
 * Simulates each remaining installment into calendar-month buckets for the
 * payoff plan. Overdue debts put their catch-up payment in the current month.
 */
export function buildForecast(debts, today) {
  const buckets = new Map()

  for (const debt of debts) {
    if (isPaid(debt)) continue
    const plan = projectPayoff(debt, today)
    const anchorDay = debt.anchorDay ?? parseISODate(plan.baseDate).day
    let remaining = debt.remainingBalance

    for (let index = 0; index < plan.paymentsLeft; index += 1) {
      const amount =
        debt.frequency === 'once'
          ? remaining
          : round2(Math.min(debt.monthlyPayment, remaining))
      if (amount < 0.005) break

      const date =
        debt.frequency === 'once' || index === 0
          ? plan.baseDate
          : advanceDueDate(plan.baseDate, debt.frequency, index, anchorDay)

      const key = monthKey(date)
      if (!buckets.has(key)) {
        buckets.set(key, { key, total: 0, items: [], isCurrent: key === monthKey(today) })
      }
      const bucket = buckets.get(key)
      bucket.total = round2(bucket.total + amount)
      bucket.items.push({
        debtId: debt.id,
        name: debt.name,
        type: debt.type,
        amount,
        date,
        isLast: index === plan.paymentsLeft - 1,
      })
      remaining = round2(Math.max(0, remaining - amount))
    }
  }

  return [...buckets.values()]
    .sort((a, b) => a.key.localeCompare(b.key))
    .map((bucket) => ({
      ...bucket,
      items: bucket.items.sort(
        (a, b) => a.date.localeCompare(b.date) || a.name.localeCompare(b.name),
      ),
    }))
}
