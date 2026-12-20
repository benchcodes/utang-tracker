export function round2(value) {
  const number = Number(value)
  if (!Number.isFinite(number)) return 0
  return Math.round((number + Number.EPSILON) * 100) / 100
}

export function formatMoneyParts(value, hidden = false) {
  if (hidden) return { symbol: '₱', amount: '••••••', negative: false }
  const number = Number(value)
  const safe = Number.isFinite(number) ? round2(number) : 0
  const negative = safe < 0
  const absolute = Math.abs(safe)
  const cents = Math.round(absolute * 100)
  const hasCents = cents % 100 !== 0
  const digits = new Intl.NumberFormat('en-PH', {
    minimumFractionDigits: hasCents ? 2 : 0,
    maximumFractionDigits: hasCents ? 2 : 0,
  }).format(cents / 100)
  return { symbol: '₱', amount: digits, negative }
}

export function formatMoney(value, hidden = false) {
  const parts = formatMoneyParts(value, hidden)
  return `${parts.negative ? '−' : ''}${parts.symbol}${parts.amount}`
}

/** A plain number string suitable for prefilling amount inputs. */
export function formatAmountInput(value) {
  const number = round2(value)
  if (!Number.isFinite(number)) return ''
  return Number.isInteger(number) ? String(number) : number.toFixed(2).replace(/0+$/, '').replace(/\.$/, '')
}

/** Allows digits and one decimal point with at most two decimal places. */
export function sanitizeAmountInput(raw) {
  const cleaned = String(raw ?? '')
    .replace(/,/g, '')
    .replace(/[^\d.]/g, '')
  const dot = cleaned.indexOf('.')
  if (dot === -1) return cleaned.slice(0, 12)
  const whole = cleaned.slice(0, dot).replace(/\./g, '').slice(0, 12)
  const decimals = cleaned
    .slice(dot + 1)
    .replace(/\./g, '')
    .slice(0, 2)
  return `${whole || '0'}.${decimals}`
}

export function parseAmountInput(raw) {
  const text = String(raw ?? '').trim()
  if (!/^\d+(\.\d{1,2})?$/.test(text)) return NaN
  return round2(Number(text))
}

export function clamp(value, min, max) {
  return Math.min(Math.max(value, min), max)
}
