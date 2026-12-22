import assert from 'node:assert/strict'
import test from 'node:test'
import {
  addDays,
  addMonths,
  daysInMonth,
  diffDays,
  dueInfo,
  formatMonthKey,
  humanizeUntil,
  isISODate,
  monthKey,
  parseISODate,
  todayISO,
  toISODate,
} from './dates.js'
import { formatAmountInput, parseAmountInput, round2, sanitizeAmountInput } from './format.js'
import {
  MAX_PAYOFF_MONTHS,
  advanceDueDate,
  applyPayment,
  buildForecast,
  calculateEarningTargets,
  createDebt,
  defaultPaymentAmount,
  editDebt,
  getDebtStatus,
  isLongPayoff,
  isPaid,
  normalizeDebts,
  paymentsLeft,
  projectPayoff,
  reapplyPayment,
  summarizeBalancesByType,
  summarizeDebts,
  undoPayment,
  validateDebtInput,
} from './debts.js'
import { createSampleDebts } from './sample.js'
import { buildDueDatesIcs } from './calendar.js'
import { createBackup, parseBackup } from './storage.js'

const TODAY = '2026-12-20'

function debt(overrides = {}) {
  return {
    ...createDebt({
      name: 'SPayLater phone',
      type: 'spaylater',
      totalAmount: 10000,
      remainingBalance: 10000,
      monthlyPayment: 1000,
      frequency: 'monthly',
      nextDueDate: '2027-01-15',
      notes: '',
    }),
    id: 'debt_test',
    ...overrides,
  }
}

test('date helpers handle leap years, month-end anchors, and ISO validation', () => {
  assert.equal(daysInMonth(2028, 2), 29)
  assert.equal(addMonths('2026-01-31', 1, 31), '2026-02-28')
  assert.equal(addMonths('2026-01-31', 2, 31), '2026-03-31')
  assert.equal(addMonths('2028-01-31', 1, 31), '2028-02-29')
  assert.equal(addMonths('2026-12-31', 2, 31), '2027-02-28')
  assert.equal(addMonths('2026-12-31', -1, 31), '2026-11-30')
  assert.equal(addDays('2026-12-31', 1), '2027-01-01')
  assert.equal(diffDays('2026-12-20', '2027-01-05'), 16)
  assert.equal(isISODate('2026-02-29'), false)
  assert.equal(isISODate('2028-02-29'), true)
  assert.equal(isISODate('12/20/2026'), false)
  assert.deepEqual(parseISODate('2026-12-20'), { year: 2026, month: 12, day: 20 })
  assert.equal(todayISO(new Date(2026, 11, 20, 23, 59)), '2026-12-20')
  assert.equal(toISODate(2027, 1, 5), '2027-01-05')
  assert.equal(monthKey('2027-01-05'), '2027-01')
  assert.equal(formatMonthKey('2027-01'), 'January 2027')
  assert.equal(humanizeUntil('2026-12-20', '2027-01-10'), 'in under a month')
  assert.equal(humanizeUntil('2026-12-20', '2027-10-25'), 'in 10 months')
  assert.equal(humanizeUntil('2026-12-20', '2027-12-25'), 'in 1 year')
})

test('dueInfo reports overdue, today, soon, and upcoming states', () => {
  assert.equal(dueInfo('2026-12-18', TODAY).tone, 'overdue')
  assert.equal(dueInfo('2026-12-18', TODAY).label, 'Overdue by 2 days')
  assert.equal(dueInfo('2026-12-20', TODAY).label, 'Due today')
  assert.equal(dueInfo('2026-12-21', TODAY).label, 'Due tomorrow')
  assert.equal(dueInfo('2026-12-25', TODAY).label, 'Due in 5 days')
  assert.equal(dueInfo('2027-01-15', TODAY).label, 'Due Jan 15')
})

test('debt validation and creation normalize values', () => {
  const errors = validateDebtInput({
    name: ' ',
    totalAmount: 0,
    remainingBalance: -1,
    frequency: 'monthly',
    monthlyPayment: 0,
    nextDueDate: 'bad',
  })
  assert.deepEqual(Object.keys(errors).sort(), [
    'monthlyPayment',
    'name',
    'nextDueDate',
    'remainingBalance',
    'totalAmount',
  ])

  const moreErrors = validateDebtInput({
    name: 'Loan',
    totalAmount: 1000,
    remainingBalance: 1500,
    frequency: 'once',
    monthlyPayment: '',
    nextDueDate: '2027-01-15',
  })
  assert.match(moreErrors.remainingBalance, /cannot be more/)

  const created = createDebt({
    name: '  Sloan  ',
    type: 'sloan',
    totalAmount: 5000.129,
    remainingBalance: 3000,
    monthlyPayment: 500,
    frequency: 'monthly',
    nextDueDate: '2027-01-31',
    notes: '  test  ',
  })
  assert.equal(created.name, 'Sloan')
  assert.equal(created.totalAmount, 5000.13)
  assert.equal(created.anchorDay, 31)
  assert.equal(created.notes, 'test')
  assert.equal(isPaid(created), false)

  const edited = editDebt(created, {
    ...created,
    name: 'Sloan renamed',
    nextDueDate: '2027-02-15',
  })
  assert.equal(edited.id, created.id)
  assert.equal(edited.anchorDay, 15)
  assert.deepEqual(edited.payments, [])
})

test('applyPayment advances monthly due dates and undo restores the debt', () => {
  const start = debt({ totalAmount: 5000, remainingBalance: 5000, monthlyPayment: 1000, nextDueDate: '2027-01-31', anchorDay: 31 })

  const partial = applyPayment(start, { amount: 400, date: '2027-01-20', note: 'dagdag' })
  assert.equal(partial.remainingBalance, 4600)
  assert.equal(partial.nextDueDate, '2027-01-31')
  assert.equal(partial.payments[0].cyclesAdvanced, 0)

  const first = applyPayment(start, { amount: 1000, date: '2027-01-31' })
  assert.equal(first.remainingBalance, 4000)
  assert.equal(first.nextDueDate, '2027-02-28')
  assert.equal(first.payments[0].cyclesAdvanced, 1)
  assert.equal(paymentsLeft(first), 4)
  assert.equal(defaultPaymentAmount(first), 1000)

  // The anchor stays on the 31st, so March returns to the 31st.
  const second = applyPayment(first, { amount: 1000, date: '2027-02-28' })
  assert.equal(second.nextDueDate, '2027-03-31')

  // Overpaying within the balance covers the full installments it contains.
  const overpay = applyPayment(start, { amount: 2500, date: '2027-01-31' })
  assert.equal(overpay.remainingBalance, 2500)
  assert.equal(overpay.nextDueDate, '2027-03-31')
  assert.equal(overpay.payments[0].cyclesAdvanced, 2)

  const undone = undoPayment(overpay, overpay.payments[0].id)
  assert.equal(undone.remainingBalance, 5000)
  assert.equal(undone.nextDueDate, '2027-01-31')
  assert.equal(undone.payments.length, 0)

  const paidOff = applyPayment(second, { amount: 3000, date: '2027-03-01', note: 'full' })
  assert.equal(paidOff.remainingBalance, 0)
  assert.equal(isPaid(paidOff), true)
  assert.equal(paymentsLeft(paidOff), 0)
  assert.equal(getDebtStatus(paidOff, TODAY), 'paid')

  const restored = undoPayment(paidOff, paidOff.payments[0].id)
  assert.equal(restored.remainingBalance, 3000)
  assert.equal(isPaid(restored), false)
  assert.equal(restored.nextDueDate, '2027-03-31')

  assert.throws(() => applyPayment(start, { amount: 5001, date: TODAY }))
  assert.throws(() => applyPayment(start, { amount: 0, date: TODAY }))
  assert.throws(() => applyPayment(paidOff, { amount: 1, date: TODAY }))
})

test('weekly and biweekly schedules advance, project, forecast, and undo correctly', () => {
  const created = createDebt({
    name: 'Weekly loan',
    type: 'sloan',
    totalAmount: 4000,
    remainingBalance: 4000,
    monthlyPayment: 1000,
    frequency: 'weekly',
    nextDueDate: '2027-01-04',
    notes: '',
  })
  assert.equal(created.frequency, 'weekly')
  assert.equal(created.monthlyPayment, 1000)

  const weekly = debt({
    totalAmount: 4000,
    remainingBalance: 4000,
    monthlyPayment: 1000,
    frequency: 'weekly',
    nextDueDate: '2027-01-04',
  })
  assert.equal(advanceDueDate(weekly.nextDueDate, 'weekly', 3), '2027-01-25')
  assert.equal(projectPayoff(weekly, TODAY).finalDate, '2027-01-25')
  assert.deepEqual(
    buildForecast([weekly], TODAY).flatMap((bucket) => bucket.items.map((item) => item.date)),
    ['2027-01-04', '2027-01-11', '2027-01-18', '2027-01-25'],
  )

  const paidAhead = applyPayment(weekly, { amount: 2000, date: TODAY })
  assert.equal(paidAhead.nextDueDate, '2027-01-18')
  assert.equal(paidAhead.payments[0].cyclesAdvanced, 2)
  assert.equal(undoPayment(paidAhead, paidAhead.payments[0].id).nextDueDate, '2027-01-04')

  const biweekly = debt({
    totalAmount: 5000,
    remainingBalance: 5000,
    monthlyPayment: 1000,
    frequency: 'biweekly',
    nextDueDate: '2027-01-01',
  })
  assert.equal(advanceDueDate(biweekly.nextDueDate, 'biweekly', 4), '2027-02-26')
  assert.equal(projectPayoff(biweekly, TODAY).finalDate, '2027-02-26')
  const biweeklyPaid = applyPayment(biweekly, { amount: 1000, date: TODAY })
  const biweeklyUndone = undoPayment(biweeklyPaid, biweeklyPaid.payments[0].id)
  assert.equal(biweeklyUndone.nextDueDate, '2027-01-01')
  assert.equal(
    reapplyPayment(biweeklyUndone, biweeklyPaid.payments[0]).nextDueDate,
    '2027-01-15',
  )

  const summary = summarizeDebts(
    [{ ...weekly, totalAmount: 10000, remainingBalance: 10000 }, biweekly],
    TODAY,
  )
  assert.equal(summary.monthlyCommitment, 6500)
})

test('one-time debts stay on their single due date', () => {
  const bill = debt({
    name: 'Credit card',
    type: 'credit',
    totalAmount: 4200,
    remainingBalance: 4200,
    monthlyPayment: 0,
    frequency: 'once',
    nextDueDate: '2027-01-07',
    anchorDay: 7,
  })
  assert.equal(paymentsLeft(bill), 1)
  assert.equal(defaultPaymentAmount(bill), 4200)
  const plan = projectPayoff(bill, TODAY)
  assert.equal(plan.finalDate, '2027-01-07')

  const part = applyPayment(bill, { amount: 1200, date: TODAY })
  assert.equal(part.nextDueDate, '2027-01-07')
  assert.equal(part.remainingBalance, 3000)
  const paid = applyPayment(part, { amount: 3000, date: TODAY })
  assert.equal(isPaid(paid), true)
  assert.equal(undoPayment(paid, paid.payments[0].id).remainingBalance, 3000)
})

test('projection marks overdue debts as catch-up-today and finishes on schedule', () => {
  const overdue = debt({ remainingBalance: 3000, monthlyPayment: 1000, nextDueDate: '2026-12-15', anchorDay: 15 })
  assert.equal(getDebtStatus(overdue, TODAY), 'overdue')
  const plan = projectPayoff(overdue, '2027-01-20')
  assert.equal(plan.paymentsLeft, 3)
  assert.equal(plan.baseDate, '2027-01-20')
  assert.equal(plan.finalDate, '2027-03-15')

  const scheduled = debt({ remainingBalance: 3000, monthlyPayment: 1000, nextDueDate: '2027-01-15', anchorDay: 15 })
  const scheduledPlan = projectPayoff(scheduled, TODAY)
  assert.equal(scheduledPlan.baseDate, '2027-01-15')
  assert.equal(scheduledPlan.finalDate, '2027-03-15')
})

test('projection uses the first payment date to calculate the final installment date', () => {
  const installmentDebt = debt({
    totalAmount: 18000,
    remainingBalance: 18000,
    monthlyPayment: 2000,
    nextDueDate: '2027-01-11',
    anchorDay: 11,
  })
  const plan = projectPayoff(installmentDebt, TODAY)

  assert.equal(plan.paymentsLeft, 9)
  assert.equal(plan.finalDate, '2027-09-11')
})

test('sample data summary, payoff order, and forecast reconcile', () => {
  const debts = createSampleDebts(TODAY)
  const summary = summarizeDebts(debts, TODAY)

  assert.ok(debts.every((item) => Number.isFinite(new Date(item.createdAt).getTime())))
  assert.equal(summary.totalAmount, 73200)
  assert.equal(summary.totalRemaining, 54700)
  assert.equal(summary.totalPaid, 18500)
  assert.equal(summary.percentPaid, 25)
  assert.equal(summary.monthlyCommitment, 6000)
  assert.equal(summary.activeCount, 4)
  assert.equal(summary.paidCount, 0)
  assert.equal(summary.debtFreeDate, '2027-10-25')
  assert.equal(summary.countdown, 'in 10 months')
  assert.equal(summary.closestToDone.debt.type, 'credit')
  assert.equal(summary.overdueCount, 0)
  assert.deepEqual(
    summary.payoffOrder.map((item) => item.debt.type),
    ['credit', 'personal', 'sloan', 'spaylater'],
  )

  const forecast = buildForecast(debts, TODAY)
  assert.equal(forecast[0].key, '2026-12')
  assert.equal(forecast[0].isCurrent, true)
  assert.equal(forecast[0].total, 6000)
  assert.equal(forecast[1].key, '2027-01')
  assert.equal(forecast[1].total, 10200)
  const forecastTotal = round2(forecast.reduce((sum, bucket) => sum + bucket.total, 0))
  const itemTotal = round2(
    forecast.reduce((sum, bucket) => sum + bucket.items.reduce((inner, item) => inner + item.amount, 0), 0),
  )
  assert.equal(forecastTotal, 54700)
  assert.equal(itemTotal, 54700)
  assert.equal(forecast.at(-1).key, '2027-10')
})

test('overdue forecast catches up in the current month and summary flags it', () => {
  const overdue = debt({ remainingBalance: 2000, monthlyPayment: 1000, nextDueDate: '2026-12-10', anchorDay: 10 })
  const summary = summarizeDebts([overdue], TODAY)
  assert.equal(summary.overdueCount, 1)
  assert.equal(summary.overdueAmount, 1000)
  const forecast = buildForecast([overdue], TODAY)
  assert.equal(forecast[0].key, '2026-12')
  assert.equal(forecast[0].items[0].date, TODAY)
  assert.equal(forecast[0].total, 1000)
  assert.equal(forecast[0].items[0].isLast, false)
  assert.equal(forecast[1].total, 1000)
})

test('amount inputs understand thousands separators and k shorthand', () => {
  assert.equal(sanitizeAmountInput('1,500'), '1500')
  assert.equal(sanitizeAmountInput('1.500'), '1500')
  assert.equal(sanitizeAmountInput('1.500.000'), '1500000')
  assert.equal(sanitizeAmountInput('1,500.50'), '1500.50')
  assert.equal(sanitizeAmountInput('1.500,50'), '1500.50')
  assert.equal(sanitizeAmountInput('1.5k'), '1500')
  assert.equal(sanitizeAmountInput('5k'), '5000')
  assert.equal(sanitizeAmountInput('0.500'), '0.50')
  assert.equal(sanitizeAmountInput('₱1,500'), '1500')
  assert.equal(sanitizeAmountInput('abc'), '')
  assert.equal(parseAmountInput('1,500'), 1500)
  assert.equal(parseAmountInput('1.500'), 1500)
  assert.equal(parseAmountInput('1.5k'), 1500)
  assert.equal(parseAmountInput('₱1,500.50'), 1500.5)
  assert.equal(parseAmountInput('1.'), 1)
  assert.ok(Number.isNaN(parseAmountInput('abc')))
  assert.equal(formatAmountInput(1500), '1500')
})

test('validation flags installments that would take over 100 years', () => {
  const errors = validateDebtInput({
    name: 'Loan',
    totalAmount: 10000,
    remainingBalance: 10000,
    frequency: 'monthly',
    monthlyPayment: 1,
    nextDueDate: '2027-08-21',
  })
  assert.match(errors.monthlyPayment, /over 833 years/)

  const ok = validateDebtInput({
    name: 'Loan',
    totalAmount: 10000,
    remainingBalance: 10000,
    frequency: 'monthly',
    monthlyPayment: 10,
    nextDueDate: '2027-08-21',
  })
  assert.equal(ok.monthlyPayment, undefined)
  const weeklyTooSmall = validateDebtInput({
    name: 'Weekly loan',
    totalAmount: 10000,
    remainingBalance: 10000,
    frequency: 'weekly',
    monthlyPayment: 1,
    nextDueDate: '2027-08-21',
  })
  assert.match(weeklyTooSmall.monthlyPayment, /over \d+ years/)
  assert.equal(isLongPayoff({ done: false, paymentsLeft: MAX_PAYOFF_MONTHS + 1 }), true)
})

test('monthly due caps the final installment at the remaining balance', () => {
  const almostDone = debt({
    totalAmount: 5000,
    remainingBalance: 500,
    monthlyPayment: 1000,
  })
  const regular = debt({
    id: 'debt_regular',
    totalAmount: 5000,
    remainingBalance: 2000,
    monthlyPayment: 1000,
  })
  const summary = summarizeDebts([almostDone, regular], TODAY)
  assert.equal(summary.monthlyCommitment, 1500)
  assert.equal(summary.unrealisticCount, 0)

  const shortWeekly = debt({
    id: 'debt_short_weekly',
    remainingBalance: 500,
    monthlyPayment: 1000,
    frequency: 'weekly',
  })
  assert.equal(summarizeDebts([shortWeekly], TODAY).monthlyCommitment, 500)

  const tiny = debt({
    id: 'debt_tiny',
    totalAmount: 10000,
    remainingBalance: 10000,
    monthlyPayment: 1,
    nextDueDate: '2027-08-21',
  })
  assert.equal(summarizeDebts([tiny], TODAY).unrealisticCount, 1)
})

test('category totals sum remaining balances by debt type', () => {
  const debts = [
    debt({ type: 'spaylater', remainingBalance: 1200.25 }),
    debt({ id: 'spaylater-2', type: 'spaylater', remainingBalance: 800.5 }),
    debt({ id: 'sloan-1', type: 'sloan', remainingBalance: 3500 }),
    debt({ id: 'paid-card', type: 'credit', remainingBalance: 0 }),
  ]
  const totals = summarizeBalancesByType(debts)

  assert.equal(totals.get('spaylater'), 2000.75)
  assert.equal(totals.get('sloan'), 3500)
  assert.equal(totals.get('credit'), 0)
  assert.equal(totals.has('personal'), false)
})

test('earning targets distribute monthly due across 30 days', () => {
  assert.deepEqual(calculateEarningTargets(6000), { daily: 200, weekly: 1400 })
  assert.deepEqual(calculateEarningTargets(1001), { daily: 33.37, weekly: 233.57 })
  assert.deepEqual(calculateEarningTargets(0), { daily: 0, weekly: 0 })
})

test('normalization survives messy imports and drops invalid entries', () => {
  const good = debt({ totalAmount: 5000, remainingBalance: 2500, id: 'dup' })
  const debts = normalizeDebts([
    null,
    { name: '', totalAmount: 100 },
    { ...good, payments: [{ amount: 500, date: '2026-12-01', note: 'ok' }, { amount: 'x' }] },
    { ...good, totalAmount: 999, id: 'dup' },
    { ...good, id: 'bad-total', totalAmount: -5 },
  ])
  assert.equal(debts.length, 2)
  assert.notEqual(debts[0].id, debts[1].id)
  assert.equal(debts[0].payments.length, 1)
  assert.equal(debts[0].payments[0].cyclesAdvanced, 0)
  assert.equal(debts[1].type, 'spaylater')
})

test('backup round-trip and invalid backup errors', () => {
  const debts = createSampleDebts(TODAY)
  const backup = createBackup({ debts, settings: { hideAmounts: true } })
  const parsed = parseBackup(backup)
  assert.equal(parsed.debts.length, 4)
  assert.equal(parsed.settings.hideAmounts, true)
  assert.equal(parsed.skipped, 0)
  assert.equal(parseBackup(JSON.stringify(debts)).debts.length, 4)
  assert.throws(() => parseBackup('not json'), /Hindi mabasa/)
  assert.throws(() => parseBackup('{"foo":1}'), /Hindi ito backup/)
  assert.throws(() => parseBackup('{"debts":[{"name":"x"}]}'), /Walang valid/)
})

test('calendar export creates reminders for active debts and escapes text', () => {
  const debts = createSampleDebts(TODAY)
  debts[0] = { ...debts[0], name: 'Phone, case; at tsaka charger' }
  const { content, eventCount } = buildDueDatesIcs(debts, TODAY, { now: new Date('2026-12-20T00:00:00Z') })
  assert.equal(eventCount, 37)
  assert.equal((content.match(/BEGIN:VEVENT/g) || []).length, 37)
  assert.equal((content.match(/BEGIN:VALARM/g) || []).length, 37)
  assert.match(content, /TRIGGER:-P1D/)
  assert.match(content, /Phone\\, case\\; at tsaka charger/)
  assert.ok(content.endsWith('\r\n'))
  for (const line of content.split('\r\n')) {
    assert.ok(line.length <= 75, `ICS line too long: ${line.length}`)
  }

  const paid = applyPayment(debt({ remainingBalance: 1000, monthlyPayment: 1000 }), { amount: 1000, date: TODAY })
  assert.equal(buildDueDatesIcs([paid], TODAY).eventCount, 0)

  const overdue = debt({ remainingBalance: 2000, monthlyPayment: 1000, nextDueDate: '2026-12-10', anchorDay: 10 })
  const overdueIcs = buildDueDatesIcs([overdue], TODAY, { occurrences: 1 })
  assert.match(overdueIcs.content, /DTSTART;VALUE=DATE:20261220/)
})

test('calendar export includes recurring weekly and biweekly dates', () => {
  const weekly = debt({
    frequency: 'weekly',
    nextDueDate: '2027-01-04',
  })
  const biweekly = debt({
    id: 'biweekly-debt',
    frequency: 'biweekly',
    nextDueDate: '2027-01-01',
  })
  const { content, eventCount } = buildDueDatesIcs([weekly, biweekly], TODAY, {
    occurrences: 3,
  })
  assert.equal(eventCount, 6)
  assert.match(content, /DTSTART;VALUE=DATE:20270104/)
  assert.match(content, /DTSTART;VALUE=DATE:20270111/)
  assert.match(content, /DTSTART;VALUE=DATE:20270118/)
  assert.match(content, /DTSTART;VALUE=DATE:20270101/)
  assert.match(content, /DTSTART;VALUE=DATE:20270115/)
  assert.match(content, /DTSTART;VALUE=DATE:20270129/)
})

test('reapplyPayment restores a removed payment', () => {
  const start = debt({ totalAmount: 3000, remainingBalance: 3000, monthlyPayment: 1000, nextDueDate: '2027-01-31', anchorDay: 31 })
  const paid = applyPayment(start, { amount: 1000, date: '2027-01-31' })
  const payment = paid.payments[0]
  const removed = undoPayment(paid, payment.id)
  const restored = reapplyPayment(removed, payment)
  assert.equal(restored.remainingBalance, 2000)
  assert.equal(restored.nextDueDate, '2027-02-28')
  assert.equal(restored.payments.length, 1)
})
