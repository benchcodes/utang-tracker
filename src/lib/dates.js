const ISO_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/
const DAY_MS = 86_400_000

export function daysInMonth(year, month) {
  return new Date(Date.UTC(year, month, 0)).getUTCDate()
}

export function pad2(value) {
  return String(value).padStart(2, '0')
}

export function parseISODate(value) {
  if (typeof value !== 'string') return null
  const match = ISO_PATTERN.exec(value)
  if (!match) return null
  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  if (month < 1 || month > 12) return null
  if (day < 1 || day > daysInMonth(year, month)) return null
  return { year, month, day }
}

export function isISODate(value) {
  return parseISODate(value) !== null
}

export function toISODate(year, month, day) {
  return `${String(year).padStart(4, '0')}-${pad2(month)}-${pad2(day)}`
}

/** Returns today's local calendar date as YYYY-MM-DD. */
export function todayISO(now = new Date()) {
  return toISODate(now.getFullYear(), now.getMonth() + 1, now.getDate())
}

function utcMs(iso) {
  const parts = parseISODate(iso)
  if (!parts) return NaN
  return Date.UTC(parts.year, parts.month - 1, parts.day)
}

export function addDays(iso, days) {
  const parts = parseISODate(iso)
  if (!parts) return null
  const date = new Date(Date.UTC(parts.year, parts.month - 1, parts.day + days))
  return toISODate(date.getUTCFullYear(), date.getUTCMonth() + 1, date.getUTCDate())
}

/** Positive when `toISO` is later than `fromISO`. */
export function diffDays(fromISO, toISOValue) {
  return Math.round((utcMs(toISOValue) - utcMs(fromISO)) / DAY_MS)
}

/**
 * Adds calendar months without timezone drift. The optional anchor day keeps
 * schedules such as "every 31st" from permanently drifting after February.
 */
export function addMonths(iso, months, anchorDay) {
  const parts = parseISODate(iso)
  if (!parts) return null
  const total = parts.year * 12 + (parts.month - 1) + months
  const year = Math.floor(total / 12)
  const month = ((total % 12) + 12) % 12 + 1
  const desiredDay = anchorDay ?? parts.day
  const day = Math.min(Math.max(1, desiredDay), daysInMonth(year, month))
  return toISODate(year, month, day)
}

export function monthKey(iso) {
  return typeof iso === 'string' ? iso.slice(0, 7) : ''
}

export function monthKeyToParts(key) {
  const match = /^(\d{4})-(\d{2})$/.exec(String(key))
  if (!match) return null
  const year = Number(match[1])
  const month = Number(match[2])
  if (month < 1 || month > 12) return null
  return { year, month }
}

function toLocalNoon(iso) {
  const parts = parseISODate(iso)
  if (!parts) return null
  return new Date(parts.year, parts.month - 1, parts.day, 12)
}

export function formatDate(iso, options = { month: 'short', day: 'numeric', year: 'numeric' }) {
  const date = toLocalNoon(iso)
  if (!date) return ''
  return new Intl.DateTimeFormat('en-PH', options).format(date)
}

export function formatMonthKey(key, options = { month: 'long', year: 'numeric' }) {
  const parts = monthKeyToParts(key)
  if (!parts) return ''
  const date = new Date(parts.year, parts.month - 1, 1, 12)
  return new Intl.DateTimeFormat('en-PH', options).format(date)
}

export function formatMonthYear(iso, options = { month: 'long', year: 'numeric' }) {
  return formatMonthKey(monthKey(iso), options)
}

export function formatWeekdayLong(iso) {
  return formatDate(iso, { weekday: 'long', month: 'long', day: 'numeric' })
}

export function formatLongDate(iso) {
  return formatDate(iso, { month: 'long', day: 'numeric', year: 'numeric' })
}

export function humanizeUntil(fromISO, toISOValue) {
  const days = diffDays(fromISO, toISOValue)
  if (days <= 0) return 'this month'
  if (days < 30) return 'in under a month'
  const months = Math.round(days / 30.4375)
  if (months < 12) return `in ${months} month${months === 1 ? '' : 's'}`
  const years = Math.floor(months / 12)
  const remainder = months % 12
  if (remainder === 0) return `in ${years} year${years === 1 ? '' : 's'}`
  return `in ${years} yr ${remainder} mo`
}

export function dueInfo(nextDueDate, today) {
  const days = diffDays(today, nextDueDate)
  if (days < 0) {
    const late = Math.abs(days)
    return {
      tone: 'overdue',
      days,
      label: `Overdue by ${late} day${late === 1 ? '' : 's'}`,
    }
  }
  if (days === 0) return { tone: 'today', days, label: 'Due today' }
  if (days === 1) return { tone: 'soon', days, label: 'Due tomorrow' }
  if (days <= 7) return { tone: 'soon', days, label: `Due in ${days} days` }
  return {
    tone: 'upcoming',
    days,
    label: `Due ${formatDate(nextDueDate, { month: 'short', day: 'numeric' })}`,
  }
}
