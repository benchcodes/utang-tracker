import { formatDate } from '../../lib/dates.js'
import { formatMoney } from '../../lib/format.js'
import {
  hasMonthlyPayment,
  isReceivableSettled,
  receivableDueInfo,
  receivablePaymentsLeft,
} from '../../lib/receivables.js'
import Icon from '../../components/shared/Icon.jsx'
import Modal from '../../components/shared/Modal.jsx'
import ProgressBar from '../../components/shared/ProgressBar.jsx'
import ReceivableAvatar from './ReceivableAvatar.jsx'
import ReceivableChip from './ReceivableChip.jsx'

export default function ReceivableDetailModal({
  receivable,
  today,
  onClose,
  onEdit,
  onPay,
  onDeleteReceivable,
  onDeletePayment,
  onViewReceipt,
}) {
  const settled = isReceivableSettled(receivable)
  const info = receivableDueInfo(receivable, today)
  const collected = Math.max(0, receivable.totalAmount - receivable.remainingBalance)
  const percentCollected =
    receivable.totalAmount > 0
      ? Math.min(100, Math.max(0, (collected / receivable.totalAmount) * 100))
      : 0
  const loggedCount = receivable.payments.length
  const latest = receivable.payments[0] ?? null
  const hasMonthly = hasMonthlyPayment(receivable)
  const paymentsLeft = receivablePaymentsLeft(receivable)

  return (
    <Modal labelledBy="recv-detail-title" onClose={onClose} className="modal-detail-dialog">
      <header className="modal-head detail-head">
        <div className="detail-head-top">
          <ReceivableAvatar name={receivable.name} />
          <span className="detail-type">May utang sa&apos;yo</span>
          <ReceivableChip receivable={receivable} today={today} />
        </div>
        <h1 id="recv-detail-title" className="modal-title detail-title">
          {receivable.name}
        </h1>
      </header>

      <div className="modal-body detail-body">
        <section className="detail-balance" aria-label="Balance summary">
          <p className="mini-label">{settled ? 'Bayad na' : 'Natitirang balanse'}</p>
          <p className="detail-remaining">{formatMoney(receivable.remainingBalance)}</p>
          <div className="detail-progress-row">
            <span>{Math.round(percentCollected)}% collected</span>
            <span>of {formatMoney(receivable.totalAmount)}</span>
          </div>
          <ProgressBar
            value={settled ? 100 : percentCollected}
            label={`${receivable.name}: ${Math.round(percentCollected)}% collected`}
            tone={settled ? 'paid' : 'default'}
          />
        </section>

        <dl className="detail-grid">
          <div className="detail-cell">
            <dt className="mini-label">{settled ? 'Status' : 'Due date'}</dt>
            {settled ? (
              <>
                <dd className="detail-cell-value">Bayad na</dd>
                <dd className="detail-cell-note">Kumpleto ang bayad</dd>
              </>
            ) : receivable.dueDate ? (
              <>
                <dd className="detail-cell-value">
                  {formatDate(receivable.dueDate, { month: 'short', day: 'numeric', year: 'numeric' })}
                </dd>
                <dd className={`detail-cell-note due-text-${info.tone}`}>{info.label}</dd>
              </>
            ) : (
              <>
                <dd className="detail-cell-value">Walang due date</dd>
                <dd className="detail-cell-note">Pwede pang bayaran anytime</dd>
              </>
            )}
          </div>

          <div className="detail-cell">
            <dt className="mini-label">
              {receivable.frequency === 'once' ? 'Payment type' : 'Monthly payment'}
            </dt>
            <dd className="detail-cell-value">
              {receivable.frequency === 'once'
                ? 'One-time'
                : hasMonthly
                  ? formatMoney(receivable.monthlyPayment)
                  : 'Wala'}
            </dd>
            <dd className="detail-cell-note">
              {receivable.frequency === 'once'
                ? 'Isang bayaran'
                : hasMonthly
                  ? settled
                    ? 'Tapos na ang hulugan'
                    : 'Default sa Record payment'
                  : 'Walang naka-set'}
            </dd>
          </div>

          <div className="detail-cell">
            <dt className="mini-label">Payments left</dt>
            <dd className="detail-cell-value">{paymentsLeft}</dd>
            <dd className="detail-cell-note">
              {settled
                ? 'Kumpleto ang bayad'
                : hasMonthly
                  ? 'Kung susundin ang buwanan'
                  : 'Isang bayaran'}
            </dd>
          </div>

          <div className="detail-cell">
            <dt className="mini-label">Total na inutang</dt>
            <dd className="detail-cell-value">{formatMoney(receivable.totalAmount)}</dd>
            <dd className="detail-cell-note">{Math.round(percentCollected)}% ang natanggap</dd>
          </div>

          <div className="detail-cell">
            <dt className="mini-label">Natanggap</dt>
            <dd className="detail-cell-value">{formatMoney(collected)}</dd>
            <dd className="detail-cell-note">
              {loggedCount} payment{loggedCount === 1 ? '' : 's'} logged
            </dd>
          </div>

          <div className="detail-cell">
            <dt className="mini-label">Huling bayad</dt>
            {latest ? (
              <>
                <dd className="detail-cell-value">
                  {formatDate(latest.date, { month: 'short', day: 'numeric', year: 'numeric' })}
                </dd>
                <dd className="detail-cell-note">{formatMoney(latest.amount)}</dd>
              </>
            ) : (
              <>
                <dd className="detail-cell-value">Wala pa</dd>
                <dd className="detail-cell-note">Wala pang na-record</dd>
              </>
            )}
          </div>
        </dl>

        {receivable.notes && (
          <div className="detail-notes">
            <p className="mini-label">Notes</p>
            <p className="detail-notes-text">{receivable.notes}</p>
          </div>
        )}

        <section className="history" aria-labelledby="recv-history-title">
          <div className="history-head">
            <h2 id="recv-history-title" className="history-title">
              Payment history
            </h2>
            <span className="history-count">{loggedCount}</span>
          </div>

          {loggedCount === 0 ? (
            <p className="history-empty">
              Wala pang naka-record na bayad. Tap &ldquo;Record payment&rdquo; pagkatapos mabayaran.
            </p>
          ) : (
            <ul className="history-list">
              {receivable.payments.map((payment) => (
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
                      aria-label={`View receipt for payment of ${formatMoney(payment.amount)} received on ${formatDate(payment.date, { month: 'long', day: 'numeric', year: 'numeric' })}`}
                      onClick={() => onViewReceipt(receivable.id, payment.id)}
                    >
                      <Icon name="receipt" size={17} />
                    </button>
                    <button
                      type="button"
                      className="history-delete"
                      aria-label={`Delete payment of ${formatMoney(payment.amount)} received on ${formatDate(payment.date, { month: 'long', day: 'numeric', year: 'numeric' })}`}
                      onClick={() => onDeletePayment(receivable.id, payment.id)}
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
          onClick={() => onDeleteReceivable(receivable.id)}
        >
          <Icon name="trash" size={17} />
          Delete entry
        </button>
      </div>

      <footer className="modal-foot">
        {!settled && (
          <button type="button" className="button button-primary" onClick={() => onPay(receivable.id)}>
            Record payment
          </button>
        )}
        <button type="button" className="button button-secondary" onClick={() => onEdit(receivable.id)}>
          <Icon name="pencil" size={16} />
          Edit entry
        </button>
      </footer>
    </Modal>
  )
}
