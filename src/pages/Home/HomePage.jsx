import {
  addDays,
  formatDate,
  formatMonthKey,
  formatMonthYear,
  formatWeekdayLong,
  dueInfo,
} from '../../lib/dates.js'
import {
  DEBT_TYPES,
  calculateEarningTargets,
  defaultPaymentAmount,
  getType,
  isRecurringFrequency,
} from '../../lib/debts.js'
import { formatMoney, formatMoneyParts } from '../../lib/format.js'
import Icon from '../../components/shared/Icon.jsx'
import ProgressBar from '../../components/shared/ProgressBar.jsx'
import TypeTile from '../../components/shared/TypeTile.jsx'

function greetingForNow() {
  const hour = new Date().getHours()
  if (hour < 12) return 'Magandang umaga'
  if (hour < 18) return 'Magandang hapon'
  return 'Magandang gabi'
}

function HomeHeader({ today, hidden, hasAmounts, onToggleHidden }) {
  return (
    <header className="page-head home-head">
      <div>
        <p className="eyebrow">{formatWeekdayLong(today)}</p>
        <h1 className="greeting">{greetingForNow()}</h1>
      </div>
      {hasAmounts && (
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

function AkinSnapshot({ summary, hidden, onOpen }) {
  const hasEntries = summary.totalCount > 0
  const allSettled = hasEntries && summary.activeCount === 0
  return (
    <button type="button" className="akin-card" onClick={onOpen}>
      <span className="akin-icon" aria-hidden="true">
        <Icon name="coins" size={22} />
      </span>
      <span className="akin-main">
        <span className="akin-kicker">Sa Akin · may utang sa&apos;yo</span>
        {hasEntries ? (
          <>
            <span
              className="akin-value"
              aria-label={hidden ? 'Total sa Akin hidden' : undefined}
            >
              {formatMoney(summary.totalRemaining, hidden)}
            </span>
            <span className="akin-meta">
              {allSettled ? 'Lahat bayad na' : `${summary.activeCount} may balanse pa`} ·{' '}
              {summary.settledCount} bayad na
            </span>
          </>
        ) : (
          <>
            <span className="akin-value akin-value-empty">Wala pang nakalista</span>
            <span className="akin-meta">I-track ang mga taong may utang sa&apos;yo</span>
          </>
        )}
      </span>
      <span className="akin-arrow" aria-hidden="true">
        <Icon name="chevronRight" size={19} />
      </span>
    </button>
  )
}

function MonthlyCashflowSnapshot({ today, amountToPay, amountToReceive, hidden, onOpen }) {
  return (
    <button
      type="button"
      className="home-cashflow-card"
      aria-label={`View monthly cash flow for ${formatMonthKey(today.slice(0, 7))}`}
      onClick={onOpen}
    >
      <span className="home-cashflow-heading">
        <span className="home-cashflow-icon" aria-hidden="true">
          <Icon name="calendarPlus" size={19} />
        </span>
        <span className="home-cashflow-title">
          <strong>Cash flow this month</strong>
          <span>{formatMonthKey(today.slice(0, 7))}</span>
        </span>
        <Icon name="chevronRight" size={18} className="home-cashflow-arrow" />
      </span>
      <span className="home-cashflow-values">
        <span>
          <span>Need to pay</span>
          <strong>{formatMoney(amountToPay, hidden)}</strong>
        </span>
        <span className="home-cashflow-incoming">
          <span>Should receive</span>
          <strong>{formatMoney(amountToReceive, hidden)}</strong>
        </span>
      </span>
      <span className="home-cashflow-link">See month-by-month plan</span>
    </button>
  )
}

function EarningTargets({ monthlyDue, hidden }) {
  if (monthlyDue <= 0) return null
  const targets = calculateEarningTargets(monthlyDue)

  return (
    <section className="earning-target-card" aria-labelledby="earning-target-title">
      <div className="earning-target-head">
        <span className="earning-target-icon" aria-hidden="true">
          <Icon name="wallet" size={20} />
        </span>
        <div>
          <h2 id="earning-target-title" className="earning-target-title">
            Earning target
          </h2>
          <p className="earning-target-copy">
            To cover the average monthly due of {formatMoney(monthlyDue, hidden)}
          </p>
        </div>
      </div>
      <dl className="earning-target-values">
        <div>
          <dt>Per day</dt>
          <dd>{formatMoney(targets.daily, hidden)}</dd>
        </div>
        <div>
          <dt>Per week</dt>
          <dd>{formatMoney(targets.weekly, hidden)}</dd>
        </div>
      </dl>
      <p className="earning-target-note">Based on spreading the monthly due across 30 days.</p>
    </section>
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
  forecast = [],
  receivablesForecast = [],
  summary,
  receivablesSummary,
  today,
  hidden,
  onToggleHidden,
  onAdd,
  onOpenDebt,
  onPay,
  onGoToDebts,
  onGoToPlan,
  onGoToReceivables,
  onLoadSample,
}) {
  const hasAmounts = debts.length > 0 || (receivablesSummary?.totalCount ?? 0) > 0
  const akinSummary = receivablesSummary ?? {
    totalRemaining: 0,
    totalCount: 0,
    activeCount: 0,
    settledCount: 0,
  }
  const currentMonth = today.slice(0, 7)
  const amountToPay = forecast.find((bucket) => bucket.key === currentMonth)?.total ?? 0
  const amountToReceive =
    receivablesForecast.find((bucket) => bucket.key === currentMonth)?.total ?? 0
  const showCashflow = summary.activeCount > 0 || akinSummary.activeCount > 0

  if (debts.length === 0) {
    return (
      <div className="page">
        <HomeHeader
          today={today}
          hidden={hidden}
          hasAmounts={hasAmounts}
          onToggleHidden={onToggleHidden}
        />
        <Welcome onAdd={onAdd} onLoadSample={onLoadSample} />
        {akinSummary.totalCount > 0 && (
          <AkinSnapshot summary={akinSummary} hidden={hidden} onOpen={onGoToReceivables} />
        )}
        {showCashflow && (
          <MonthlyCashflowSnapshot
            today={today}
            amountToPay={amountToPay}
            amountToReceive={amountToReceive}
            hidden={hidden}
            onOpen={onGoToPlan}
          />
        )}
      </div>
    )
  }

  const allPaid = summary.activeCount === 0
  const parts = formatMoneyParts(summary.totalRemaining, hidden)
  const active = summary.activeItems
  const weekEnd = addDays(today, 7)
  const weekItems = active.filter(
    ({ debt }) => debt.nextDueDate >= today && debt.nextDueDate <= weekEnd,
  )
  const weekIds = new Set(weekItems.map(({ debt }) => debt.id))
  const laterItems = active.filter(({ debt }) => !weekIds.has(debt.id))
  const dueSoon = (weekItems.length > 0 ? laterItems : active).slice(0, 4)
  const weekTotal = weekItems.reduce((sum, { debt }) => sum + defaultPaymentAmount(debt), 0)
  const monthlyCount = active.filter((item) => isRecurringFrequency(item.debt.frequency)).length
  const closest = summary.closestToDone

  return (
    <div className="page">
      <HomeHeader
        today={today}
        hidden={hidden}
        hasAmounts={hasAmounts}
        onToggleHidden={onToggleHidden}
      />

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
                <span className="hero-stat-value">
                  {summary.unrealisticCount > 0
                    ? '100+ years'
                    : formatMonthYear(summary.debtFreeDate)}
                </span>
                <span className="hero-stat-note">
                  {summary.unrealisticCount > 0
                    ? 'Check installment amounts'
                    : `${summary.countdown} · if on time`}
                </span>
              </div>
              <div>
                <span className="hero-stat-label">Avg. monthly due</span>
                <span className="hero-stat-value">{formatMoney(summary.monthlyCommitment, hidden)}</span>
                <span className="hero-stat-note">
                  {monthlyCount} recurring installment{monthlyCount === 1 ? '' : 's'}
                </span>
              </div>
            </div>
          </>
        )}
      </section>

      <EarningTargets monthlyDue={summary.monthlyCommitment} hidden={hidden} />

      {showCashflow && (
        <MonthlyCashflowSnapshot
          today={today}
          amountToPay={amountToPay}
          amountToReceive={amountToReceive}
          hidden={hidden}
          onOpen={onGoToPlan}
        />
      )}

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
        <section className="section week-section" aria-labelledby="week-title">
          <div className="section-head">
            <div>
              <h2 id="week-title" className="section-title">
                Due this week
              </h2>
              <p className="section-sub">
                {weekItems.length > 0
                  ? `Next 7 days · ${weekItems.length} payment${weekItems.length === 1 ? '' : 's'} · ${formatMoney(weekTotal, hidden)}`
                  : 'Next 7 days · walang due'}
              </p>
            </div>
            <button type="button" className="text-button" onClick={onGoToPlan}>
              Plan
              <Icon name="chevronRight" size={16} />
            </button>
          </div>

          {weekItems.length > 0 ? (
            <ul className="week-strip" aria-label="Payments due in the next 7 days">
              {weekItems.map(({ debt }) => {
                const info = dueInfo(debt.nextDueDate, today)
                const amount = defaultPaymentAmount(debt)
                return (
                  <li key={debt.id} className={`week-card week-card-${info.tone}`}>
                    <button
                      type="button"
                      className="week-card-main"
                      aria-label={`View details for ${debt.name}, ${info.label}`}
                      onClick={() => onOpenDebt(debt.id)}
                    >
                      <span className="week-date-line">
                        {formatDate(debt.nextDueDate, {
                          weekday: 'short',
                          month: 'short',
                          day: 'numeric',
                        })}
                      </span>
                      <span className="week-name">{debt.name}</span>
                      <span className="week-amount">{formatMoney(amount, hidden)}</span>
                    </button>
                    <button
                      type="button"
                      className="button button-pay button-sm week-pay"
                      aria-label={`Record payment for ${debt.name}`}
                      onClick={() => onPay(debt.id)}
                    >
                      Pay
                    </button>
                  </li>
                )
              })}
            </ul>
          ) : (
            <p className="week-clear">
              <span className="week-clear-icon" aria-hidden="true">
                <Icon name="check" size={16} />
              </span>
              Walang due sa susunod na 7 araw. Breathing room muna.
            </p>
          )}
        </section>
      )}

      <AkinSnapshot summary={akinSummary} hidden={hidden} onOpen={onGoToReceivables} />

      {dueSoon.length > 0 && (
        <section className="section" aria-labelledby="due-soon-title">
          <div className="section-head">
            <div>
              <h2 id="due-soon-title" className="section-title">
                {weekItems.length > 0 ? 'Up next' : 'Due soon'}
              </h2>
              <p className="section-sub">
                {weekItems.length > 0
                  ? 'Pagkatapos ng linggong ito, sorted by date.'
                  : 'Your next payments, sorted by date.'}
              </p>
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
