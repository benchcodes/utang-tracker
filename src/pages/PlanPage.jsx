import { useState } from 'react'
import { formatDate, formatMonthKey, formatMonthYear } from '../lib/dates.js'
import { formatMoney } from '../lib/format.js'
import Icon from '../components/Icon.jsx'
import TypeTile from '../components/TypeTile.jsx'

const MONTHS_PREVIEW = 6

export default function PlanPage({
  debts,
  summary,
  forecast,
  today,
  hidden,
  onAdd,
  onOpenDebt,
  onPay,
  onExportCalendar,
}) {
  const [showAllMonths, setShowAllMonths] = useState(false)
  const hasActive = summary.activeCount > 0
  const visibleMonths = showAllMonths ? forecast : forecast.slice(0, MONTHS_PREVIEW)

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <p className="eyebrow">Kailan matatapos?</p>
          <h1 className="page-title">Payoff plan</h1>
          <p className="page-sub">When each utang is due — and when you&apos;re finally done.</p>
        </div>
      </header>

      {debts.length === 0 && (
        <section className="empty-card" aria-labelledby="plan-empty-title">
          <span className="empty-icon" aria-hidden="true">
            <Icon name="flag" size={27} />
          </span>
          <h2 id="plan-empty-title" className="empty-title">
            Your finish line starts here
          </h2>
          <p className="empty-copy">
            Add your utang and this page will map out each payoff date and a month-by-month
            payment forecast.
          </p>
          <div className="empty-actions">
            <button type="button" className="button button-primary" onClick={onAdd}>
              <Icon name="plus" size={18} />
              Add utang
            </button>
          </div>
        </section>
      )}

      {debts.length > 0 && !hasActive && (
        <section className="cleared-card" aria-labelledby="cleared-title">
          <span className="cleared-badge" aria-hidden="true">
            <Icon name="check" size={30} />
          </span>
          <p className="eyebrow">100% paid</p>
          <h2 id="cleared-title" className="cleared-title">
            Debt-free! Wala ka nang utang.
          </h2>
          <p className="cleared-copy">
            You cleared {summary.paidCount} utang, with {formatMoney(summary.totalPaid, hidden)} in
            total payments logged. Add a new utang whenever you need to track one again.
          </p>
          <button type="button" className="button button-primary" onClick={onAdd}>
            <Icon name="plus" size={18} />
            Add utang
          </button>
        </section>
      )}

      {hasActive && (
        <>
          <section className="plan-summary" aria-labelledby="plan-date-title">
            <div className="plan-summary-orb" aria-hidden="true" />
            <p className="eyebrow plan-eyebrow" id="plan-date-title">
              Debt-free by
            </p>
            <p className="plan-date">{formatMonthYear(summary.debtFreeDate)}</p>
            <p className="plan-countdown">{summary.countdown} from today · if you pay on time</p>
            <div className="plan-stats">
              <div>
                <span className="plan-stat-label">Total remaining</span>
                <span className="plan-stat-value">{formatMoney(summary.totalRemaining, hidden)}</span>
              </div>
              <div>
                <span className="plan-stat-label">Monthly due</span>
                <span className="plan-stat-value">{formatMoney(summary.monthlyCommitment, hidden)}</span>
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
                  {summary.overdueCount} payment{summary.overdueCount === 1 ? '' : 's'} overdue
                </strong>
                <span>
                  This plan catches up today. Pay {formatMoney(summary.overdueAmount, hidden)} to
                  get back on track.
                </span>
              </p>
            </div>
          )}

          <section className="section" aria-labelledby="order-title">
            <div className="section-head">
              <div>
                <h2 id="order-title" className="section-title">
                  Payoff order
                </h2>
                <p className="section-sub">From the soonest finish to the last one.</p>
              </div>
            </div>

            <ol className="timeline">
              {summary.payoffOrder.map(({ debt, projection }, index) => {
                const plan = projection
                const infoLabel =
                  debt.nextDueDate < today
                    ? 'Overdue since'
                    : debt.nextDueDate === today
                      ? 'Due today'
                      : 'Next due'
                return (
                  <li
                    key={debt.id}
                    className={`timeline-item${debt.nextDueDate < today ? ' timeline-item-overdue' : ''}`}
                  >
                    <span className="timeline-num" aria-hidden="true">
                      {index + 1}
                    </span>
                    <div className="timeline-body">
                      <div className="timeline-head">
                        <button
                          type="button"
                          className="timeline-name"
                          onClick={() => onOpenDebt(debt.id)}
                          aria-label={`View details for ${debt.name}`}
                        >
                          {debt.name}
                        </button>
                        <span className="timeline-date">
                          {formatMonthYear(plan.finalDate, { month: 'short', year: 'numeric' })}
                        </span>
                      </div>
                      <p className="timeline-meta">
                        <span>{formatMoney(debt.remainingBalance, hidden)} left</span>
                        <span className="due-sep" aria-hidden="true">
                          ·
                        </span>
                        <span>
                          {plan.paymentsLeft} payment{plan.paymentsLeft === 1 ? '' : 's'}
                        </span>
                        <span className="due-sep" aria-hidden="true">
                          ·
                        </span>
                        <span>{formatDate(debt.nextDueDate, { month: 'short', day: 'numeric' })}</span>
                      </p>
                      <div className="timeline-foot">
                        <span
                          className={`timeline-due ${
                            debt.nextDueDate < today
                              ? 'due-text-overdue'
                              : debt.nextDueDate === today
                                ? 'due-text-today'
                                : 'due-text-muted'
                          }`}
                        >
                          {infoLabel} {formatDate(debt.nextDueDate, { month: 'short', day: 'numeric' })}
                        </span>
                        <button
                          type="button"
                          className="button button-secondary button-xs"
                          aria-label={`Record payment for ${debt.name}`}
                          onClick={() => onPay(debt.id)}
                        >
                          Pay
                        </button>
                      </div>
                    </div>
                  </li>
                )
              })}
            </ol>
          </section>

          <section className="section" aria-labelledby="forecast-title">
            <div className="section-head">
              <div>
                <h2 id="forecast-title" className="section-title">
                  Monthly forecast
                </h2>
                <p className="section-sub">What each month looks like until you&apos;re done.</p>
              </div>
            </div>

            <div className="month-list">
              {visibleMonths.map((bucket, index) => (
                <details
                  key={bucket.key}
                  className={`month-card${bucket.isCurrent ? ' month-card-current' : ''}`}
                  open={index === 0 ? true : undefined}
                >
                  <summary>
                    <span className="month-summary-main">
                      <span className="month-name">{formatMonthKey(bucket.key)}</span>
                      {bucket.isCurrent && <span className="month-badge">This month</span>}
                    </span>
                    <span className="month-total">{formatMoney(bucket.total, hidden)}</span>
                    <Icon name="chevronDown" size={18} className="month-chevron" />
                  </summary>
                  <ul className="month-items">
                    {bucket.items.map((item, itemIndex) => (
                      <li key={`${item.debtId}-${itemIndex}`} className="month-item">
                        <TypeTile type={item.type} size="sm" />
                        <span className="month-item-main">
                          <span className="month-item-name">{item.name}</span>
                          <span className="month-item-date">
                            {formatDate(item.date, { month: 'short', day: 'numeric' })}
                            {item.isLast ? ' · Last payment' : ''}
                          </span>
                        </span>
                        <span className="month-item-amount">{formatMoney(item.amount, hidden)}</span>
                      </li>
                    ))}
                  </ul>
                </details>
              ))}
            </div>

            {forecast.length > MONTHS_PREVIEW && (
              <button
                type="button"
                className="button button-secondary button-block forecast-toggle"
                aria-expanded={showAllMonths}
                onClick={() => setShowAllMonths((value) => !value)}
              >
                {showAllMonths ? 'Show fewer months' : `Show all ${forecast.length} months`}
                <Icon
                  name="chevronDown"
                  size={17}
                  className={showAllMonths ? 'icon-flip' : ''}
                />
              </button>
            )}

            <p className="plan-note">
              <Icon name="info" size={17} />
              <span>
                Projection assumes you pay each installment on time and no extra interest or fees
                are added. Overdue amounts are planned as paid today.
              </span>
            </p>
          </section>

          <section className="calendar-card" aria-labelledby="calendar-title">
            <span className="calendar-icon" aria-hidden="true">
              <Icon name="calendarPlus" size={22} />
            </span>
            <h2 id="calendar-title" className="calendar-title">
              Never miss a due date
            </h2>
            <p className="calendar-copy">
              Add your next 12 due dates to your phone calendar, with a 1-day reminder for each.
            </p>
            <button type="button" className="button button-primary button-block" onClick={onExportCalendar}>
              <Icon name="download" size={18} />
              Add to calendar (.ics)
            </button>
          </section>
        </>
      )}
    </div>
  )
}
