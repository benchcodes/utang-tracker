import { dueInfo, formatDate, formatMonthYear, humanizeUntil } from '../../lib/dates.js'
import {
  getType,
  isLongPayoff,
  isPaid,
  isRecurringFrequency,
  paymentFrequencyLabel,
  projectPayoff,
} from '../../lib/debts.js'
import { formatMoney } from '../../lib/format.js'
import Icon from '../../components/shared/Icon.jsx'
import Modal from '../../components/shared/Modal.jsx'
import ProgressBar from '../../components/shared/ProgressBar.jsx'
import StatusChip from './StatusChip.jsx'
import TypeTile from '../../components/shared/TypeTile.jsx'

export default function DetailModal({
  debt,
  today,
  onClose,
  onEdit,
  onPay,
  onDeleteDebt,
  onDeletePayment,
  onViewReceipt,
}) {
  const paid = isPaid(debt)
  const typeInfo = getType(debt.type)
  const info = dueInfo(debt.nextDueDate, today)
  const plan = projectPayoff(debt, today)
  const longPayoff = !paid && isLongPayoff(plan)
  const percentPaid =
    debt.totalAmount > 0
      ? Math.min(100, Math.max(0, ((debt.totalAmount - debt.remainingBalance) / debt.totalAmount) * 100))
      : 0
  const loggedCount = debt.payments.length

  return (
    <Modal labelledBy="detail-title" onClose={onClose} className="modal-detail-dialog">
      <header className="modal-head detail-head">
        <div className="detail-head-top">
          <TypeTile type={debt.type} />
          <span className="detail-type">{typeInfo.label}</span>
          <StatusChip debt={debt} today={today} />
        </div>
        <h1 id="detail-title" className="modal-title detail-title">
          {debt.name}
        </h1>
      </header>

      <div className="modal-body detail-body">
        <section className="detail-balance" aria-label="Balance summary">
          <p className="mini-label">Remaining balance</p>
          <p className="detail-remaining">{formatMoney(debt.remainingBalance)}</p>
          <div className="detail-progress-row">
            <span>{Math.round(percentPaid)}% paid</span>
            <span>of {formatMoney(debt.totalAmount)}</span>
          </div>
          <ProgressBar
            value={paid ? 100 : percentPaid}
            label={`${debt.name}: ${Math.round(percentPaid)}% paid`}
            tone={paid ? 'paid' : `type-${typeInfo.id}`}
          />
        </section>

        <dl className="detail-grid">
          <div className="detail-cell">
            <dt className="mini-label">{paid ? 'Status' : 'Next due'}</dt>
            <dd className="detail-cell-value">
              {paid
                ? 'Paid off'
                : formatDate(debt.nextDueDate, { month: 'short', day: 'numeric', year: 'numeric' })}
            </dd>
            {!paid && (
              <dd className={`detail-cell-note due-text-${info.tone}`}>{info.label}</dd>
            )}
            {paid && <dd className="detail-cell-note">Wala nang babayaran</dd>}
          </div>

          <div className="detail-cell">
            <dt className="mini-label">
              {isRecurringFrequency(debt.frequency) ? paymentFrequencyLabel(debt.frequency) : 'Payment type'}
            </dt>
            <dd className="detail-cell-value">
              {isRecurringFrequency(debt.frequency) ? formatMoney(debt.monthlyPayment) : 'One-time'}
            </dd>
            <dd className="detail-cell-note">
              {paid
                ? 'All payments logged'
                : isRecurringFrequency(debt.frequency)
                  ? longPayoff
                    ? 'Check installment amount'
                    : `${plan.paymentsLeft} payment${plan.paymentsLeft === 1 ? '' : 's'} left`
                  : 'Single payment due'}
            </dd>
          </div>

          <div className="detail-cell">
            <dt className="mini-label">Debt-free by</dt>
            <dd className="detail-cell-value">
              {paid
                ? 'Done'
                : longPayoff
                  ? '100+ years'
                  : formatMonthYear(plan.finalDate, { month: 'short', year: 'numeric' })}
            </dd>
            <dd className="detail-cell-note">
              {paid
                ? 'Congratulations!'
                : longPayoff
                  ? 'Check installment amount'
                  : `${humanizeUntil(today, plan.finalDate)} · if on time`}
            </dd>
          </div>

          <div className="detail-cell">
            <dt className="mini-label">Total utang</dt>
            <dd className="detail-cell-value">{formatMoney(debt.totalAmount)}</dd>
            <dd className="detail-cell-note">
              {loggedCount} payment{loggedCount === 1 ? '' : 's'} logged
            </dd>
          </div>
        </dl>

        {debt.notes && (
          <div className="detail-notes">
            <p className="mini-label">Notes</p>
            <p className="detail-notes-text">{debt.notes}</p>
          </div>
        )}

        <section className="history" aria-labelledby="history-title">
          <div className="history-head">
            <h2 id="history-title" className="history-title">
              Payment history
            </h2>
            <span className="history-count">{loggedCount}</span>
          </div>

          {loggedCount === 0 ? (
            <p className="history-empty">
              Wala pang naka-record na bayad. Tap &ldquo;Record payment&rdquo; after you pay.
            </p>
          ) : (
            <ul className="history-list">
              {debt.payments.map((payment) => (
                <li key={payment.id} className="history-item">
                  <span className="history-check" aria-hidden="true">
                    <Icon name="check" size={15} />
                  </span>
                  <div className="history-main">
                    <p className="history-amount">{formatMoney(payment.amount)}</p>
                    <p className="history-meta">
                      {formatDate(payment.date, { month: 'short', day: 'numeric', year: 'numeric' })}
                      {payment.note ? ` · ${payment.note}` : ''}
                    </p>
                  </div>
                  <div className="history-actions">
                    <button
                      type="button"
                      className="history-receipt"
                      aria-label={`View receipt for payment of ${formatMoney(payment.amount)} on ${formatDate(payment.date, { month: 'long', day: 'numeric', year: 'numeric' })}`}
                      onClick={() => onViewReceipt(debt.id, payment.id)}
                    >
                      <Icon name="receipt" size={17} />
                    </button>
                    <button
                      type="button"
                      className="history-delete"
                      aria-label={`Delete payment of ${formatMoney(payment.amount)} on ${formatDate(payment.date, { month: 'long', day: 'numeric', year: 'numeric' })}`}
                      onClick={() => onDeletePayment(debt.id, payment.id)}
                    >
                      <Icon name="trash" size={17} />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <button
          type="button"
          className="button button-danger-ghost button-block detail-delete"
          onClick={() => onDeleteDebt(debt.id)}
        >
          <Icon name="trash" size={17} />
          Delete utang
        </button>
      </div>

      <footer className="modal-foot">
        {!paid && (
          <button type="button" className="button button-primary" onClick={() => onPay(debt.id)}>
            Record payment
          </button>
        )}
        <button type="button" className="button button-secondary" onClick={() => onEdit(debt.id)}>
          <Icon name="pencil" size={16} />
          Edit utang
        </button>
      </footer>
    </Modal>
  )
}
