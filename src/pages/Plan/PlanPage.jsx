import { useMemo, useState } from 'react'
import {
  daysInMonth,
  diffDays,
  formatDate,
  formatMonthKey,
  formatMonthYear,
  monthKeyToParts,
} from '../../lib/dates.js'
import { getType } from '../../lib/debts.js'
import {
  formatAmountInput,
  formatMoney,
  parseAmountInput,
  sanitizeAmountInput,
} from '../../lib/format.js'
import { simulateExtraPayments } from '../../lib/whatif.js'
import Icon from '../../components/shared/Icon.jsx'
import ProgressBar from '../../components/shared/ProgressBar.jsx'
import TypeTile from '../../components/shared/TypeTile.jsx'

const MONTHS_PREVIEW = 6
const FAR_PAYOFF_DAYS = 36_600

function formatPayoffMonth(iso, today, options, shortLabel = false) {
  if (iso && today && diffDays(today, iso) > FAR_PAYOFF_DAYS) {
    return shortLabel ? '100+ yrs' : '100+ years'
  }
  return formatMonthYear(iso, options)
}

function parseWhatIfAmount(raw) {
  const text = String(raw ?? '').trim()
  if (!text) return 0
  const normalized = text.endsWith('.') ? text.slice(0, -1) : text
  const value = parseAmountInput(normalized || '0')
  return Number.isFinite(value) ? value : 0
}

function savedLabel(monthsSaved, daysSaved) {
  if (monthsSaved > 0) return `${monthsSaved} month${monthsSaved === 1 ? '' : 's'} earlier`
  if (daysSaved > 0) return `${daysSaved} day${daysSaved === 1 ? '' : 's'} earlier`
  return 'Same finish month'
}

function earlierLabel(item) {
  if (item.monthsEarlier > 0) {
    return `${item.monthsEarlier} month${item.monthsEarlier === 1 ? '' : 's'} earlier`
  }
  if (item.daysEarlier > 0) {
    return `${item.daysEarlier} day${item.daysEarlier === 1 ? '' : 's'} earlier`
  }
  return ''
}

function deltaLabel(item) {
  if (item.monthsEarlier > 0) return `−${item.monthsEarlier} mo`
  if (item.daysEarlier > 0) return `−${item.daysEarlier} d`
  return ''
}

function combineForecasts(paymentForecast, receivableForecast, today) {
  const buckets = new Map()
  const getBucket = (key) => {
    if (!buckets.has(key)) {
      buckets.set(key, {
        key,
        total: 0,
        received: 0,
        items: [],
        incomingItems: [],
        isCurrent: key === today.slice(0, 7),
      })
    }
    return buckets.get(key)
  }

  for (const bucket of paymentForecast) {
    const combined = getBucket(bucket.key)
    combined.total = bucket.total
    combined.items = bucket.items
  }
  for (const bucket of receivableForecast) {
    const combined = getBucket(bucket.key)
    combined.received = bucket.total
    combined.incomingItems = bucket.items
  }

  return [...buckets.values()].sort((a, b) => a.key.localeCompare(b.key))
}

function WhatIfSimulator({
  whatIf,
  onChangeWhatIf,
  summary,
  simulation,
  monthlyValue,
  lumpValue,
  whatIfActive,
  hidden,
  today,
}) {
  const monthlyMax = Math.max(5000, Math.ceil(monthlyValue / 1000) * 1000)
  const monthlySliderValue = Math.min(monthlyValue, monthlyMax)
  const monthlyPercent = monthlyMax > 0 ? (monthlySliderValue / monthlyMax) * 100 : 0
  const lumpMax = Math.max(1000, Math.ceil(summary.totalRemaining / 1000) * 1000)
  const lumpSliderValue = Math.min(lumpValue, lumpMax)
  const lumpPercent = lumpMax > 0 ? (lumpSliderValue / lumpMax) * 100 : 0
  const lumpStep = lumpMax >= 5000 ? 500 : 100
  const lumpOver = lumpValue > summary.totalRemaining + 0.004
  const hasAnyInput = monthlyValue > 0 || lumpValue > 0

  const setField = (field, value) => onChangeWhatIf({ ...whatIf, [field]: value })

  const handleAmountChange = (field) => (event) => {
    setField(field, sanitizeAmountInput(event.target.value))
  }

  const handleAmountBlur = (field) => () => {
    const value = parseWhatIfAmount(whatIf[field])
    setField(field, value > 0 ? formatAmountInput(value) : '')
  }

  const handleSlider = (field) => (event) => {
    const next = Number(event.target.value)
    const value = Number.isFinite(next) ? Math.round(next) : 0
    setField(field, value > 0 ? String(value) : '')
  }

  const reset = () => onChangeWhatIf({ monthlyExtra: '', lumpSum: '' })

  return (
    <section
      className={`whatif-card${whatIfActive ? ' whatif-card-active' : ''}`}
      aria-labelledby="whatif-title"
    >
      <header className="whatif-head">
        <span className="whatif-icon" aria-hidden="true">
          <Icon name="sliders" size={21} />
        </span>
        <div className="whatif-head-text">
          <p className="eyebrow whatif-eyebrow">Extra payment</p>
          <h2 id="whatif-title" className="whatif-title">
            What-if simulator
          </h2>
          <p className="whatif-sub">
            Subukan ang dagdag bayad — live na magbabago ang plan sa baba.
          </p>
        </div>
        {hasAnyInput && (
          <button type="button" className="whatif-reset" onClick={reset}>
            <Icon name="undo" size={15} />
            Reset
          </button>
        )}
      </header>

      <div className="whatif-fields">
        <div className="whatif-field">
          <div className="whatif-field-head">
            <label className="whatif-label" htmlFor="whatif-monthly">
              Dagdag bawat buwan
            </label>
            <div className="whatif-money">
              <span className="whatif-peso" aria-hidden="true">
                ₱
              </span>
              <input
                id="whatif-monthly"
                className="whatif-input"
                type="text"
                inputMode="decimal"
                autoComplete="off"
                placeholder="0"
                value={whatIf.monthlyExtra}
                onChange={handleAmountChange('monthlyExtra')}
                onBlur={handleAmountBlur('monthlyExtra')}
              />
            </div>
          </div>
          <input
            type="range"
            className="whatif-range"
            min="0"
            max={monthlyMax}
            step="100"
            value={monthlySliderValue}
            onChange={handleSlider('monthlyExtra')}
            aria-label="Dagdag bawat buwan slider"
            aria-valuetext={formatMoney(monthlySliderValue, hidden)}
            style={{ '--range-fill': `${monthlyPercent}%` }}
          />
          <div className="whatif-scale" aria-hidden="true">
            <span>₱0</span>
            <span>{formatMoney(monthlyMax, hidden)}</span>
          </div>
        </div>

        <div className="whatif-field">
          <div className="whatif-field-head">
            <label className="whatif-label" htmlFor="whatif-lump">
              One-time lump sum
            </label>
            <div className="whatif-money">
              <span className="whatif-peso" aria-hidden="true">
                ₱
              </span>
              <input
                id="whatif-lump"
                className="whatif-input"
                type="text"
                inputMode="decimal"
                autoComplete="off"
                placeholder="0"
                value={whatIf.lumpSum}
                onChange={handleAmountChange('lumpSum')}
                onBlur={handleAmountBlur('lumpSum')}
              />
            </div>
          </div>
          <input
            type="range"
            className="whatif-range"
            min="0"
            max={lumpMax}
            step={lumpStep}
            value={lumpSliderValue}
            onChange={handleSlider('lumpSum')}
            aria-label="One-time lump sum slider"
            aria-valuetext={formatMoney(lumpSliderValue, hidden)}
            style={{ '--range-fill': `${lumpPercent}%` }}
          />
          <div className="whatif-scale" aria-hidden="true">
            <span>₱0</span>
            <span>{formatMoney(lumpMax, hidden)}</span>
          </div>
          {lumpOver && (
            <p className="whatif-hint" role="status">
              <Icon name="info" size={15} />
              <span>
                Mas malaki sa total na balanse — {formatMoney(simulation.lumpSumApplied, hidden)}{' '}
                lang ang gagamitin.
              </span>
            </p>
          )}
        </div>
      </div>

      <div className="whatif-result" aria-live="polite">
        {whatIfActive ? (
          <>
            <div className="whatif-outcome">
              <div className="whatif-outcome-copy">
                <p className="whatif-outcome-label">Bagong debt-free</p>
                <p className="whatif-outcome-date">
                  {simulation.isDebtFreeToday
                    ? 'Ngayon na'
                    : formatPayoffMonth(simulation.debtFreeDate, today)}
                </p>
                <p className="whatif-outcome-sub">
                  Base: {formatPayoffMonth(simulation.baselineDebtFreeDate, today)} ·{' '}
                  {simulation.isDebtFreeToday
                    ? 'buo nang bayad sa what-if na ito'
                    : `${simulation.countdown} from today`}
                </p>
              </div>
              <span
                className={`whatif-saving${
                  simulation.monthsSaved > 0 || simulation.daysSaved > 0
                    ? ''
                    : ' whatif-saving-flat'
                }`}
              >
                {savedLabel(simulation.monthsSaved, simulation.daysSaved)}
              </span>
            </div>
            <dl className="whatif-stats">
              <div>
                <dt>Dagdag / buwan</dt>
                <dd>{monthlyValue > 0 ? formatMoney(monthlyValue, hidden) : 'Wala'}</dd>
              </div>
              <div>
                <dt>One-time</dt>
                <dd>
                  {simulation.lumpSumApplied > 0
                    ? formatMoney(simulation.lumpSumApplied, hidden)
                    : 'Wala'}
                </dd>
              </div>
              <div>
                <dt>Total extra na nagamit</dt>
                <dd>{formatMoney(simulation.extraTotal, hidden)}</dd>
              </div>
            </dl>
            <p className="whatif-result-note">
              <Icon name="spark" size={15} />
              <span>
                Naka-preview sa payoff order at monthly forecast sa baba. Hindi naka-save ang
                what-if.
              </span>
            </p>
          </>
        ) : (
          <div className="whatif-empty">
            <span className="whatif-empty-icon" aria-hidden="true">
              <Icon name="spark" size={18} />
            </span>
            <p>
              <strong>Subukan ang extra bayad.</strong> I-slide o i-type ang dagdag bawat buwan /
              one-time lump sum para makita ang bagong finish line at payoff order.
            </p>
          </div>
        )}
      </div>

      <p className="whatif-note">
        <Icon name="info" size={16} />
        <span>
          Lump sum applied today sa unang utang sa payoff order; extra monthly added buwan-buwan
          sa susunod na priority. Kasama ang regular installments at overdue catch-up. Walang
          interest o fees.
        </span>
      </p>
    </section>
  )
}

function PaymentCalendar({ forecast, today, hidden }) {
  const currentMonth = today.slice(0, 7)
  const months = [...new Set([currentMonth, ...forecast.map((bucket) => bucket.key)])]
    .filter((key) => key >= currentMonth)
    .sort()
  const [month, setMonth] = useState(currentMonth)
  const selectedMonth = months.includes(month) ? month : (months[0] ?? currentMonth)
  const [selectedDate, setSelectedDate] = useState(today)
  const monthIndex = months.indexOf(selectedMonth)
  const bucket = forecast.find((item) => item.key === selectedMonth)
  const parts = monthKeyToParts(selectedMonth)
  const dayCount = parts ? daysInMonth(parts.year, parts.month) : 0
  const leadingDays = parts ? new Date(parts.year, parts.month - 1, 1).getDay() : 0
  const cells = [
    ...Array(leadingDays).fill(null),
    ...Array.from({ length: dayCount }, (_, index) => index + 1),
  ]
  while (cells.length % 7 !== 0) cells.push(null)

  const paymentsByDate = new Map()
  for (const payment of bucket?.items ?? []) {
    const items = paymentsByDate.get(payment.date) ?? []
    items.push({ ...payment, direction: 'pay' })
    paymentsByDate.set(payment.date, items)
  }
  for (const payment of bucket?.incomingItems ?? []) {
    if (!payment.date) continue
    const items = paymentsByDate.get(payment.date) ?? []
    items.push({ ...payment, direction: 'receive' })
    paymentsByDate.set(payment.date, items)
  }

  const activeDate =
    selectedDate.slice(0, 7) === selectedMonth ? selectedDate : `${selectedMonth}-01`
  const selectedPayments = paymentsByDate.get(activeDate) ?? []
  const selectedPayTotal = selectedPayments
    .filter((payment) => payment.direction === 'pay')
    .reduce((sum, payment) => sum + payment.amount, 0)
  const selectedReceiveTotal = selectedPayments
    .filter((payment) => payment.direction === 'receive')
    .reduce((sum, payment) => sum + payment.amount, 0)

  function moveMonth(direction) {
    const nextMonth = months[monthIndex + direction]
    if (!nextMonth) return
    setMonth(nextMonth)
    setSelectedDate(`${nextMonth}-01`)
  }

  return (
    <div className="cashflow-calendar" aria-label="Monthly cash flow calendar">
      <header className="cashflow-calendar-head">
        <button
          type="button"
          className="cashflow-calendar-nav"
          aria-label="Previous month"
          disabled={monthIndex <= 0}
          onClick={() => moveMonth(-1)}
        >
          <Icon name="chevronRight" size={18} className="icon-flip" />
        </button>
        <div className="cashflow-calendar-summary">
          <h3>{formatMonthKey(selectedMonth)}</h3>
          <p>
            <span>Pay {formatMoney(bucket?.total ?? 0, hidden)}</span>
            <span>Receive {formatMoney(bucket?.received ?? 0, hidden)}</span>
          </p>
        </div>
        <button
          type="button"
          className="cashflow-calendar-nav"
          aria-label="Next month"
          disabled={monthIndex < 0 || monthIndex >= months.length - 1}
          onClick={() => moveMonth(1)}
        >
          <Icon name="chevronRight" size={18} />
        </button>
      </header>

      <div className="cashflow-weekdays" aria-hidden="true">
        {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((day) => (
          <span key={day}>{day}</span>
        ))}
      </div>
      <div className="cashflow-days" role="group" aria-label={formatMonthKey(selectedMonth)}>
        {cells.map((day, index) => {
          if (day === null) {
            return <span key={`empty-${index}`} className="cashflow-day-empty" aria-hidden="true" />
          }
          const date = `${selectedMonth}-${String(day).padStart(2, '0')}`
          const payments = paymentsByDate.get(date) ?? []
          const isToday = date === today
          return (
            <button
              key={date}
              type="button"
              className={`cashflow-day${date === activeDate ? ' cashflow-day-selected' : ''}${isToday ? ' cashflow-day-today' : ''}${payments.length ? ' cashflow-day-has-payments' : ''}`}
              aria-pressed={date === activeDate}
              aria-label={`${formatDate(date, { month: 'long', day: 'numeric', year: 'numeric' })}${payments.length ? `, ${payments.length} cash flow item${payments.length === 1 ? '' : 's'}` : ', no cash flow items'}`}
              onClick={() => setSelectedDate(date)}
            >
              <span>{day}</span>
              {payments.length > 0 && (
                <span className="cashflow-day-count" aria-hidden="true">
                  {payments.length}
                </span>
              )}
            </button>
          )
        })}
      </div>

      <section className="cashflow-day-details" aria-live="polite">
        <div className="cashflow-day-head">
          <h4>{formatDate(activeDate, { weekday: 'long', month: 'long', day: 'numeric' })}</h4>
          {selectedPayments.length > 0 && (
            <span className="cashflow-day-totals">
              <strong>Pay {formatMoney(selectedPayTotal, hidden)}</strong>
              <strong>Receive {formatMoney(selectedReceiveTotal, hidden)}</strong>
            </span>
          )}
        </div>
        {selectedPayments.length === 0 ? (
          <p className="cashflow-day-empty">Walang cash flow sa araw na ito.</p>
        ) : (
          <ul className="cashflow-payment-list">
            {selectedPayments.map((payment, index) => (
              <li
                key={`${payment.debtId ?? payment.receivableId}-${index}`}
                className={payment.direction === 'receive' ? 'cashflow-payment-income' : ''}
              >
                <span>{payment.direction === 'receive' ? `Receive · ${payment.name}` : payment.name}</span>
                <strong>
                  {payment.direction === 'receive' ? '+' : '−'}
                  {formatMoney(payment.amount, hidden)}
                </strong>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}

function MonthlyCashflow({ forecast, today, hidden, whatIfActive }) {
  const [showAllMonths, setShowAllMonths] = useState(false)
  const visibleMonths = showAllMonths ? forecast : forecast.slice(0, MONTHS_PREVIEW)
  const maxForecastTotal = Math.max(
    1,
    ...forecast.map((bucket) => bucket.total + bucket.received),
  )

  if (forecast.length === 0) return null

  return (
    <section className="section" aria-labelledby="forecast-title">
      <div className="section-head">
        <div>
          <h2 id="forecast-title" className="section-title">
            Calendar & monthly cash flow
          </h2>
          <p className="section-sub">See how much you need to pay and should receive each month.</p>
        </div>
        {whatIfActive && (
          <span className="preview-badge">
            <Icon name="spark" size={13} />
            What-if
          </span>
        )}
      </div>

      <PaymentCalendar forecast={forecast} today={today} hidden={hidden} />
      <h3 className="forecast-breakdown-title">Monthly breakdown</h3>
      <div className="month-list">
        {visibleMonths.map((bucket, index) => {
          const barPercent = Math.max(
            6,
            Math.round(((bucket.total + bucket.received) / maxForecastTotal) * 100),
          )
          const itemCount = bucket.items.length + bucket.incomingItems.length
          return (
            <details
              key={bucket.key}
              className={`month-card${bucket.isCurrent ? ' month-card-current' : ''}${whatIfActive ? ' month-card-whatif' : ''}`}
              open={index === 0 ? true : undefined}
            >
              <summary>
                <span className="month-summary-main">
                  <span className="month-name">{formatMonthKey(bucket.key)}</span>
                  {bucket.isCurrent && <span className="month-badge">This month</span>}
                  <span className="month-count">
                    {itemCount} item{itemCount === 1 ? '' : 's'}
                  </span>
                </span>
                <span className="month-cashflow-totals">
                  <span>
                    <span>Pay</span>
                    <strong>{formatMoney(bucket.total, hidden)}</strong>
                  </span>
                  <span>
                    <span>Receive</span>
                    <strong>{formatMoney(bucket.received, hidden)}</strong>
                  </span>
                </span>
                <Icon name="chevronDown" size={18} className="month-chevron" />
                <span className="month-bar" aria-hidden="true">
                  <span style={{ width: `${barPercent}%` }} />
                </span>
              </summary>
              <div className="month-flow-groups">
                {bucket.items.length > 0 && (
                  <div className="month-flow-group">
                    <h4>
                      Need to pay <strong>{formatMoney(bucket.total, hidden)}</strong>
                    </h4>
                    <ul className="month-items">
                      {bucket.items.map((item, itemIndex) => (
                        <li key={`${item.debtId}-${itemIndex}`} className="month-item">
                          <TypeTile type={item.type} size="sm" />
                          <span className="month-item-main">
                            <span className="month-item-name">{item.name}</span>
                            <span className="month-item-date">
                              {formatDate(item.date, { month: 'short', day: 'numeric' })}
                              {item.kind === 'extra'
                                ? ' · Extra'
                                : item.kind === 'lump'
                                  ? ' · Lump sum'
                                  : ''}
                              {item.isLast ? ' · Last payment' : ''}
                            </span>
                          </span>
                          <span className="month-item-amount">{formatMoney(item.amount, hidden)}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                {bucket.incomingItems.length > 0 && (
                  <div className="month-flow-group month-flow-incoming">
                    <h4>
                      Should receive <strong>{formatMoney(bucket.received, hidden)}</strong>
                    </h4>
                    <ul className="month-items">
                      {bucket.incomingItems.map((item, itemIndex) => (
                        <li
                          key={`${item.receivableId}-${itemIndex}`}
                          className="month-item month-item-income"
                        >
                          <span className="month-income-icon" aria-hidden="true">
                            <Icon name="coins" size={17} />
                          </span>
                          <span className="month-item-main">
                            <span className="month-item-name">{item.name}</span>
                            <span className="month-item-date">
                              {item.date
                                ? formatDate(item.date, { month: 'short', day: 'numeric' })
                                : 'Monthly · no due date'}
                              {item.isLast ? ' · Final payment' : ''}
                            </span>
                          </span>
                          <span className="month-item-amount">{formatMoney(item.amount, hidden)}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            </details>
          )
        })}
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
          {whatIfActive
            ? 'What-if changes payments only. Monthly receivables are projected from their schedule; overdue amounts are planned for this month.'
            : 'Projection assumes payments are made on schedule and no extra interest or fees are added. Monthly receivables are estimates, not guaranteed income.'}
        </span>
      </p>
    </section>
  )
}

export default function PlanPage({
  debts,
  receivableForecast = [],
  summary,
  forecast,
  today,
  hidden,
  onAdd,
  onOpenDebt,
  onPay,
  onExportCalendar,
  whatIf = { monthlyExtra: '', lumpSum: '' },
  onChangeWhatIf = () => {},
}) {
  const hasActive = summary.activeCount > 0
  const monthlyValue = parseWhatIfAmount(whatIf.monthlyExtra)
  const lumpValue = parseWhatIfAmount(whatIf.lumpSum)
  const simulation = useMemo(
    () =>
      simulateExtraPayments(debts, today, {
        monthlyExtra: monthlyValue,
        lumpSum: lumpValue,
      }),
    [debts, today, monthlyValue, lumpValue],
  )
  const whatIfActive = hasActive && simulation.hasExtra
  const displayDebtFreeDate = whatIfActive ? simulation.debtFreeDate : summary.debtFreeDate
  const displayForecast = whatIfActive ? simulation.forecast : forecast
  const cashflowForecast = useMemo(
    () => combineForecasts(displayForecast, receivableForecast, today),
    [displayForecast, receivableForecast, today],
  )
  const displayPayoffOrder = whatIfActive
    ? simulation.payoffOrder
    : summary.payoffOrder.map(({ debt, projection }) => ({
        debt,
        finalDate: projection.finalDate,
        baselineFinalDate: projection.finalDate,
        monthsEarlier: 0,
        daysEarlier: 0,
        extraApplied: 0,
      }))
  const todayDebtFree = whatIfActive && simulation.debtFreeDate <= today
  const displayLong =
    Boolean(displayDebtFreeDate) && diffDays(today, displayDebtFreeDate) > FAR_PAYOFF_DAYS

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <p className="eyebrow">Kailan matatapos?</p>
          <h1 className="page-title">Payoff plan</h1>
          <p className="page-sub">When each utang is due — and when you&apos;re finally done.</p>
        </div>
      </header>

      {debts.length === 0 && cashflowForecast.length === 0 && (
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
          <section className={`plan-summary${whatIfActive ? ' plan-summary-whatif' : ''}`} aria-labelledby="plan-date-title">
            <div className="plan-summary-orb" aria-hidden="true" />
            <p className="eyebrow plan-eyebrow" id="plan-date-title">
              {whatIfActive ? 'Debt-free by · What-if' : 'Debt-free by'}
            </p>
            <p className="plan-date">
              {todayDebtFree ? 'Ngayon na' : formatPayoffMonth(displayDebtFreeDate, today)}
            </p>
            <p className="plan-countdown">
              {displayLong
                ? 'Check installment amounts'
                : whatIfActive
                  ? todayDebtFree
                    ? 'Buo nang bayad sa what-if na ito.'
                    : `${simulation.countdown} from today · with extra`
                  : `${summary.countdown} from today · if you pay on time`}
            </p>
            <div className="plan-stats">
              <div>
                <span className="plan-stat-label">Total remaining</span>
                <span className="plan-stat-value">{formatMoney(summary.totalRemaining, hidden)}</span>
              </div>
              <div>
                <span className="plan-stat-label">Avg. monthly due</span>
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

          <WhatIfSimulator
            whatIf={whatIf}
            onChangeWhatIf={onChangeWhatIf}
            summary={summary}
            simulation={simulation}
            monthlyValue={monthlyValue}
            lumpValue={lumpValue}
            whatIfActive={whatIfActive}
            hidden={hidden}
            today={today}
          />

          <section className="section" aria-labelledby="order-title">
            <div className="section-head">
              <div>
                <h2 id="order-title" className="section-title">
                  Payoff order
                </h2>
                <p className="section-sub">
                  {whatIfActive
                    ? 'With your extra payment — soonest finish to last.'
                    : 'From the soonest finish to the last one.'}
                </p>
              </div>
              {whatIfActive && (
                <span className="preview-badge">
                  <Icon name="spark" size={13} />
                  What-if
                </span>
              )}
            </div>

            <ol className="timeline">
              {displayPayoffOrder.map((item, index) => {
                const { debt } = item
                const infoLabel =
                  debt.nextDueDate < today
                    ? 'Overdue since'
                    : debt.nextDueDate === today
                      ? 'Due today'
                      : 'Next due'
                const paidPercent =
                  debt.totalAmount > 0
                    ? Math.min(
                        100,
                        Math.max(
                          0,
                          ((debt.totalAmount - debt.remainingBalance) / debt.totalAmount) * 100,
                        ),
                      )
                    : 0
                const delta = whatIfActive ? deltaLabel(item) : ''
                return (
                  <li
                    key={debt.id}
                    className={`timeline-item${debt.nextDueDate < today ? ' timeline-item-overdue' : ''}${whatIfActive ? ' timeline-item-whatif' : ''}`}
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
                        <span className="timeline-date-group">
                          {delta && (
                            <span
                              className="timeline-delta"
                              aria-label={earlierLabel(item)}
                              title={earlierLabel(item)}
                            >
                              {delta}
                            </span>
                          )}
                          <span className="timeline-date">
                            {formatPayoffMonth(
                              item.finalDate,
                              today,
                              { month: 'short', year: 'numeric' },
                              true,
                            )}
                          </span>
                        </span>
                      </div>
                      <p className="timeline-meta">
                        <span>{formatMoney(debt.remainingBalance, hidden)} left</span>
                        <span className="due-sep" aria-hidden="true">
                          ·
                        </span>
                        {whatIfActive ? (
                          <span>
                            {item.extraApplied > 0
                              ? `${formatMoney(item.extraApplied, hidden)} extra`
                              : 'Regular schedule'}
                          </span>
                        ) : (
                          <span>
                            {summary.payoffOrder[index]?.projection.paymentsLeft} payment
                            {summary.payoffOrder[index]?.projection.paymentsLeft === 1 ? '' : 's'}
                          </span>
                        )}
                      </p>
                      <ProgressBar
                        value={paidPercent}
                        label={`${debt.name}: ${Math.round(paidPercent)}% paid`}
                        tone={`type-${getType(debt.type).id}`}
                        className="timeline-progress"
                      />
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
      <MonthlyCashflow
        forecast={cashflowForecast}
        today={today}
        hidden={hidden}
        whatIfActive={whatIfActive}
      />
    </div>
  )
}
