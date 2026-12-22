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

function splitAmount(text) {
  const cleaned = String(text ?? '').replace(/[^\d.,]/g, '')
  if (!cleaned) return null

  const hasComma = cleaned.includes(',')
  const hasDot = cleaned.includes('.')

  if (hasComma && hasDot) {
    const lastComma = cleaned.lastIndexOf(',')
    const lastDot = cleaned.lastIndexOf('.')
    const decimalSep = lastComma > lastDot ? ',' : '.'
    const groupSep = decimalSep === ',' ? '.' : ','
    const index = cleaned.lastIndexOf(decimalSep)
    const whole = cleaned.slice(0, index).split(groupSep).join('').replace(/\D/g, '')
    const decimals = cleaned.slice(index + 1).replace(/\D/g, '')
    return { whole, decimals, trailingDot: false }
  }

  const separator = hasComma ? ',' : hasDot ? '.' : null
  if (!separator) return { whole: cleaned.replace(/\D/g, ''), decimals: null, trailingDot: false }

  const parts = cleaned.split(separator)
  const last = parts.at(-1) ?? ''

  if (parts.length > 2) {
    const groupsAreThousands = parts.slice(1).every((part) => part.length === 3)
    if (groupsAreThousands) {
      return { whole: parts.join('').replace(/\D/g, ''), decimals: null, trailingDot: false }
    }
    if (last.length <= 2) {
      return {
        whole: parts.slice(0, -1).join('').replace(/\D/g, ''),
        decimals: last,
        trailingDot: false,
      }
    }
    return { whole: parts.join('').replace(/\D/g, ''), decimals: null, trailingDot: false }
  }

  const before = parts[0] ?? ''
  if (separator === '.') {
    if (!before) return { whole: '0', decimals: last, trailingDot: false }
    if (last.length === 3 && before !== '0') {
      return { whole: `${before}${last}`, decimals: null, trailingDot: false }
    }
    if (last.length === 0) return { whole: before, decimals: null, trailingDot: true }
    return { whole: before, decimals: last, trailingDot: false }
  }

  // Comma: thousands grouping in the Philippines, but also accept a decimal
  // comma when the user pastes values such as "1,5".
  if (last.length === 3 && before !== '0') {
    return { whole: `${before}${last}`, decimals: null, trailingDot: false }
  }
  if (last.length === 0) return { whole: before, decimals: null, trailingDot: false }
  if (last.length <= 2) return { whole: before || '0', decimals: last, trailingDot: false }
  return { whole: `${before}${last}`.replace(/\D/g, ''), decimals: null, trailingDot: false }
}

function canonicalAmount(text, { keepTrailingDot = false } = {}) {
  const parts = splitAmount(text)
  if (!parts) return ''
  const whole = parts.whole.slice(0, 12)
  if (parts.decimals === null) {
    if (parts.trailingDot && keepTrailingDot) return `${whole || '0'}.`
    return whole
  }
  return `${whole || '0'}.${parts.decimals.slice(0, 2)}`
}

/** Allows digits and one decimal point with at most two decimal places. */
export function sanitizeAmountInput(raw) {
  const text = String(raw ?? '').trim()
  if (!text) return ''
  const hasK = /[kK]$/.test(text)
  const body = hasK ? text.slice(0, -1) : text
  const canonical = canonicalAmount(body, { keepTrailingDot: true })
  if (!canonical) return ''
  if (!hasK) return canonical

  const value = Number(canonical.endsWith('.') ? canonical.slice(0, -1) : canonical)
  if (!Number.isFinite(value)) return canonical
  return formatAmountInput(round2(value * 1000))
}

export function parseAmountInput(raw) {
  const text = String(raw ?? '').trim()
  if (!text) return NaN
  if (!/^[₱P]?\s*[\d.,\s]+[kK]?$/.test(text)) return NaN
  const canonical = canonicalAmount(text.replace(/[kK]$/, ''))
  if (!canonical) return NaN
  const normalized = canonical.endsWith('.') ? canonical.slice(0, -1) : canonical
  if (!/^\d+(\.\d{1,2})?$/.test(normalized)) return NaN
  const value = Number(normalized)
  if (!Number.isFinite(value)) return NaN
  const multiplier = /[kK]$/.test(text) ? 1000 : 1
  return round2(value * multiplier)
}

export function clamp(value, min, max) {
  return Math.min(Math.max(value, min), max)
}
