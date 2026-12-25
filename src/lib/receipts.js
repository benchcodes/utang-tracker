import { formatLongDate } from './dates.js'
import { clamp, formatMoney, round2 } from './format.js'

const RECEIPT_PREFIX = { utang: 'UT', receive: 'SA' }
const CODE_ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ'
const RECEIPT_NO_PATTERN = /^[A-Z0-9][A-Z0-9-]{5,39}$/

function receiptCode(seed) {
  const text = String(seed ?? 'receipt')
  let hash = 2166136261
  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index)
    hash = Math.imul(hash, 16777619)
  }
  hash ^= hash >>> 16
  hash = Math.imul(hash, 0x7feb352d)
  hash ^= hash >>> 15
  hash = Math.imul(hash, 0x846ca68b)
  hash ^= hash >>> 16

  let code = ''
  let value = hash >>> 0
  for (let index = 0; index < 4; index += 1) {
    code += CODE_ALPHABET[value & 31]
    value >>>= 5
  }
  return code
}

/** Keeps a clean, uppercase receipt number from saved data or returns ''. */
export function normalizeReceiptNo(value) {
  const text = String(value ?? '').trim().toUpperCase()
  return RECEIPT_NO_PATTERN.test(text) ? text : ''
}

/** Validates a stored balance-after value against the record total. */
export function normalizeBalanceAfter(value, totalAmount) {
  if (value === undefined || value === null || value === '') return null
  const numeric = Number(value)
  if (!Number.isFinite(numeric)) return null
  return clamp(round2(numeric), 0, Math.max(0, round2(totalAmount)))
}

/** Builds a short, deterministic receipt number such as UT-20261225-7K3P. */
export function makeReceiptNo(kind, date, paymentId) {
  const prefix = RECEIPT_PREFIX[kind] ?? RECEIPT_PREFIX.utang
  const datePart = String(date ?? '')
    .replace(/\D/g, '')
    .slice(0, 8)
    .padEnd(8, '0')
  return `${prefix}-${datePart}-${receiptCode(`${prefix}:${date}:${paymentId}`)}`
}

/**
 * Remaining balance right after a payment. New payments store this value;
 * older payments fall back to adding back the payments recorded after them.
 */
export function paymentBalanceAfter(record, paymentId) {
  const total = Math.max(0, round2(record?.totalAmount))
  const payments = Array.isArray(record?.payments) ? record.payments : []
  const index = payments.findIndex((entry) => entry.id === paymentId)
  if (index < 0) return clamp(round2(record?.remainingBalance ?? 0), 0, total)

  const payment = payments[index]
  const stored = normalizeBalanceAfter(payment.balanceAfter, total)
  if (stored !== null) return stored

  const newerTotal = payments
    .slice(0, index)
    .reduce((sum, entry) => sum + (Number(entry.amount) || 0), 0)
  return clamp(round2((Number(record?.remainingBalance) || 0) + newerTotal), 0, total)
}

/** Assembles everything the receipt dialog and copy text need. */
export function buildReceipt(kind, record, paymentId, options = {}) {
  if (!record || typeof record !== 'object') return null
  const payments = Array.isArray(record.payments) ? record.payments : []
  const payment = payments.find((entry) => entry.id === paymentId)
  if (!payment) return null

  const normalizedKind = kind === 'receive' ? 'receive' : 'utang'
  const amount = round2(payment.amount)
  if (!Number.isFinite(amount) || amount <= 0) return null

  const totalAmount = Math.max(0, round2(record.totalAmount))
  const balanceAfter = paymentBalanceAfter(record, paymentId)
  const paidToDate = clamp(round2(totalAmount - balanceAfter), 0, totalAmount)
  const receiptNo =
    normalizeReceiptNo(payment.receiptNo) ||
    makeReceiptNo(normalizedKind, payment.date, payment.id)

  return {
    kind: normalizedKind,
    receiptNo,
    paymentId: payment.id,
    recordId: record.id,
    party: String(record.name ?? ''),
    category: String(options.category ?? '').trim().slice(0, 60),
    date: payment.date,
    dateLabel: formatLongDate(payment.date),
    amount,
    amountLabel: formatMoney(amount),
    note: String(payment.note ?? '').trim(),
    balanceAfter,
    balanceAfterLabel: formatMoney(balanceAfter),
    paidToDate,
    paidToDateLabel: formatMoney(paidToDate),
    totalAmount,
    totalLabel: formatMoney(totalAmount),
    paidInFull: balanceAfter < 0.005,
  }
}

/** Plain-text version of the receipt for copying into messages or notes. */
export function receiptToText(receipt) {
  const receive = receipt.kind === 'receive'
  const lines = [
    'UTANG TRACKER — RESIBO',
    `Resibo Blg.: ${receipt.receiptNo}`,
    `Petsa: ${receipt.dateLabel}`,
    '',
    `Uri: ${receive ? 'Natanggap na bayad' : 'Bayad sa utang'}${
      receipt.category ? ` (${receipt.category})` : ''
    }`,
    `${receive ? 'Mula kay' : 'Para sa'}: ${receipt.party}`,
    `${receive ? 'Halagang natanggap' : 'Halagang binayad'}: ${receipt.amountLabel}`,
    `Natitirang balanse: ${receipt.balanceAfterLabel}`,
    `${receive ? 'Total nang natanggap' : 'Total nang nabayaran'}: ${receipt.paidToDateLabel}`,
    `Status: ${receipt.paidInFull ? 'Bayad na' : 'Partial'}`,
  ]
  if (receipt.note) lines.push(`Tala: ${receipt.note}`)
  lines.push('', 'Personal na tala mula sa Utang Tracker. Naka-record offline sa device na ito.')
  return lines.join('\n')
}
