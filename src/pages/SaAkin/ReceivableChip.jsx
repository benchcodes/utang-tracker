import { dueInfo } from '../../lib/dates.js'
import { isReceivableSettled, receivableChipLabel } from '../../lib/receivables.js'

export default function ReceivableChip({ receivable, today, short = false }) {
  let tone = 'paid'
  if (!isReceivableSettled(receivable)) {
    tone = receivable.dueDate ? dueInfo(receivable.dueDate, today).tone : 'open'
  }
  return (
    <span className={`status-chip status-${tone}`}>
      <span className="status-dot" aria-hidden="true" />
      {receivableChipLabel(receivable, today, short)}
    </span>
  )
}
