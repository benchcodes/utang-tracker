import assert from 'node:assert/strict'
import test from 'node:test'
import { buildForecast, createDebt, summarizeDebts } from './debts.js'
import { round2 } from './format.js'
import { createSampleDebts } from './sample.js'
import { simulateExtraPayments } from './whatif.js'

const TODAY = '2026-12-20'

function sumForecast(forecast) {
  return round2(forecast.reduce((sum, bucket) => sum + bucket.total, 0))
}

test('what-if with no extra matches the base plan and forecast', () => {
  const debts = createSampleDebts(TODAY)
  const summary = summarizeDebts(debts, TODAY)
  const forecast = buildForecast(debts, TODAY)
  const sim = simulateExtraPayments(debts, TODAY, { monthlyExtra: 0, lumpSum: 0 })

  assert.equal(sim.hasExtra, false)
  assert.equal(sim.debtFreeDate, summary.debtFreeDate)
  assert.equal(sim.monthsSaved, 0)
  assert.equal(sim.daysSaved, 0)
  assert.equal(sim.extraTotal, 0)
  assert.deepEqual(
    sim.payoffOrder.map((item) => [item.debt.type, item.finalDate]),
    summary.payoffOrder.map((item) => [item.debt.type, item.projection.finalDate]),
  )
  assert.deepEqual(
    sim.forecast.map((bucket) => [bucket.key, bucket.total]),
    forecast.map((bucket) => [bucket.key, bucket.total]),
  )
  assert.equal(sumForecast(sim.forecast), summary.totalRemaining)
})

test('what-if lump sum clears the soonest payoff first and spills the rest over', () => {
  const debts = createSampleDebts(TODAY)
  const summary = summarizeDebts(debts, TODAY)
  const sim = simulateExtraPayments(debts, TODAY, { monthlyExtra: 0, lumpSum: 5000 })

  assert.equal(sim.hasExtra, true)
  assert.equal(sim.lumpSumApplied, 5000)
  assert.equal(sim.extraTotal, 5000)
  assert.equal(sim.debtFreeDate, summary.debtFreeDate)
  assert.equal(sim.monthsSaved, 0)

  const credit = sim.payoffOrder.find((item) => item.debt.type === 'credit')
  const personal = sim.payoffOrder.find((item) => item.debt.type === 'personal')
  assert.equal(credit.finalDate, TODAY)
  assert.equal(credit.extraApplied, 4200)
  assert.equal(credit.monthsEarlier, 1)
  assert.equal(personal.extraApplied, 800)
  assert.equal(personal.finalDate, '2027-03-22')

  assert.equal(sim.forecast[0].key, '2026-12')
  assert.equal(sim.forecast[0].total, 11000)
  assert.equal(
    sim.forecast[0].items.filter((item) => item.kind === 'lump').length,
    2,
  )
  assert.equal(sumForecast(sim.forecast), summary.totalRemaining)
})

test('what-if lump sum larger than the balance clears everything today', () => {
  const debts = createSampleDebts(TODAY)
  const summary = summarizeDebts(debts, TODAY)
  const sim = simulateExtraPayments(debts, TODAY, { monthlyExtra: 0, lumpSum: 100000 })

  assert.equal(sim.lumpSumApplied, summary.totalRemaining)
  assert.equal(sim.extraTotal, summary.totalRemaining)
  assert.equal(sim.debtFreeDate, TODAY)
  assert.equal(sim.isDebtFreeToday, true)
  assert.equal(sim.monthsSaved, 10)
  assert.ok(sim.daysSaved > 0)
  assert.ok(sim.payoffOrder.every((item) => item.finalDate === TODAY))
  assert.deepEqual(
    sim.payoffOrder.map((item) => item.debt.type),
    ['credit', 'personal', 'sloan', 'spaylater'],
  )
  assert.equal(sim.forecast.length, 1)
  assert.equal(sim.forecast[0].total, summary.totalRemaining)
  assert.equal(sim.forecast[0].items.every((item) => item.kind === 'lump'), true)
})

test('what-if monthly extra accelerates the plan and updates the forecast', () => {
  const debts = createSampleDebts(TODAY)
  const summary = summarizeDebts(debts, TODAY)
  const sim = simulateExtraPayments(debts, TODAY, { monthlyExtra: 1000, lumpSum: 0 })

  assert.equal(sim.hasExtra, true)
  assert.equal(sim.debtFreeDate, '2027-09-25')
  assert.equal(sim.monthsSaved, 1)
  assert.equal(sim.daysSaved, 30)
  assert.equal(sim.extraTotal, 9000)
  assert.equal(sumForecast(sim.forecast), summary.totalRemaining)
  assert.equal(sim.forecast[0].key, '2026-12')
  assert.equal(sim.forecast[0].total, 7000)
  assert.ok(sim.forecast[0].items.some((item) => item.kind === 'extra'))
  assert.ok(sim.payoffOrder.some((item) => item.monthsEarlier > 0))
  assert.ok(sim.payoffOrder.every((item) => item.finalDate <= item.baselineFinalDate))
})

test('what-if combines a lump sum and monthly extra', () => {
  const debts = createSampleDebts(TODAY)
  const sim = simulateExtraPayments(debts, TODAY, { monthlyExtra: 1000, lumpSum: 5000 })

  assert.equal(sim.debtFreeDate, '2027-09-25')
  assert.equal(sim.lumpSumApplied, 5000)
  assert.equal(sim.extraTotal, 14000)
  const sloan = sim.payoffOrder.find((item) => item.debt.type === 'sloan')
  assert.equal(sloan.finalDate, '2027-06-30')
  assert.equal(sloan.monthsEarlier, 2)
  assert.equal(sloan.extraApplied, 5000)
})

test('what-if handles a single monthly utang and ignores invalid inputs', () => {
  const loan = createDebt({
    name: 'Phone installment',
    type: 'spaylater',
    totalAmount: 4000,
    remainingBalance: 4000,
    monthlyPayment: 1000,
    frequency: 'monthly',
    nextDueDate: '2026-12-30',
    notes: '',
  })
  const base = summarizeDebts([loan], TODAY)
  assert.equal(base.debtFreeDate, '2027-03-30')

  const sim = simulateExtraPayments([loan], TODAY, { monthlyExtra: 1000, lumpSum: 0 })
  assert.equal(sim.debtFreeDate, '2027-01-30')
  assert.equal(sim.monthsSaved, 2)
  assert.equal(sim.extraTotal, 2000)
  assert.equal(sim.forecast[0].total, 2000)
  assert.equal(sim.forecast[1].total, 2000)

  const empty = simulateExtraPayments([loan], TODAY, { monthlyExtra: -50, lumpSum: 'nope' })
  assert.equal(empty.hasExtra, false)
  assert.equal(empty.debtFreeDate, base.debtFreeDate)
  assert.equal(empty.monthsSaved, 0)
  assert.equal(empty.forecast[0].total, 1000)
  assert.equal(empty.forecast[3].total, 1000)
})

test('what-if processes every weekly due date inside the same month', () => {
  const weekly = createDebt({
    name: 'Weekly loan',
    type: 'sloan',
    totalAmount: 4000,
    remainingBalance: 4000,
    monthlyPayment: 1000,
    frequency: 'weekly',
    nextDueDate: '2027-01-04',
    notes: '',
  })
  const base = summarizeDebts([weekly], TODAY)
  const sim = simulateExtraPayments([weekly], TODAY, { monthlyExtra: 0, lumpSum: 0 })

  assert.equal(base.debtFreeDate, '2027-01-25')
  assert.equal(sim.debtFreeDate, base.debtFreeDate)
  assert.equal(sim.forecast.length, 1)
  assert.equal(sim.forecast[0].total, 4000)
  assert.deepEqual(
    sim.forecast[0].items.map((item) => item.date),
    ['2027-01-04', '2027-01-11', '2027-01-18', '2027-01-25'],
  )
})

test('what-if keeps overdue catch-up and one-time schedules coherent', () => {
  const overdue = createDebt({
    name: 'Overdue Sloan',
    type: 'sloan',
    totalAmount: 5000,
    remainingBalance: 5000,
    monthlyPayment: 1000,
    frequency: 'monthly',
    nextDueDate: '2026-12-05',
    notes: '',
  })
  const once = createDebt({
    name: 'Card bill',
    type: 'credit',
    totalAmount: 2000,
    remainingBalance: 2000,
    monthlyPayment: 0,
    frequency: 'once',
    nextDueDate: '2027-02-15',
    notes: '',
  })
  const base = summarizeDebts([overdue, once], TODAY)
  assert.equal(base.debtFreeDate, '2027-04-05')

  const sim = simulateExtraPayments([overdue, once], TODAY, { monthlyExtra: 500, lumpSum: 1000 })
  assert.equal(sim.debtFreeDate, '2027-03-05')
  assert.equal(sim.monthsSaved, 1)
  const overdueItem = sim.payoffOrder.find((item) => item.debt.name === 'Overdue Sloan')
  const onceItem = sim.payoffOrder.find((item) => item.debt.name === 'Card bill')
  assert.equal(overdueItem.finalDate, '2027-03-05')
  assert.equal(onceItem.finalDate, '2027-01-15')
  assert.equal(sim.forecast[0].key, '2026-12')
  assert.equal(sim.forecast[0].total, 2500)
  assert.ok(sim.forecast[0].items.some((item) => item.kind === 'lump'))
  assert.ok(sim.forecast.at(-1).items.some((item) => item.isLast))
})

test('what-if with no active debts stays empty', () => {
  const sim = simulateExtraPayments([], TODAY, { monthlyExtra: 1000, lumpSum: 1000 })
  assert.equal(sim.debtFreeDate, null)
  assert.equal(sim.baselineDebtFreeDate, null)
  assert.equal(sim.payoffOrder.length, 0)
  assert.equal(sim.forecast.length, 0)
  assert.equal(sim.monthsSaved, 0)
  assert.equal(sim.extraTotal, 0)
  assert.equal(sim.hasExtra, true)
})
