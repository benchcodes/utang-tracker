import assert from 'node:assert/strict'
import test from 'node:test'
import { applyPayment, createDebt, normalizeDebts, reapplyPayment, undoPayment } from './debts.js'
import {
  createReceivable,
  createSampleReceivables,
  normalizeReceivables,
  recordReceivablePayment,
} from './receivables.js'
import {
  buildReceipt,
  makeReceiptNo,
  normalizeBalanceAfter,
  normalizeReceiptNo,
  paymentBalanceAfter,
  receiptToText,
} from './receipts.js'
import { createSampleDebts } from './sample.js'
import { createBackup, parseBackup } from './storage.js'

test('receipt numbers are deterministic, readable, and validate input', () => {
  const first = makeReceiptNo('utang', '2026-12-25', 'pay_abc')
  assert.match(first, /^UT-20261225-[2-9A-HJ-NP-Z]{4}$/)
  assert.equal(makeReceiptNo('utang', '2026-12-25', 'pay_abc'), first)
  assert.notEqual(makeReceiptNo('utang', '2026-12-25', 'pay_abd'), first)
  assert.match(makeReceiptNo('receive', '2026-12-25', 'pay_abc'), /^SA-20261225-[2-9A-HJ-NP-Z]{4}$/)

  assert.equal(normalizeReceiptNo('  ut-20261225-ab12 '), 'UT-20261225-AB12')
  assert.equal(normalizeReceiptNo('bad number!'), '')
  assert.equal(normalizeReceiptNo(null), '')

  assert.equal(normalizeBalanceAfter('4000', 5000), 4000)
  assert.equal(normalizeBalanceAfter(6000, 5000), 5000)
  assert.equal(normalizeBalanceAfter(-20, 5000), 0)
  assert.equal(normalizeBalanceAfter('nope', 5000), null)
  assert.equal(normalizeBalanceAfter('', 5000), null)
})

test('utang payments store receipt data and build a printable receipt', () => {
  const start = createDebt({
    name: 'SPayLater iPhone',
    type: 'spaylater',
    totalAmount: 5000,
    remainingBalance: 5000,
    monthlyPayment: 1000,
    frequency: 'monthly',
    nextDueDate: '2027-01-31',
    notes: '',
  })
  const first = applyPayment(start, { amount: 1000, date: '2027-01-31', note: 'GCash' })
  const firstPayment = first.payments[0]
  assert.match(firstPayment.receiptNo, /^UT-20270131-/)
  assert.equal(firstPayment.balanceAfter, 4000)

  const second = applyPayment(first, { amount: 4000, date: '2027-02-28' })
  const secondPayment = second.payments[0]
  assert.equal(secondPayment.balanceAfter, 0)

  const receipt = buildReceipt('utang', first, firstPayment.id, { category: 'SPayLater' })
  assert.equal(receipt.receiptNo, firstPayment.receiptNo)
  assert.equal(receipt.kind, 'utang')
  assert.equal(receipt.party, 'SPayLater iPhone')
  assert.equal(receipt.category, 'SPayLater')
  assert.equal(receipt.dateLabel, 'January 31, 2027')
  assert.equal(receipt.amountLabel, '₱1,000')
  assert.equal(receipt.balanceAfter, 4000)
  assert.equal(receipt.balanceAfterLabel, '₱4,000')
  assert.equal(receipt.paidToDate, 1000)
  assert.equal(receipt.paidToDateLabel, '₱1,000')
  assert.equal(receipt.paidInFull, false)

  const text = receiptToText(receipt)
  assert.match(text, /UTANG TRACKER — RESIBO/)
  assert.match(text, /Resibo Blg\.: UT-20270131-/)
  assert.match(text, /Uri: Bayad sa utang \(SPayLater\)/)
  assert.match(text, /Para sa: SPayLater iPhone/)
  assert.match(text, /Halagang binayad: ₱1,000/)
  assert.match(text, /Natitirang balanse: ₱4,000/)
  assert.match(text, /Total nang nabayaran: ₱1,000/)
  assert.match(text, /Status: Partial/)
  assert.match(text, /Tala: GCash/)

  const finalReceipt = buildReceipt('utang', second, secondPayment.id, { category: 'SPayLater' })
  assert.equal(finalReceipt.paidInFull, true)
  assert.equal(finalReceipt.balanceAfterLabel, '₱0')
  assert.equal(finalReceipt.paidToDateLabel, '₱5,000')
  assert.match(receiptToText(finalReceipt), /Status: Bayad na/)

  const undone = undoPayment(second, secondPayment.id)
  const restored = reapplyPayment(undone, secondPayment)
  assert.equal(restored.payments[0].receiptNo, secondPayment.receiptNo)
  assert.equal(restored.payments[0].balanceAfter, 0)

  const parsed = parseBackup(
    createBackup({ debts: [second], receivables: [], settings: { hideAmounts: false } }),
  )
  assert.equal(parsed.debts[0].payments[0].receiptNo, secondPayment.receiptNo)
  assert.equal(parsed.debts[0].payments[0].balanceAfter, 0)
  assert.equal(buildReceipt('utang', parsed.debts[0], secondPayment.id).paidInFull, true)
})

test('older utang payments get a derived balance and receipt number', () => {
  const legacy = {
    id: 'debt_legacy',
    name: 'Old utang',
    type: 'personal',
    totalAmount: 3000,
    remainingBalance: 1000,
    monthlyPayment: 1000,
    frequency: 'monthly',
    nextDueDate: '2027-03-01',
    anchorDay: 1,
    notes: '',
    createdAt: '2026-12-01T00:00:00.000Z',
    payments: [
      { id: 'pay_newer', amount: 1000, date: '2027-02-01', note: 'second', cyclesAdvanced: 1 },
      { id: 'pay_older', amount: 1000, date: '2027-01-01', note: 'first', cyclesAdvanced: 1 },
    ],
  }

  assert.equal(paymentBalanceAfter(legacy, 'pay_newer'), 1000)
  assert.equal(paymentBalanceAfter(legacy, 'pay_older'), 2000)
  assert.equal(paymentBalanceAfter(legacy, 'missing'), 1000)

  const receipt = buildReceipt('utang', legacy, 'pay_older')
  assert.equal(receipt.balanceAfter, 2000)
  assert.equal(receipt.balanceAfterLabel, '₱2,000')
  assert.equal(receipt.paidToDate, 1000)
  assert.equal(receipt.receiptNo, makeReceiptNo('utang', '2027-01-01', 'pay_older'))
  assert.equal(receipt.note, 'first')
  assert.equal(receipt.category, '')
  assert.equal(buildReceipt('utang', legacy, 'missing'), null)

  const sample = createSampleDebts('2026-12-25').find((debt) => debt.id === 'sample_spaylater')
  const latest = sample.payments[0]
  assert.equal(paymentBalanceAfter(sample, latest.id), sample.remainingBalance)
  assert.match(buildReceipt('utang', sample, latest.id).receiptNo, /^UT-/)

  const normalized = normalizeDebts([
    {
      ...legacy,
      payments: [
        { ...legacy.payments[0], receiptNo: 'bad number!', balanceAfter: 'nope' },
        legacy.payments[1],
      ],
    },
  ])[0]
  assert.equal(normalized.payments[0].receiptNo, undefined)
  assert.equal(normalized.payments[0].balanceAfter, undefined)
  assert.equal(paymentBalanceAfter(normalized, 'pay_newer'), 1000)
  assert.equal(paymentBalanceAfter(normalized, 'pay_older'), 2000)
})

test('sa akin payments store receipt data and fall back for legacy payments', () => {
  const start = createReceivable({
    name: 'Ate Joy',
    totalAmount: 3000,
    remainingBalance: 1500,
    frequency: 'monthly',
    monthlyPayment: 500,
    dueDate: '2027-01-05',
    notes: 'Lunch share',
  })

  const part = recordReceivablePayment(start, {
    amount: 500,
    date: '2026-12-19',
    note: 'GCash',
  })
  const payment = part.payments[0]
  assert.match(payment.receiptNo, /^SA-20261219-/)
  assert.equal(payment.balanceAfter, 1000)

  const receipt = buildReceipt('receive', part, payment.id)
  assert.equal(receipt.kind, 'receive')
  assert.equal(receipt.party, 'Ate Joy')
  assert.equal(receipt.dateLabel, 'December 19, 2026')
  assert.equal(receipt.amountLabel, '₱500')
  assert.equal(receipt.balanceAfter, 1000)
  assert.equal(receipt.balanceAfterLabel, '₱1,000')
  assert.equal(receipt.paidToDate, 2000)
  assert.equal(receipt.paidToDateLabel, '₱2,000')
  assert.equal(receipt.paidInFull, false)

  const text = receiptToText(receipt)
  assert.match(text, /Uri: Natanggap na bayad/)
  assert.match(text, /Mula kay: Ate Joy/)
  assert.match(text, /Halagang natanggap: ₱500/)
  assert.match(text, /Natitirang balanse: ₱1,000/)
  assert.match(text, /Total nang natanggap: ₱2,000/)
  assert.match(text, /Status: Partial/)
  assert.match(text, /Tala: GCash/)

  const settled = recordReceivablePayment(part, { amount: 1000, date: '2026-12-20' })
  const finalPayment = settled.payments[0]
  const finalReceipt = buildReceipt('receive', settled, finalPayment.id)
  assert.equal(finalReceipt.paidInFull, true)
  assert.equal(finalReceipt.balanceAfter, 0)
  assert.equal(finalReceipt.paidToDate, 3000)
  assert.match(receiptToText(finalReceipt), /Status: Bayad na/)

  const sample = createSampleReceivables('2026-12-25').find(
    (entry) => entry.id === 'sample_recv_joy',
  )
  const sampleReceipt = buildReceipt('receive', sample, sample.payments[0].id)
  assert.equal(sampleReceipt.balanceAfter, sample.remainingBalance)
  assert.match(sampleReceipt.receiptNo, /^SA-/)

  const normalized = normalizeReceivables([
    {
      ...settled,
      payments: [
        { ...finalPayment, receiptNo: ' sa-20261220-ab12 ', balanceAfter: 99999 },
        { id: 'legacy_pay', amount: 500, date: '2026-12-01', note: 'old' },
      ],
    },
  ])[0]
  assert.equal(normalized.payments[0].receiptNo, 'SA-20261220-AB12')
  assert.equal(normalized.payments[0].balanceAfter, 3000)
  assert.equal(normalized.payments[1].receiptNo, undefined)
  assert.equal(normalized.payments[1].balanceAfter, undefined)

  const legacyReceipt = buildReceipt('receive', normalized, 'legacy_pay')
  assert.equal(legacyReceipt.balanceAfter, 1000)
  assert.equal(legacyReceipt.receiptNo, makeReceiptNo('receive', '2026-12-01', 'legacy_pay'))
  assert.equal(buildReceipt('receive', normalized, 'missing'), null)
  assert.equal(buildReceipt('receive', null, 'legacy_pay'), null)
})
