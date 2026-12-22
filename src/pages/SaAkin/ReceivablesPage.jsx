import { useState } from 'react'
import { formatDate, formatLongDate } from '../../lib/dates.js'
import { formatMoney, formatMoneyParts } from '../../lib/format.js'
import {
  isReceivableSettled,
  receivableDueInfo,
} from '../../lib/receivables.js'
import Icon from '../../components/shared/Icon.jsx'
import ProgressBar from '../../components/shared/ProgressBar.jsx'
import ReceivableAvatar from './ReceivableAvatar.jsx'
import ReceivableChip from './ReceivableChip.jsx'

const FILTERS = [
  { id: 'all', label: 'Lahat' },
  { id: 'active', label: 'May balanse' },
  { id: 'settled', label: 'Bayad na' },
]

function EmptyReceivables({ onAdd, onLoadSample }) {
  return (
    <section className="empty-card" aria-labelledby="empty-receivables-title">
      <span className="empty-icon" aria-hidden="true">
        <Icon name="coins" size={28} />
      </span>
      <h2 id="empty-receivables-title" className="empty-title">
        Wala pang nakalista
      </h2>
      <p className="empty-copy">
        Ilista ang mga taong may utang sa&apos;yo — magkano pa ang balanse, kailan due, at ang
        mga bayad na natanggap mo.
      </p>
      <div className="empty-actions">
        <button type="button" className="button button-primary" onClick={onAdd}>
          <Icon name="plus" size={18} />
          Add may utang
        </button>
        <button type="button" className="button button-secondary" onClick={onLoadSample}>
          <Icon name="spark" size={17} />
          Try sample data
        </button>
      </div>
    </section>
  )
}

function ReceivableCard({ receivable, today, hidden, onOpenReceivable, onPay }) {
  const settled = isReceivableSettled(receivable)
  const info = receivableDueInfo(receivable, today)
  const collected = Math.max(0, receivable.totalAmount - receivable.remainingBalance)
  const percentCollected =
    receivable.totalAmount > 0
      ? Math.min(100, Math.max(0, (collected / receivable.totalAmount) * 100))
      : 0
  const loggedCount = receivable.payments.length
  const dueTone = info.tone === 'open' ? 'muted' : info.tone
  const dueLabel = receivable.dueDate
    ? formatDate(receivable.dueDate, { month: 'short', day: 'numeric' })
    : 'Walang due'
  const monthlyLabel = settled
    ? 'Bayad na'
    : receivable.frequency === 'once'
      ? 'One-time'
      : receivable.monthlyPayment > 0
        ? formatMoney(receivable.monthlyPayment, hidden)
        : 'Wala'

  return (
    <li className={`debt-card recv-card${settled ? ' debt-card-paid' : ''}`}>
      <div className="debt-top">
        <ReceivableAvatar name={receivable.name} />
        <div className="debt-title-block">
          <p className="debt-type">May utang sa&apos;yo</p>
          <h2 className="debt-name">{receivable.name}</h2>
        </div>
        <ReceivableChip receivable={receivable} today={today} short />
      </div>

      <div className="debt-balance">
        <div>
          <p className="mini-label">{settled ? 'Bayad na' : 'Natitirang balanse'}</p>
          <p className="debt-remaining">{formatMoney(receivable.remainingBalance, hidden)}</p>
        </div>
        <p className="debt-total">ng {formatMoney(receivable.totalAmount, hidden)}</p>
      </div>

      <div className="debt-progress">
        <ProgressBar
          value={settled ? 100 : percentCollected}
          label={`${receivable.name}: ${Math.round(percentCollected)}% collected`}
          tone={settled ? 'paid' : 'default'}
        />
        <div className="debt-progress-text" aria-hidden="true">
          <span>{Math.round(percentCollected)}% collected</span>
          <span>{formatMoney(collected, hidden)} natanggap</span>
        </div>
      </div>

      {!settled && receivable.dueDate && (
        <p className="debt-due-line">
          <span className="debt-due-key">
            {receivable.dueDate < today ? 'Was due' : 'Due'}
          </span>
          <span className={`debt-due-date due-text-${dueTone}`}>
            {formatLongDate(receivable.dueDate)}
          </span>
        </p>
      )}

      {receivable.notes && <p className="recv-notes">{receivable.notes}</p>}

      <dl className="debt-facts recv-facts">
        <div>
          <dt>Due date</dt>
          <dd>{dueLabel}</dd>
        </div>
        <div>
          <dt>{receivable.frequency === 'once' ? 'Payment type' : 'Monthly'}</dt>
          <dd>{monthlyLabel}</dd>
        </div>
        <div>
          <dt>Natanggap</dt>
          <dd>{formatMoney(collected, hidden)}</dd>
        </div>
        <div>
          <dt>Payments</dt>
          <dd>{loggedCount === 0 ? 'Wala pa' : loggedCount}</dd>
        </div>
      </dl>

      <div className={`debt-actions${settled ? ' debt-actions-single' : ''}`}>
        {!settled && (
          <button
            type="button"
            className="button button-primary button-sm"
            aria-label={`Record payment from ${receivable.name}`}
            onClick={() => onPay(receivable.id)}
          >
            Record payment
          </button>
        )}
        <button
          type="button"
          className="button button-secondary button-sm"
          aria-label={`View details for ${receivable.name}`}
          onClick={() => onOpenReceivable(receivable.id)}
        >
          Details
        </button>
      </div>
    </li>
  )
}

export default function ReceivablesPage({
  receivables,
  sortedReceivables,
  summary,
  today,
  hidden,
  onAdd,
  onOpenReceivable,
  onPay,
  onLoadSample,
}) {
  const [filter, setFilter] = useState('all')

  let visible = sortedReceivables
  if (filter === 'active') {
    visible = sortedReceivables.filter((receivable) => !isReceivableSettled(receivable))
  } else if (filter === 'settled') {
    visible = sortedReceivables.filter((receivable) => isReceivableSettled(receivable))
  }

  const counts = {
    all: summary.totalCount ?? sortedReceivables.length,
    active: summary.activeCount,
    settled: summary.settledCount,
  }
  const filters = FILTERS.map((item) => ({
    ...item,
    count: counts[item.id] ?? 0,
  }))
  const filteredEmpty = receivables.length > 0 && visible.length === 0
  const parts = formatMoneyParts(summary.totalRemaining, hidden)
  const allSettled = summary.activeCount === 0

  return (
    <div className="page">
      <header className="page-head recv-head">
        <div>
          <p className="eyebrow">Utang sa&apos;yo</p>
          <h1 className="page-title">May utang sa akin</h1>
          <p className="page-sub">
            {summary.activeCount} may balanse pa · {summary.settledCount} bayad na
          </p>
        </div>
        <button type="button" className="button button-primary add-button" onClick={onAdd}>
          <Icon name="plus" size={18} />
          Add may utang
        </button>
      </header>

      {receivables.length === 0 ? (
        <EmptyReceivables onAdd={onAdd} onLoadSample={onLoadSample} />
      ) : (
        <>
          <section
            className={`hero recv-hero${allSettled ? ' hero-paid' : ''}`}
            aria-labelledby="recv-total-label"
          >
            <div className="hero-orb" aria-hidden="true" />
            <div className="hero-top">
              <span id="recv-total-label" className="hero-label">
                {allSettled ? 'Lahat bayad na' : "Total na dapat bayaran sa'yo"}
              </span>
            </div>
            <p
              className="hero-amount"
              aria-label={hidden ? 'Total hidden' : formatMoney(summary.totalRemaining)}
            >
              <span className="hero-currency" aria-hidden="true">
                {parts.symbol}
              </span>
              <span aria-hidden="true">
                {hidden ? parts.amount : `${parts.negative ? '−' : ''}${parts.amount}`}
              </span>
            </p>
            <div className="hero-progress">
              <div className="hero-progress-head">
                <span>{summary.percentCollected}% collected</span>
                <span>{formatMoney(summary.totalCollected, hidden)} natanggap</span>
              </div>
              <ProgressBar
                value={summary.percentCollected}
                label={`${summary.percentCollected}% ng total ang natanggap`}
                tone="hero"
              />
            </div>
            <div className="hero-stats">
              <div>
                <span className="hero-stat-label">May balanse</span>
                <span className="hero-stat-value">{summary.activeCount} tao</span>
                <span className="hero-stat-note">{summary.totalCount} sa listahan</span>
              </div>
              <div>
                <span className="hero-stat-label">Buwanan</span>
                <span className="hero-stat-value">
                  {summary.monthlyCount > 0 ? formatMoney(summary.monthlyTotal, hidden) : 'Wala'}
                </span>
                <span className="hero-stat-note">
                  {summary.monthlyCount > 0
                    ? `${summary.monthlyCount} tao ang may monthly`
                    : 'Walang naka-set'}
                </span>
              </div>
              <div>
                <span className="hero-stat-label">Overdue</span>
                <span className="hero-stat-value">
                  {summary.overdueCount > 0 ? `${summary.overdueCount} tao` : 'Wala'}
                </span>
                <span className="hero-stat-note">
                  {summary.overdueCount > 0
                    ? `${formatMoney(summary.overdueAmount, hidden)} ang lagpas na`
                    : 'Lahat on track'}
                </span>
              </div>
            </div>
          </section>

          {summary.overdueCount > 0 && (
            <div className="alert-strip" role="status">
              <span className="alert-strip-icon">
                <Icon name="alert" size={19} />
              </span>
              <p className="alert-strip-text">
                <strong>
                  {summary.overdueCount} may overdue
                </strong>
                <span>
                  {formatMoney(summary.overdueAmount, hidden)} ang dapat bayaran na. Nasa
                  listahan sa baba ang mga pangalan.
                </span>
              </p>
            </div>
          )}

          <div className="chip-row" role="group" aria-label="Filter may utang sa akin">
            {filters.map((item) => (
              <button
                key={item.id}
                type="button"
                className="filter-chip"
                aria-pressed={filter === item.id}
                onClick={() => setFilter(item.id)}
              >
                <span>{item.label}</span>
                <span className="filter-count">{item.count}</span>
              </button>
            ))}
          </div>

          {filteredEmpty ? (
            <section className="empty-card" aria-labelledby="recv-filter-empty-title">
              <span className="empty-icon" aria-hidden="true">
                <Icon name="coins" size={26} />
              </span>
              <h2 id="recv-filter-empty-title" className="empty-title">
                {filter === 'settled' ? 'Wala pang bayad na entry' : 'Wala nang may balanse'}
              </h2>
              <p className="empty-copy">
                {filter === 'settled'
                  ? 'Kapag nabayaran nang buo ang isang tao, lalabas siya dito.'
                  : 'Bayad na lahat ng nasa listahan mo. Pwede kang mag-add ng bago anytime.'}
              </p>
              <div className="empty-actions">
                <button
                  type="button"
                  className="button button-secondary"
                  onClick={() => setFilter('all')}
                >
                  Show lahat
                </button>
              </div>
            </section>
          ) : (
            <ul className="debt-list recv-list">
              {visible.map((receivable) => (
                <ReceivableCard
                  key={receivable.id}
                  receivable={receivable}
                  today={today}
                  hidden={hidden}
                  onOpenReceivable={onOpenReceivable}
                  onPay={onPay}
                />
              ))}
            </ul>
          )}

          <button type="button" className="quick-add" onClick={onAdd}>
            <span className="quick-add-icon">
              <Icon name="plus" size={18} />
            </span>
            Mag-add ng may utang
          </button>
        </>
      )}
    </div>
  )
}
