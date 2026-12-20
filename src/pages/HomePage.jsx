import { formatDate, formatMonthYear, formatWeekdayLong, dueInfo } from '../lib/dates.js'
import { DEBT_TYPES, defaultPaymentAmount, getType } from '../lib/debts.js'
import { formatMoney, formatMoneyParts } from '../lib/format.js'
import Icon from '../components/Icon.jsx'
import ProgressBar from '../components/ProgressBar.jsx'
import TypeTile from '../components/TypeTile.jsx'

function greetingForNow() {
  const hour = new Date().getHours()
  if (hour < 12) return 'Magandang umaga'
  if (hour < 18) return 'Magandang hapon'
  return 'Magandang gabi'
}

function HomeHeader({ today, hidden, debts, onToggleHidden }) {
  return (
    <header className="page-head home-head">
      <div>
        <p className="eyebrow">{formatWeekdayLong(today)}</p>
        <h1 className="greeting">{greetingForNow()}</h1>
      </div>
      {debts.length > 0 && (
        <button
          type="button"
          className="eye-button"
          aria-pressed={hidden}
          aria-label={hidden ? 'Show amounts' : 'Hide amounts'}
          onClick={onToggleHidden}
        >
          <Icon name={hidden ? 'eyeOff' : 'eye'} size={21} />
        </button>
      )}
    </header>
  )
}

function Welcome({ onAdd, onLoadSample }) {
  return (
    <>
      <section className="welcome-card" aria-labelledby="welcome-title">
        <div className="welcome-glow" aria-hidden="true" />
        <p className="eyebrow welcome-eyebrow">Your money, klarado</p>
        <h2 id="welcome-title" className="welcome-title">
          List your utang once. See when you&apos;ll be debt-free.
        </h2>
        <p className="welcome-copy">
          Track SPayLater, Sloan, personal utang, and cards — with due dates, payments, and a
          clear finish line.
        </p>

        <div className="welcome-types" aria-label="Debt types you can track">
          {DEBT_TYPES.slice(0, 3).map((type) => (
            <span key={type.id} className={`welcome-type type-${type.id}`}>
              <TypeTile type={type.id} size="sm" />
              {type.label}
            </span>
          ))}
        </div>

        <div className="welcome-actions">
          <button type="button" className="button button-primary button-lg" onClick={onAdd}>
            <Icon name="plus" size={19} />
            Add your first utang
          </button>
          <button type="button" className="button button-secondary button-lg" onClick={onLoadSample}>
            <Icon name="spark" size={18} />
            Try sample data
          </button>
        </div>
      </section>

      <section className="section" aria-labelledby="how-title">
        <div className="section-head">
          <div>
            <h2 id="how-title" className="section-title">
              Simple by design
            </h2>
            <p className="section-sub">Everything you need to stay on top of payments.</p>
          </div>
        </div>
        <ul className="feature-list">
          <li className="feature-row">
            <span className="feature-icon">
              <Icon name="calendarPlus" size={19} />
            </span>
            <div>
              <p className="feature-title">Due dates that make sense</p>
              <p className="feature-copy">Overdue, due today, or due in a few days — sorted by what is next.</p>
            </div>
          </li>
          <li className="feature-row">
            <span className="feature-icon">
              <Icon name="wallet" size={19} />
            </span>
            <div>
              <p className="feature-title">Log payments in seconds</p>
              <p className="feature-copy">Tap Pay and the balance, progress, and next due date update agad.</p>
            </div>
          </li>
          <li className="feature-row">
            <span className="feature-icon">
              <Icon name="flag" size={19} />
            </span>
            <div>
              <p className="feature-title">Know your finish line</p>
              <p className="feature-copy">Every utang gets a payoff date, plus one overall debt-free date.</p>
            </div>
          </li>
        </ul>
      </section>
    </>
  )
}

export default function HomePage({
  debts,
  summary,
  today,
  hidden,
  onToggleHidden,
  onAdd,
  onOpenDebt,
  onPay,
  onGoToDebts,
  onGoToPlan,
  onLoadSample,
}) {
  if (debts.length === 0) {
    return (
      <div className="page">
        <HomeHeader today={today} hidden={hidden} debts={debts} onToggleHidden={onToggleHidden} />
        <Welcome onAdd={onAdd} onLoadSample={onLoadSample} />
      </div>
    )
  }

  const allPaid = summary.activeCount === 0
  const parts = formatMoneyParts(summary.totalRemaining, hidden)
  const active = summary.activeItems
  const dueSoon = active.slice(0, 4)
  const monthlyCount = active.filter((item) => item.debt.frequency === 'monthly').length
  const closest = summary.closestToDone

  return (
    <div className="page">
      <HomeHeader today={today} hidden={hidden} debts={debts} onToggleHidden={onToggleHidden} />

      <section className={`hero${allPaid ? ' hero-paid' : ''}`} aria-labelledby="hero-title">
        <div className="hero-orb" aria-hidden="true" />
        <div className="hero-top">
          <span id="hero-title" className="hero-label">
            {allPaid ? 'All paid off' : 'Total remaining balance'}
          </span>
          <button
            type="button"
            className="hero-eye"
            aria-pressed={hidden}
            aria-label={hidden ? 'Show amounts' : 'Hide amounts'}
            onClick={onToggleHidden}
          >
            <Icon name={hidden ? 'eyeOff' : 'eye'} size={19} />
          </button>
        </div>

        <p
          className="hero-amount"
          aria-label={hidden ? 'Balance hidden' : formatMoney(summary.totalRemaining)}
        >
          <span className="hero-currency" aria-hidden="true">
            {parts.symbol}
          </span>
          <span aria-hidden="true">{hidden ? parts.amount : `${parts.negative ? '−' : ''}${parts.amount}`}</span>
        </p>

        {allPaid ? (
          <>
            <p className="hero-done">
              <Icon name="check" size={18} />
              Wala ka nang utang. Enjoy the breathing room!
            </p>
            <div className="hero-progress">
              <ProgressBar value={100} label="All utang paid" tone="hero" />
            </div>
            <div className="hero-stats">
              <div>
                <span className="hero-stat-label">Utang cleared</span>
                <span className="hero-stat-value">{summary.paidCount} paid off</span>
              </div>
              <div>
                <span className="hero-stat-label">Total paid</span>
                <span className="hero-stat-value">{formatMoney(summary.totalPaid, hidden)}</span>
              </div>
            </div>
          </>
        ) : (
          <>
            <div className="hero-progress">
              <div className="hero-progress-head">
                <span>{summary.percentPaid}% paid</span>
                <span>{formatMoney(summary.totalPaid, hidden)} paid off</span>
              </div>
              <ProgressBar
                value={summary.percentPaid}
                label={`${summary.percentPaid}% of total utang paid`}
                tone="hero"
              />
            </div>
            <div className="hero-stats">
              <div>
                <span className="hero-stat-label">Debt-free by</span>
                <span className="hero-stat-value">{formatMonthYear(summary.debtFreeDate)}</span>
                <span className="hero-stat-note">{summary.countdown} · if on time</span>
              </div>
              <div>
                <span className="hero-stat-label">Monthly due</span>
                <span className="hero-stat-value">{formatMoney(summary.monthlyCommitment, hidden)}</span>
                <span className="hero-stat-note">
                  {monthlyCount} recurring installment{monthlyCount === 1 ? '' : 's'}
                </span>
              </div>
            </div>
          </>
        )}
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
            <span>{formatMoney(summary.overdueAmount, hidden)} is past due. Catch up to stay on plan.</span>
          </p>
          <button type="button" className="alert-link" onClick={onGoToDebts}>
            View
          </button>
        </div>
      )}

      {active.length > 0 && (
        <section className="section" aria-labelledby="due-soon-title">
          <div className="section-head">
            <div>
              <h2 id="due-soon-title" className="section-title">
                Due soon
              </h2>
              <p className="section-sub">Your next payments, sorted by date.</p>
            </div>
            <button type="button" className="text-button" onClick={onGoToPlan}>
              Plan
              <Icon name="chevronRight" size={16} />
            </button>
          </div>

          <ul className="due-list">
            {dueSoon.map(({ debt }) => {
              const info = dueInfo(debt.nextDueDate, today)
              const amount = defaultPaymentAmount(debt)
              const dateOptions =
                debt.nextDueDate.slice(0, 4) === today.slice(0, 4)
                  ? { month: 'short', day: 'numeric' }
                  : { month: 'short', day: 'numeric', year: 'numeric' }
              return (
                <li key={debt.id} className={`due-row due-row-${info.tone}`}>
                  <TypeTile type={debt.type} />
                  <div className="due-row-main">
                    <p className="due-row-name">{debt.name}</p>
                    <p className={`due-row-meta due-text-${info.tone}`}>
                      <span>{info.label}</span>
                      <span className="due-sep" aria-hidden="true">
                        ·
                      </span>
                      <span className="due-row-date">{formatDate(debt.nextDueDate, dateOptions)}</span>
                    </p>
                  </div>
                  <div className="due-row-side">
                    <span className="due-row-amount">{formatMoney(amount, hidden)}</span>
                    <button
                      type="button"
                      className="button button-pay button-xs"
                      aria-label={`Record payment for ${debt.name}`}
                      onClick={() => onPay(debt.id)}
                    >
                      Pay
                    </button>
                  </div>
                </li>
              )
            })}
          </ul>

          {active.length > dueSoon.length && (
            <button type="button" className="button button-secondary button-block due-more" onClick={onGoToDebts}>
              View all {active.length} active utang
              <Icon name="chevronRight" size={16} />
            </button>
          )}
        </section>
      )}

      {closest && (
        <section className="section" aria-labelledby="closest-title">
          <div className="section-head">
            <div>
              <h2 id="closest-title" className="section-title">
                Closest to done
              </h2>
              <p className="section-sub">Your next finish line.</p>
            </div>
          </div>
          <button type="button" className="next-payoff" onClick={() => onOpenDebt(closest.debt.id)}>
            <TypeTile type={closest.debt.type} />
            <span className="next-payoff-main">
              <span className="next-payoff-name">{closest.debt.name}</span>
              <span className="next-payoff-meta">
                {closest.projection.paymentsLeft} payment
                {closest.projection.paymentsLeft === 1 ? '' : 's'} left · Done{' '}
                {formatMonthYear(closest.projection.finalDate, { month: 'short', year: 'numeric' })}
              </span>
              <ProgressBar
                value={
                  closest.debt.totalAmount > 0
                    ? ((closest.debt.totalAmount - closest.debt.remainingBalance) /
                        closest.debt.totalAmount) *
                      100
                    : 0
                }
                label={`${closest.debt.name} progress`}
                tone={`type-${getType(closest.debt.type).id}`}
              />
            </span>
            <span className="next-payoff-arrow" aria-hidden="true">
              <Icon name="chevronRight" size={19} />
            </span>
          </button>
        </section>
      )}

      <button type="button" className="quick-add" onClick={onAdd}>
        <span className="quick-add-icon">
          <Icon name="plus" size={18} />
        </span>
        Add another utang
      </button>
    </div>
  )
}
