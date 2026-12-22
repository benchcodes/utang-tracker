import { dueInfo } from '../../lib/dates.js'
import { getDebtStatus } from '../../lib/debts.js'

export default function StatusChip({ debt, today, short = false }) {
  const status = getDebtStatus(debt, today)
  let label
  if (status === 'paid') {
    label = 'Paid off'
  } else {
    const info = dueInfo(debt.nextDueDate, today)
    label = short && info.tone === 'overdue' ? `Overdue · ${Math.abs(info.days)}d` : info.label
  }
  return (
    <span className={`status-chip status-${status}`}>
      <span className="status-dot" aria-hidden="true" />
      {label}
    </span>
  )
}
