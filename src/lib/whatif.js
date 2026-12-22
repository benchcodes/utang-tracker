import {
  daysInMonth,
  diffDays,
  humanizeUntil,
  monthKey,
  monthKeyToParts,
  parseISODate,
  toISODate,
} from './dates.js'
import {
  advanceDueDate,
  isPaid,
  isRecurringFrequency,
  projectPayoff,
  projectionBaseDate,
} from './debts.js'
import { clamp, round2 } from './format.js'

const EPSILON = 0.005
const MAX_MONTHS = 2400

function monthIndex(value) {
  const parts = monthKeyToParts(String(value).slice(0, 7))
  return parts ? parts.year * 12 + (parts.month - 1) : 0
}

function nextMonthKey(key) {
  const parts = monthKeyToParts(key)
  if (!parts) return key
  return parts.month === 12
    ? toISODate(parts.year + 1, 1, 1).slice(0, 7)
    : toISODate(parts.year, parts.month + 1, 1).slice(0, 7)
}

function createState(debt, today) {
  const baseDate = projectionBaseDate(debt, today)
  const baseline = projectPayoff(debt, today)
  return {
    debt,
    baseDate,
    nextDueDate: baseDate,
    anchorDay: debt.anchorDay ?? parseISODate(baseDate).day,
    remaining: debt.remainingBalance,
    monthlyPayment: debt.monthlyPayment,
    frequency: debt.frequency,
    baselineFinalDate: baseline.finalDate,
    baselinePaymentsLeft: baseline.paymentsLeft,
    finalDate: null,
    paidBy: null,
    extraApplied: 0,
    scheduledCount: 0,
    extraCount: 0,
  }
}

function projectState(state) {
  if (state.remaining < EPSILON) {
    return { finalDate: state.finalDate ?? state.baseDate, paymentsLeft: 0 }
  }
  if (!state.nextDueDate) {
    return { finalDate: state.finalDate ?? state.debt.nextDueDate, paymentsLeft: 0 }
  }
  if (state.frequency === 'once') {
    return { finalDate: state.nextDueDate, paymentsLeft: 1 }
  }
  const count = Math.max(1, Math.ceil((state.remaining - 0.004) / state.monthlyPayment))
  return {
    finalDate: advanceDueDate(
      state.nextDueDate,
      state.frequency,
      count - 1,
      state.anchorDay,
    ),
    paymentsLeft: count,
  }
}

function compareBase(a, b) {
  return (
    a.baselineFinalDate.localeCompare(b.baselineFinalDate) ||
    a.debt.nextDueDate.localeCompare(b.debt.nextDueDate) ||
    a.debt.name.localeCompare(b.debt.name) ||
    a.debt.id.localeCompare(b.debt.id)
  )
}

function compareSimulated(a, b) {
  const aDate = a.finalDate ?? a.baselineFinalDate
  const bDate = b.finalDate ?? b.baselineFinalDate
  return (
    aDate.localeCompare(bDate) ||
    a.baselineFinalDate.localeCompare(b.baselineFinalDate) ||
    a.debt.nextDueDate.localeCompare(b.debt.nextDueDate) ||
    a.debt.name.localeCompare(b.debt.name) ||
    a.debt.id.localeCompare(b.debt.id)
  )
}

function pickPriority(states) {
  let target = null
  let targetPlan = null
  for (const state of states) {
    if (state.remaining < EPSILON) continue
    const plan = projectState(state)
    if (!target) {
      target = state
      targetPlan = plan
      continue
    }
    const earlier =
      plan.finalDate.localeCompare(targetPlan.finalDate) ||
      state.nextDueDate.localeCompare(target.nextDueDate) ||
      state.debt.name.localeCompare(target.debt.name) ||
      state.debt.id.localeCompare(target.debt.id)
    if (earlier < 0) {
      target = state
      targetPlan = plan
    }
  }
  return target
}

function extraDateInMonth(state, key, today) {
  const parts = monthKeyToParts(key)
  if (!parts) return today
  const day = Math.min(state.anchorDay, daysInMonth(parts.year, parts.month))
  const date = toISODate(parts.year, parts.month, day)
  if (key === monthKey(today) && date < today) return today
  return date
}

function payState(state, budget, date, kind, events) {
  const amount = round2(Math.min(budget, state.remaining))
  if (amount < EPSILON) return 0
  state.remaining = round2(Math.max(0, state.remaining - amount))
  if (kind === 'extra' || kind === 'lump') {
    state.extraApplied = round2(state.extraApplied + amount)
    state.extraCount += 1
  } else {
    state.scheduledCount += 1
  }
  const cleared = state.remaining < EPSILON
  if (cleared) {
    state.remaining = 0
    state.finalDate = date
    state.paidBy = kind
  }
  events.push({
    debtId: state.debt.id,
    name: state.debt.name,
    type: state.debt.type,
    amount,
    date,
    isLast: cleared,
    kind,
  })
  return amount
}

/**
 * Simulates extra utang payments without changing the stored data.
 *
 * - The one-time lump sum is applied today to the utang that would finish
 *   soonest, spilling any leftover to the next one.
 * - The extra monthly amount is applied on top of regular installments each
 *   month, always to the utang that would finish soonest at that point.
 * - Regular installments keep their own due dates, and overdue balances still
 *   catch up today like the base projection.
 *
 * With both inputs at zero, dates and forecasts match the normal plan.
 * No interest, fees, or penalties are added.
 */
export function simulateExtraPayments(debts, today, options = {}) {
  const activeDebts = debts.filter((debt) => !isPaid(debt))
  const states = activeDebts.map((debt) => createState(debt, today))
  const baselineOrder = [...states].sort(compareBase)
  const baselineDebtFreeDate = baselineOrder.length
    ? baselineOrder.reduce(
        (latest, state) =>
          state.baselineFinalDate > latest ? state.baselineFinalDate : latest,
        baselineOrder[0].baselineFinalDate,
      )
    : null
  const totalRemaining = round2(
    states.reduce((sum, state) => sum + state.debt.remainingBalance, 0),
  )

  const monthlyExtra = round2(Math.max(0, Number(options.monthlyExtra) || 0))
  const requestedLump = round2(Math.max(0, Number(options.lumpSum) || 0))
  const lumpSumApplied = clamp(requestedLump, 0, totalRemaining)
  const hasExtra = monthlyExtra > 0 || lumpSumApplied > 0
  const events = []

  let lumpLeft = lumpSumApplied
  let lumpGuard = 0
  while (lumpLeft >= EPSILON && lumpGuard <= states.length + 1) {
    lumpGuard += 1
    const target = pickPriority(states)
    if (!target) break
    const paid = payState(target, lumpLeft, today, 'lump', events)
    if (paid < EPSILON) break
    lumpLeft = round2(lumpLeft - paid)
  }

  let cursor = monthKey(today)
  let monthGuard = 0
  while (states.some((state) => state.remaining >= EPSILON) && monthGuard < MAX_MONTHS) {
    monthGuard += 1
    for (const state of states) {
      while (
        state.remaining >= EPSILON &&
        state.nextDueDate &&
        monthKey(state.nextDueDate) === cursor
      ) {
        const dueDate = state.nextDueDate
        const installment =
          state.frequency === 'once'
            ? state.remaining
            : Math.min(state.monthlyPayment, state.remaining)
        const paid = payState(state, installment, dueDate, 'scheduled', events)
        if (paid < EPSILON) break
        if (state.remaining < EPSILON) {
          state.nextDueDate = null
        } else if (isRecurringFrequency(state.frequency)) {
          state.nextDueDate = advanceDueDate(dueDate, state.frequency, 1, state.anchorDay)
        } else {
          break
        }
      }
    }

    if (monthlyExtra >= EPSILON && states.some((state) => state.remaining >= EPSILON)) {
      let budget = monthlyExtra
      let spillGuard = 0
      while (budget >= EPSILON && spillGuard <= states.length + 1) {
        spillGuard += 1
        const target = pickPriority(states)
        if (!target) break
        const date = extraDateInMonth(target, cursor, today)
        const paid = payState(target, budget, date, 'extra', events)
        if (paid < EPSILON) break
        budget = round2(budget - paid)
      }
    }

    if (!states.some((state) => state.remaining >= EPSILON)) break
    cursor = nextMonthKey(cursor)
  }

  for (const state of states) {
    if (state.remaining >= EPSILON) {
      // Only reachable for schedules beyond the safety horizon.
      const fallback = projectState(state)
      state.finalDate = fallback.finalDate
    }
  }

  const simulatedOrder = [...states].sort(compareSimulated)
  const debtFreeDate = simulatedOrder.length
    ? simulatedOrder.reduce(
        (latest, state) =>
          (state.finalDate ?? state.baselineFinalDate) > latest
            ? state.finalDate ?? state.baselineFinalDate
            : latest,
        simulatedOrder[0].finalDate ?? simulatedOrder[0].baselineFinalDate,
      )
    : null

  const baselineRank = new Map(
    baselineOrder.map((state, index) => [state.debt.id, index + 1]),
  )
  const payoffOrder = simulatedOrder.map((state) => {
    const finalDate = state.finalDate ?? state.baselineFinalDate
    const monthsEarlier =
      finalDate < state.baselineFinalDate
        ? monthIndex(state.baselineFinalDate) - monthIndex(finalDate)
        : 0
    const daysEarlier =
      finalDate < state.baselineFinalDate
        ? Math.max(0, diffDays(finalDate, state.baselineFinalDate))
        : 0
    return {
      debt: state.debt,
      finalDate,
      baselineFinalDate: state.baselineFinalDate,
      monthsEarlier,
      daysEarlier,
      baselineRank: baselineRank.get(state.debt.id) ?? null,
      extraApplied: state.extraApplied,
      paidBy: state.paidBy,
    }
  })

  const monthsSaved =
    baselineDebtFreeDate && debtFreeDate && debtFreeDate < baselineDebtFreeDate
      ? monthIndex(baselineDebtFreeDate) - monthIndex(debtFreeDate)
      : 0
  const daysSaved =
    baselineDebtFreeDate && debtFreeDate
      ? Math.max(0, diffDays(debtFreeDate, baselineDebtFreeDate))
      : 0

  const buckets = new Map()
  for (const event of events) {
    if (event.amount < EPSILON) continue
    const key = monthKey(event.date)
    if (!buckets.has(key)) {
      buckets.set(key, {
        key,
        total: 0,
        items: [],
        isCurrent: key === monthKey(today),
      })
    }
    const bucket = buckets.get(key)
    bucket.total = round2(bucket.total + event.amount)
    bucket.items.push(event)
  }
  const forecast = [...buckets.values()]
    .sort((a, b) => a.key.localeCompare(b.key))
    .map((bucket) => ({
      ...bucket,
      items: bucket.items.sort(
        (a, b) =>
          a.date.localeCompare(b.date) ||
          a.name.localeCompare(b.name) ||
          a.kind.localeCompare(b.kind),
      ),
    }))

  const extraTotal = round2(
    states.reduce((sum, state) => sum + state.extraApplied, 0),
  )

  return {
    hasExtra,
    monthlyExtra,
    lumpSumApplied,
    totalRemaining,
    extraTotal,
    baselineDebtFreeDate,
    baselineCountdown: baselineDebtFreeDate
      ? humanizeUntil(today, baselineDebtFreeDate)
      : null,
    baselinePayoffOrder: baselineOrder.map((state) => ({
      debt: state.debt,
      finalDate: state.baselineFinalDate,
    })),
    debtFreeDate,
    countdown: debtFreeDate ? humanizeUntil(today, debtFreeDate) : null,
    isDebtFreeToday: Boolean(debtFreeDate && debtFreeDate <= today),
    monthsSaved,
    daysSaved,
    payoffOrder,
    forecast,
  }
}
