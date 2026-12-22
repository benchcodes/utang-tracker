import { addDays, parseISODate } from './dates.js'
import {
  advanceDueDate,
  defaultPaymentAmount,
  isPaid,
  isRecurringFrequency,
} from './debts.js'
import { formatMoney } from './format.js'

function escapeIcs(value) {
  return String(value ?? '')
    .replace(/\\/g, '\\\\')
    .replace(/\r?\n/g, '\\n')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
}

function icsDate(iso) {
  return iso.replaceAll('-', '')
}

function icsTimestamp(date = new Date()) {
  return date.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z')
}

function foldLine(line) {
  if (line.length <= 73) return line
  const chunks = []
  let rest = line
  while (rest.length > 73) {
    chunks.push(rest.slice(0, 73))
    rest = ` ${rest.slice(73)}`
  }
  chunks.push(rest)
  return chunks.join('\r\n')
}

/**
 * Builds an .ics calendar file with the next 12 due dates per active recurring
 * utang (and the next due date for one-time utang), each with a 1-day reminder.
 */
export function buildDueDatesIcs(debts, today, { occurrences = 12, now = new Date() } = {}) {
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Utang Tracker//Due Dates//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'X-WR-CALNAME:Utang Tracker Due Dates',
    'X-WR-CALDESC:Due dates and 1-day reminders from Utang Tracker',
  ]
  const stamp = icsTimestamp(now)
  let eventCount = 0

  const activeDebts = debts
    .filter((debt) => !isPaid(debt))
    .sort((a, b) => a.nextDueDate.localeCompare(b.nextDueDate))

  for (const debt of activeDebts) {
    const baseDate = debt.nextDueDate < today ? today : debt.nextDueDate
    const anchorDay = debt.anchorDay ?? parseISODate(baseDate).day
    const count = isRecurringFrequency(debt.frequency) ? occurrences : 1
    const scheduled = defaultPaymentAmount(debt)

    for (let index = 0; index < count; index += 1) {
      const date =
        !isRecurringFrequency(debt.frequency) || index === 0
          ? baseDate
          : advanceDueDate(baseDate, debt.frequency, index, anchorDay)
      const nextDay = addDays(date, 1)
      const summary = `Bayad: ${debt.name} (${formatMoney(scheduled)})`
      const remainingText = formatMoney(debt.remainingBalance)
      const description = `Utang Tracker: ${debt.name}. Naititira: ${remainingText}. I-record ang bayad sa app pagkatapos magbayad.`
      const alarmText = `Due tomorrow: ${debt.name} — ${formatMoney(scheduled)}`

      lines.push(
        'BEGIN:VEVENT',
        `UID:utang-${debt.id}-${icsDate(date)}@utang-tracker.local`,
        `DTSTAMP:${stamp}`,
        `DTSTART;VALUE=DATE:${icsDate(date)}`,
        `DTEND;VALUE=DATE:${icsDate(nextDay)}`,
        foldLine(`SUMMARY:${escapeIcs(summary)}`),
        foldLine(`DESCRIPTION:${escapeIcs(description)}`),
        'BEGIN:VALARM',
        'ACTION:DISPLAY',
        'TRIGGER:-P1D',
        foldLine(`DESCRIPTION:${escapeIcs(alarmText)}`),
        'END:VALARM',
        'END:VEVENT',
      )
      eventCount += 1
    }
  }

  lines.push('END:VCALENDAR')
  return { content: `${lines.join('\r\n')}\r\n`, eventCount }
}
