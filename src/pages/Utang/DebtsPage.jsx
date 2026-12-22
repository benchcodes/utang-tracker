import {
  dueInfo,
  formatLongDate,
  formatMonthYear,
} from '../../lib/dates.js'
import {
  DEBT_TYPES,
  getType,
  isLongPayoff,
  isPaid,
  isRecurringFrequency,
  paymentFrequencyLabel,
  projectPayoff,
  summarizeBalancesByType,
} from '../../lib/debts.js'
import { formatMoney } from '../../lib/format.js'
import Icon from '../../components/shared/Icon.jsx'
import ProgressBar from '../../components/shared/ProgressBar.jsx'
import StatusChip from './StatusChip.jsx'
import TypeTile from '../../components/shared/TypeTile.jsx'

function EmptyDebts({ onAdd, onLoadSample }) {
  return (
    <section className="empty-card" aria-labelledby="empty-debts-title">
      <span className="empty-icon" aria-hidden="true">
        <Icon name="receipt" size={28} />
      </span>
      <h2 id="empty-debts-title" className="empty-title">
        Wala pang nakalista
      </h2>
      <p className="empty-copy">
        Add SPayLater, Sloan, personal utang, or a credit card to start tracking due dates and
        your finish line.
      </p>
      <div className="empty-actions">
        <button type="button" className="button button-primary" onClick={onAdd}>
          <Icon name="plus" size={18} />
          Add utang
        </button>
        <button type="button" className="button button-secondary" onClick={onLoadSample}>
          <Icon name="spark" size={17} />
          Try sample data
        </button>
      </div>
    </section>
  )
}

function DebtCard({ debt, today, hidden, onOpenDebt, onPay }) {
  const paid = isPaid(debt)
  const info = dueInfo(debt.nextDueDate, today)
  const plan = projectPayoff(debt, today)
  const typeInfo = getType(debt.type)
  const percentPaid =
    debt.totalAmount > 0
      ? Math.min(100, Math.max(0, ((debt.totalAmount - debt.remainingBalance) / debt.totalAmount) * 100))
      : 0
  const doneLabel = paid
    ? 'Paid off'
    : isLongPayoff(plan)
      ? '100+ years'
      : formatMonthYear(plan.finalDate, { month: 'short', year: 'numeric' })

  return (
    <li className={`debt-card${paid ? ' debt-card-paid' : ''}`}>
      <div className="debt-top">
        <TypeTile type={debt.type} />
        <div className="debt-title-block">
          <p className="debt-type">{typeInfo.label}</p>
          <h2 className="debt-name">{debt.name}</h2>
        </div>
        <StatusChip debt={debt} today={today} short />
      </div>

      <div className="debt-balance">
        <div>
          <p className="mini-label">Remaining</p>
          <p className="debt-remaining">{formatMoney(debt.remainingBalance, hidden)}</p>
        </div>
        <p className="debt-total">of {formatMoney(debt.totalAmount, hidden)}</p>
      </div>

      <div className="debt-progress">
        <ProgressBar
          value={paid ? 100 : percentPaid}
          label={`${debt.name}: ${Math.round(percentPaid)}% paid`}
          tone={paid ? 'paid' : `type-${typeInfo.id}`}
        />
        <div className="debt-progress-text" aria-hidden="true">
          <span>{Math.round(percentPaid)}% paid</span>
          <span>{formatMoney(Math.max(0, debt.totalAmount - debt.remainingBalance), hidden)} paid</span>
        </div>
      </div>

      {!paid && (
        <p className="debt-due-line">
          <span className="debt-due-key">
            {debt.nextDueDate < today ? 'Was due' : 'Next due'}
          </span>
          <span className={`debt-due-date due-text-${info.tone}`}>
            {formatLongDate(debt.nextDueDate)}
          </span>
        </p>
      )}

      <dl className="debt-facts">
        <div>
          <dt>{isRecurringFrequency(debt.frequency) ? paymentFrequencyLabel(debt.frequency) : 'Payment type'}</dt>
          <dd>
            {isRecurringFrequency(debt.frequency)
              ? formatMoney(debt.monthlyPayment, hidden)
              : 'One-time'}
          </dd>
        </div>
        <div>
          <dt>Debt-free by</dt>
          <dd>{doneLabel}</dd>
        </div>
        <div>
          <dt>Payments left</dt>
          <dd>{paid ? '0' : plan.paymentsLeft}</dd>
        </div>
      </dl>

      <div className={`debt-actions${paid ? ' debt-actions-single' : ''}`}>
        {!paid && (
          <button
            type="button"
            className="button button-primary button-sm"
            aria-label={`Record payment for ${debt.name}`}
            onClick={() => onPay(debt.id)}
          >
            Record payment
          </button>
        )}
        <button
          type="button"
          className="button button-secondary button-sm"
          aria-label={`View details for ${debt.name}`}
          onClick={() => onOpenDebt(debt.id)}
        >
          Details
        </button>
      </div>
    </li>
  )
}

export default function DebtsPage({
  debts,
  sortedDebts,
  summary,
  today,
  hidden,
  filter,
  onFilterChange,
  onAdd,
  onOpenDebt,
  onPay,
  onLoadSample,
}) {
  const paidCount = summary.paidCount
  const paidDebts = sortedDebts.filter((debt) => isPaid(debt))
  const balancesByType = summarizeBalancesByType(debts)

  let visible
  if (filter === 'all') visible = sortedDebts
  else if (filter === 'paid') visible = paidDebts
  else visible = sortedDebts.filter((debt) => debt.type === filter)

  const typeCounts = new Map()
  for (const debt of debts) {
    typeCounts.set(debt.type, (typeCounts.get(debt.type) ?? 0) + 1)
  }
  const filters = [
    { id: 'all', label: 'All', count: debts.length },
    ...DEBT_TYPES.map((type) => ({
      id: type.id,
      label: type.label,
      count: typeCounts.get(type.id) ?? 0,
    })),
    { id: 'paid', label: 'Paid', count: paidCount },
  ]
  const activeFilter = filters.find((item) => item.id === filter)
  const filteredEmpty = debts.length > 0 && visible.length === 0

  return (
    <div className="page">
      <header className="page-head debts-head">
        <div>
          <p className="eyebrow">Lahat ng utang</p>
          <h1 className="page-title">Your utang</h1>
          <p className="page-sub">
            {summary.activeCount} active · {paidCount} paid off
          </p>
        </div>
        <button type="button" className="button button-primary add-button" onClick={onAdd}>
          <Icon name="plus" size={18} />
          Add utang
        </button>
      </header>

      {debts.length === 0 ? (
        <EmptyDebts onAdd={onAdd} onLoadSample={onLoadSample} />
      ) : (
        <>
          <div className="chip-row" role="group" aria-label="Filter utang by type">
            {filters.map((item) => (
              <button
                key={item.id}
                type="button"
                className={`filter-chip${item.id === 'paid' ? '' : ' filter-chip-debt'}`}
                aria-pressed={filter === item.id}
                aria-label={
                  item.id === 'paid'
                    ? `${item.label}, ${item.count}`
                    : `${item.label}, ${item.count}, remaining balance ${formatMoney(
                        item.id === 'all'
                          ? summary.totalRemaining
                          : balancesByType.get(item.id) ?? 0,
                        hidden,
                      )}`
                }
                onClick={() => onFilterChange(item.id)}
              >
                <span className="filter-chip-top">
                  <span>{item.label}</span>
                  <span className="filter-count">{item.count}</span>
                </span>
                {item.id !== 'paid' && (
                  <span className="filter-chip-balance">
                    {formatMoney(
                      item.id === 'all'
                        ? summary.totalRemaining
                        : balancesByType.get(item.id) ?? 0,
                      hidden,
                    )}
                  </span>
                )}
              </button>
            ))}
          </div>

          {filteredEmpty ? (
            <section className="empty-card" aria-labelledby="no-filter-results">
              <span className="empty-icon" aria-hidden="true">
                <Icon name="wallet" size={26} />
              </span>
              <h2 id="no-filter-results" className="empty-title">
                {filter === 'paid'
                  ? 'Wala pang bayad na utang'
                  : `Walang ${activeFilter?.label ?? ''} sa listahan`}
              </h2>
              <p className="empty-copy">
                {filter === 'paid'
                  ? 'Once you pay off an utang, it will appear here as a keepsake of your progress.'
                  : 'Add one, or switch the filter to see your other utang.'}
              </p>
              <div className="empty-actions">
                <button type="button" className="button button-secondary" onClick={() => onFilterChange('all')}>
                  Show all utang
                </button>
              </div>
            </section>
          ) : (
            <ul className="debt-list">
              {visible.map((debt) => (
                <DebtCard
                  key={debt.id}
                  debt={debt}
                  today={today}
                  hidden={hidden}
                  onOpenDebt={onOpenDebt}
                  onPay={onPay}
                />
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  )
}
