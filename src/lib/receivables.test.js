import assert from 'node:assert/strict'
import test from 'node:test'
import { round2 } from './format.js'
import {
  createReceivable,
  createSampleReceivables,
  buildReceivableForecast,
  defaultReceivablePayment,
  editReceivable,
  hasMonthlyPayment,
  isReceivableSettled,
  normalizeReceivables,
  receivableChipLabel,
  receivableDueInfo,
  receivablePaymentsLeft,
  reapplyReceivablePayment,
  recordReceivablePayment,
  sortReceivables,
  summarizeReceivables,
  undoReceivablePayment,
  validateReceivableInput,
} from './receivables.js'
import { createSampleDebts } from './sample.js'
import {
  STORAGE_KEY,
  createBackup,
  loadState,
  normalizeState,
  parseBackup,
  saveState,
} from './storage.js'

const TODAY = '2026-12-20'

function receivable(overrides = {}) {
  return {
    ...createReceivable({
      name: 'Ate Joy',
      totalAmount: 3000,
      remainingBalance: 3000,
      dueDate: '2027-01-05',
      notes: 'Lunch share',
    }),
    id: 'recv_test',
    createdAt: '2026-12-01T08:00:00.000Z',
    payments: [],
    ...overrides,
  }
}

test('receivable forecasts group monthly and one-time amounts by expected month', () => {
  const monthly = receivable({
    id: 'recv_monthly',
    remainingBalance: 1200,
    monthlyPayment: 500,
    dueDate: '2027-01-10',
  })
  const overdue = receivable({
    id: 'recv_overdue',
    name: 'Mika',
    frequency: 'once',
    monthlyPayment: 0,
    remainingBalance: 300,
    dueDate: '2026-12-10',
  })
  const undated = receivable({
    id: 'recv_undated',
    name: 'Kuya Ben',
    remainingBalance: 600,
    monthlyPayment: 300,
    dueDate: null,
  })

  const forecast = buildReceivableForecast([monthly, overdue, undated], TODAY)

  assert.deepEqual(
    forecast.map((bucket) => [
      bucket.key,
      bucket.total,
      bucket.items.map((item) => [item.name, item.amount, item.date]),
    ]),
    [
      ['2026-12', 600, [['Kuya Ben', 300, null], ['Mika', 300, TODAY]]],
      ['2027-01', 800, [['Kuya Ben', 300, null], ['Ate Joy', 500, '2027-01-10']]],
      ['2027-02', 500, [['Ate Joy', 500, '2027-02-10']]],
      ['2027-03', 200, [['Ate Joy', 200, '2027-03-10']]],
    ],
  )
  assert.equal(forecast[3].items[0].isLast, true)
})

test('receivable validation accepts optional due dates and catches invalid input', () => {
  const errors = validateReceivableInput({
    name: ' ',
    totalAmount: 0,
    remainingBalance: -1,
    dueDate: 'bad-date',
  })
  assert.deepEqual(Object.keys(errors).sort(), [
    'dueDate',
    'name',
    'remainingBalance',
    'totalAmount',
  ])

  const over = validateReceivableInput({
    name: 'Mika',
    totalAmount: 1000,
    remainingBalance: 1500,
    dueDate: '',
  })
  assert.deepEqual(Object.keys(over), ['remainingBalance'])

  assert.deepEqual(
    validateReceivableInput({
      name: 'Mika',
      totalAmount: 1000,
      remainingBalance: 0,
      dueDate: '',
    }),
    {},
  )

  assert.deepEqual(
    validateReceivableInput({
      name: 'Mika',
      totalAmount: 1000,
      remainingBalance: 500,
      monthlyPayment: 250,
      dueDate: '',
    }),
    {},
  )
  assert.deepEqual(
    Object.keys(
      validateReceivableInput({
        name: 'Mika',
        totalAmount: 1000,
        remainingBalance: 500,
        monthlyPayment: -50,
        dueDate: '',
      }),
    ),
    ['monthlyPayment'],
  )
  assert.deepEqual(
    Object.keys(
      validateReceivableInput({
        name: 'Mika',
        totalAmount: 1000,
        remainingBalance: 500,
        monthlyPayment: Number.NaN,
        dueDate: '',
      }),
    ),
    ['monthlyPayment'],
  )

  const created = createReceivable({
    name: '  Mika · lunch group  ',
    totalAmount: 1200.129,
    remainingBalance: 1200.129,
    dueDate: '',
    notes: '  Share sa lunch  ',
  })
  assert.equal(created.name, 'Mika · lunch group')
  assert.equal(created.totalAmount, 1200.13)
  assert.equal(created.remainingBalance, 1200.13)
  assert.equal(created.monthlyPayment, 0)
  assert.equal(created.dueDate, null)
  assert.equal(created.notes, 'Share sa lunch')
  assert.deepEqual(created.payments, [])

  const monthly = createReceivable({
    name: 'Ate Joy',
    totalAmount: 3000,
    remainingBalance: 1500,
    frequency: 'monthly',
    monthlyPayment: '500.555',
    dueDate: '',
  })
  assert.equal(monthly.monthlyPayment, 500.56)
  assert.equal(hasMonthlyPayment(monthly), true)

  const oneTime = createReceivable({
    name: 'Kuya Ben',
    totalAmount: 5000,
    remainingBalance: 5000,
    frequency: 'once',
    monthlyPayment: 500,
    dueDate: '',
  })
  assert.equal(oneTime.frequency, 'once')
  assert.equal(oneTime.monthlyPayment, 0)

  const withPayment = {
    ...created,
    payments: [{ id: 'pay_1', amount: 200, date: '2026-12-10', note: '' }],
  }
  const edited = editReceivable(withPayment, {
    name: 'Mika',
    totalAmount: 1200,
    remainingBalance: 1000,
    monthlyPayment: 250,
    dueDate: '2026-12-30',
    notes: 'Updated',
  })
  assert.equal(edited.id, created.id)
  assert.equal(edited.name, 'Mika')
  assert.equal(edited.monthlyPayment, 250)
  assert.equal(edited.dueDate, '2026-12-30')
  assert.equal(edited.createdAt, created.createdAt)
  assert.deepEqual(edited.payments, withPayment.payments)

  const clearedMonthly = editReceivable(edited, {
    name: 'Mika',
    totalAmount: 1200,
    remainingBalance: 1000,
    monthlyPayment: 0,
    dueDate: '',
    notes: '',
  })
  assert.equal(clearedMonthly.monthlyPayment, 0)
  assert.equal(hasMonthlyPayment(clearedMonthly), false)
})

test('receivable monthly payments drive the default amount and payments left', () => {
  const noMonthly = receivable({ totalAmount: 3000, remainingBalance: 1500, monthlyPayment: 0 })
  assert.equal(hasMonthlyPayment(noMonthly), false)
  assert.equal(defaultReceivablePayment(noMonthly), 1500)
  assert.equal(receivablePaymentsLeft(noMonthly), 1)

  const monthly = receivable({ totalAmount: 3000, remainingBalance: 1500, monthlyPayment: 500 })
  assert.equal(hasMonthlyPayment(monthly), true)
  assert.equal(defaultReceivablePayment(monthly), 500)
  assert.equal(receivablePaymentsLeft(monthly), 3)

  const almostDone = receivable({ totalAmount: 3000, remainingBalance: 400, monthlyPayment: 500 })
  assert.equal(defaultReceivablePayment(almostDone), 400)
  assert.equal(receivablePaymentsLeft(almostDone), 1)

  const settled = receivable({ totalAmount: 3000, remainingBalance: 0, monthlyPayment: 500 })
  assert.equal(defaultReceivablePayment(settled), 0)
  assert.equal(receivablePaymentsLeft(settled), 0)

  const afterPayment = recordReceivablePayment(monthly, {
    amount: defaultReceivablePayment(monthly),
    date: '2026-12-20',
  })
  assert.equal(afterPayment.remainingBalance, 1000)
  assert.equal(afterPayment.monthlyPayment, 500)
  assert.equal(receivablePaymentsLeft(afterPayment), 2)
  assert.equal(defaultReceivablePayment(afterPayment), 500)
})

test('receivable due states and chip labels cover settled, open, and dated entries', () => {
  const open = receivable({ dueDate: null })
  assert.deepEqual(receivableDueInfo(open, TODAY), {
    tone: 'open',
    days: null,
    label: 'Walang due date',
  })
  assert.equal(receivableChipLabel(open, TODAY), 'Walang due')
  assert.equal(receivableChipLabel(open, TODAY, true), 'Walang due')

  const overdue = receivable({ dueDate: '2026-12-18' })
  assert.equal(receivableDueInfo(overdue, TODAY).tone, 'overdue')
  assert.equal(receivableChipLabel(overdue, TODAY), 'Overdue by 2 days')
  assert.equal(receivableChipLabel(overdue, TODAY, true), 'Overdue · 2d')

  const soon = receivable({ dueDate: '2026-12-25' })
  assert.equal(receivableDueInfo(soon, TODAY).tone, 'soon')
  assert.equal(receivableChipLabel(soon, TODAY), 'Due in 5 days')

  const settled = receivable({ remainingBalance: 0 })
  assert.equal(isReceivableSettled(settled), true)
  assert.deepEqual(receivableDueInfo(settled, TODAY), {
    tone: 'settled',
    days: null,
    label: 'Bayad na',
  })
  assert.equal(receivableChipLabel(settled, TODAY), 'Bayad na')
})

test('recording, undoing, and restoring receivable payments updates balances', () => {
  const start = receivable({ totalAmount: 3000, remainingBalance: 1500, dueDate: '2026-12-18' })

  const part = recordReceivablePayment(start, {
    amount: 500,
    date: '2026-12-19',
    note: '  GCash  ',
  })
  assert.equal(part.remainingBalance, 1000)
  assert.equal(part.payments.length, 1)
  assert.equal(part.payments[0].amount, 500)
  assert.equal(part.payments[0].note, 'GCash')
  assert.equal(start.remainingBalance, 1500)
  assert.equal(round2(part.totalAmount - part.remainingBalance), 2000)

  const settled = recordReceivablePayment(part, { amount: 1000, date: '2026-12-20' })
  assert.equal(settled.remainingBalance, 0)
  assert.equal(isReceivableSettled(settled), true)
  assert.equal(settled.payments.length, 2)
  assert.equal(settled.payments[0].amount, 1000)

  assert.throws(
    () => recordReceivablePayment(settled, { amount: 1, date: '2026-12-20' }),
    /Bayad na/,
  )
  assert.throws(
    () => recordReceivablePayment(start, { amount: 1501, date: '2026-12-20' }),
    /cannot be more/,
  )
  assert.throws(() => recordReceivablePayment(start, { amount: 0, date: '2026-12-20' }))
  assert.throws(
    () => recordReceivablePayment(start, { amount: 100, date: '12/20/2026' }),
    /invalid/,
  )

  const undone = undoReceivablePayment(settled, settled.payments[0].id)
  assert.equal(undone.remainingBalance, 1000)
  assert.equal(isReceivableSettled(undone), false)
  assert.equal(undone.payments.length, 1)
  assert.equal(undoReceivablePayment(start, 'missing').remainingBalance, 1500)

  const restored = reapplyReceivablePayment(undone, settled.payments[0])
  assert.equal(restored.remainingBalance, 0)
  assert.equal(restored.payments.length, 2)
  assert.equal(reapplyReceivablePayment(restored, settled.payments[0]).remainingBalance, 0)
})

test('sample receivables sort by due date and summarize amounts', () => {
  const receivables = createSampleReceivables(TODAY)
  const summary = summarizeReceivables(receivables, TODAY)

  assert.equal(summary.totalAmount, 10000)
  assert.equal(summary.totalRemaining, 3500)
  assert.equal(summary.totalCollected, 6500)
  assert.equal(summary.percentCollected, 65)
  assert.equal(summary.totalCount, 4)
  assert.equal(summary.activeCount, 3)
  assert.equal(summary.settledCount, 1)
  assert.equal(summary.overdueCount, 1)
  assert.equal(summary.overdueAmount, 1200)
  assert.equal(summary.monthlyTotal, 500)
  assert.equal(summary.monthlyCount, 1)

  const joy = receivables.find((entry) => entry.name === 'Ate Joy')
  assert.equal(joy.monthlyPayment, 500)
  assert.equal(joy.frequency, 'monthly')
  assert.equal(receivables.find((entry) => entry.name === 'Mika · lunch group').frequency, 'once')
  assert.equal(joy.notes, 'Hulugan buwan-buwan. ₱1,500 na ang bayad.')
  assert.ok(receivables.every((entry) => Number.isFinite(entry.monthlyPayment)))
  assert.ok(receivables.filter((entry) => entry.name !== 'Ate Joy').every((entry) => entry.monthlyPayment === 0))

  const sorted = sortReceivables(receivables)
  assert.deepEqual(
    sorted.map((entry) => entry.name),
    ['Mika · lunch group', 'Ate Joy', 'Cousin Ryan', 'Kuya Ben · office fund'],
  )
  assert.equal(isReceivableSettled(sorted.at(-1)), true)
})

test('receivable normalization drops invalid entries and repairs duplicates', () => {
  const good = receivable({
    id: 'dup',
    payments: [
      { amount: 500, date: '2026-12-01', note: 'ok' },
      { amount: 'x', date: '2026-12-01' },
      { amount: 100, date: 'bad' },
    ],
  })
  const result = normalizeReceivables([
    null,
    { name: '', totalAmount: 100 },
    { ...good, remainingBalance: 99999 },
    { ...good, id: 'dup', totalAmount: 4000, remainingBalance: 4000 },
    { ...good, id: 'bad-total', totalAmount: -5 },
    { ...good, id: 'bad-name', name: '   ' },
  ])

  assert.equal(result.length, 2)
  assert.equal(result[0].id, 'dup')
  assert.equal(result[0].remainingBalance, 3000)
  assert.equal(result[0].payments.length, 1)
  assert.notEqual(result[1].id, result[0].id)
  assert.equal(result[1].totalAmount, 4000)
  assert.equal(result[1].dueDate, '2027-01-05')
  assert.equal(result[1].notes, 'Lunch share')
  assert.equal(result[0].monthlyPayment, 0)
  assert.equal(result[1].monthlyPayment, 0)
  assert.equal(normalizeReceivables(null).length, 0)

  const monthlyNormalized = normalizeReceivables([
    { ...good, monthlyPayment: 750 },
    { ...good, id: 'bad-monthly', monthlyPayment: -100 },
    { ...good, id: 'text-monthly', monthlyPayment: 'not-a-number' },
  ])
  assert.equal(monthlyNormalized[0].monthlyPayment, 750)
  assert.equal(monthlyNormalized[1].monthlyPayment, 0)
  assert.equal(monthlyNormalized[2].monthlyPayment, 0)
})

test('backups include receivables and remain compatible with legacy files', () => {
  const debts = createSampleDebts(TODAY)
  const receivables = createSampleReceivables(TODAY)

  const raw = JSON.parse(createBackup({ debts, receivables, settings: { hideAmounts: true } }))
  assert.equal(raw.app, 'utang-tracker')
  assert.equal(raw.version, 2)
  assert.equal(raw.debts.length, 4)
  assert.equal(raw.receivables.length, 4)
  assert.equal(raw.settings.hideAmounts, true)

  const parsed = parseBackup(JSON.stringify(raw))
  assert.equal(parsed.debts.length, 4)
  assert.equal(parsed.receivables.length, 4)
  assert.equal(parsed.settings.hideAmounts, true)
  assert.equal(parsed.skipped, 0)
  assert.equal(
    parsed.receivables.find((entry) => entry.name === 'Ate Joy').monthlyPayment,
    500,
  )

  // Legacy v1 backups have no receivables array.
  const legacy = parseBackup(
    JSON.stringify({
      app: 'utang-tracker',
      version: 1,
      debts,
      settings: { hideAmounts: false },
    }),
  )
  assert.equal(legacy.debts.length, 4)
  assert.deepEqual(legacy.receivables, [])
  assert.equal(legacy.skipped, 0)

  // A plain JSON array still means a list of debts.
  const plain = parseBackup(JSON.stringify(debts))
  assert.equal(plain.debts.length, 4)
  assert.deepEqual(plain.receivables, [])

  // Receivables-only backups are accepted; all-invalid ones are rejected.
  const receivablesOnly = parseBackup(
    JSON.stringify({ app: 'utang-tracker', version: 2, debts: [], receivables }),
  )
  assert.equal(receivablesOnly.receivables.length, 4)
  assert.throws(() => parseBackup('{"receivables":[{"name":"x"}]}'), /Walang valid/)
  assert.throws(() => parseBackup('{"foo":1}'), /Hindi ito backup/)

  // State normalization and persistence add an empty list for old local data.
  const normalizedLegacy = normalizeState({ debts, settings: { hideAmounts: true } })
  assert.deepEqual(normalizedLegacy.receivables, [])
  assert.equal(normalizedLegacy.settings.hideAmounts, true)

  const memory = new Map()
  const storage = {
    getItem: (key) => memory.get(key) ?? null,
    setItem: (key, value) => memory.set(key, value),
  }
  assert.equal(saveState({ debts: [], receivables, settings: { hideAmounts: false } }, storage), true)
  assert.ok(memory.has(STORAGE_KEY))
  const loaded = loadState(storage)
  assert.equal(loaded.receivables.length, 4)
  assert.equal(loaded.receivables.find((entry) => entry.name === 'Ate Joy').monthlyPayment, 500)
  assert.equal(loaded.debts.length, 0)
  assert.deepEqual(loadState({ getItem: () => '{bad json' }).receivables, [])
})
