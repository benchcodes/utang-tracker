import { useEffect, useMemo, useRef, useState } from 'react'
import BottomNav from './components/shared/BottomNav.jsx'
import ConfirmDialog from './components/shared/ConfirmDialog.jsx'
import DebtFormModal from './pages/Utang/DebtFormModal.jsx'
import DetailModal from './pages/Utang/DetailModal.jsx'
import PaymentModal from './pages/Utang/PaymentModal.jsx'
import ReceivableDetailModal from './pages/SaAkin/ReceivableDetailModal.jsx'
import ReceivableFormModal from './pages/SaAkin/ReceivableFormModal.jsx'
import ReceivablePaymentModal from './pages/SaAkin/ReceivablePaymentModal.jsx'
import ReceiptModal from './components/shared/ReceiptModal.jsx'
import SettingsModal from './components/shared/SettingsModal.jsx'
import Toast from './components/shared/Toast.jsx'
import TopBar from './components/shared/TopBar.jsx'
import DebtsPage from './pages/Utang/DebtsPage.jsx'
import HomePage from './pages/Home/HomePage.jsx'
import PlanPage from './pages/Plan/PlanPage.jsx'
import ReceivablesPage from './pages/SaAkin/ReceivablesPage.jsx'
import { buildDueDatesIcs } from './lib/calendar.js'
import { formatLongDate, todayISO } from './lib/dates.js'
import {
  applyPayment,
  buildForecast,
  createDebt,
  editDebt,
  getType,
  isPaid,
  makeId,
  reapplyPayment,
  sortDebts,
  summarizeDebts,
  undoPayment,
} from './lib/debts.js'
import { formatMoney } from './lib/format.js'
import { applyServiceWorkerUpdate, UPDATE_READY_EVENT } from './lib/pwa.js'
import { buildReceipt } from './lib/receipts.js'
import {
  buildReceivableForecast,
  createReceivable,
  createSampleReceivables,
  editReceivable,
  isReceivableSettled,
  reapplyReceivablePayment,
  recordReceivablePayment,
  sortReceivables,
  summarizeReceivables,
  undoReceivablePayment,
} from './lib/receivables.js'
import { createSampleDebts } from './lib/sample.js'
import {
  createBackup,
  loadState,
  parseBackup,
  saveState,
} from './lib/storage.js'
import {
  applyThemeToDocument,
  loadTheme,
  normalizeTheme,
  saveTheme,
  THEME_KEY,
} from './lib/theme.js'

function downloadFile(filename, content, type) {
  try {
    const blob = new Blob([content], { type })
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = filename
    anchor.rel = 'noopener'
    anchor.style.display = 'none'
    document.body.appendChild(anchor)
    anchor.click()
    anchor.remove()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
    return true
  } catch {
    return false
  }
}

export default function App() {
  const [store, setStore] = useState(() => loadState())
  const [tab, setTab] = useState('home')
  const [debtFilter, setDebtFilter] = useState('all')
  const [modal, setModal] = useState(null)
  const [confirm, setConfirm] = useState(null)
  const [toast, setToast] = useState(null)
  const [pendingToast, setPendingToast] = useState(null)
  const [today, setToday] = useState(() => todayISO())
  const [theme, setTheme] = useState(() => loadTheme())
  const [systemDark, setSystemDark] = useState(
    () => window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false,
  )
  const [updateReady, setUpdateReady] = useState(false)
  const [updateDismissed, setUpdateDismissed] = useState(false)
  const [whatIf, setWhatIf] = useState({ monthlyExtra: '', lumpSum: '' })
  const mainRef = useRef(null)
  const showUpdateBar = updateReady && !updateDismissed

  useEffect(() => {
    saveState(store)
  }, [store])

  useEffect(() => {
    applyThemeToDocument(theme, { systemPrefersDark: systemDark })
  }, [theme, systemDark])

  useEffect(() => {
    const media = window.matchMedia?.('(prefers-color-scheme: dark)')
    if (!media) return undefined
    const onChange = (event) => setSystemDark(event.matches)
    media.addEventListener('change', onChange)
    return () => media.removeEventListener('change', onChange)
  }, [])

  useEffect(() => {
    const onStorage = (event) => {
      if (event.key === THEME_KEY || event.key === null) setTheme(loadTheme())
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])

  useEffect(() => {
    const onUpdateReady = () => {
      setUpdateReady(true)
      setUpdateDismissed(false)
    }
    window.addEventListener(UPDATE_READY_EVENT, onUpdateReady)
    return () => window.removeEventListener(UPDATE_READY_EVENT, onUpdateReady)
  }, [])

  const changeTheme = (nextTheme) => {
    const value = normalizeTheme(nextTheme)
    saveTheme(value)
    setTheme(value)
  }

  useEffect(() => {
    const refreshDate = () => {
      const now = todayISO()
      setToday((previous) => (previous === now ? previous : now))
    }
    const interval = window.setInterval(refreshDate, 60_000)
    const onVisibility = () => {
      if (!document.hidden) refreshDate()
    }
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      window.clearInterval(interval)
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [])

  const hidden = store.settings.hideAmounts
  const summary = useMemo(() => summarizeDebts(store.debts, today), [store.debts, today])
  const sortedDebts = useMemo(() => sortDebts(store.debts, today), [store.debts, today])
  const forecast = useMemo(() => buildForecast(store.debts, today), [store.debts, today])
  const receivablesSummary = useMemo(
    () => summarizeReceivables(store.receivables, today),
    [store.receivables, today],
  )
  const receivablesForecast = useMemo(
    () => buildReceivableForecast(store.receivables, today),
    [store.receivables, today],
  )
  const sortedReceivables = useMemo(() => sortReceivables(store.receivables), [store.receivables])

  const activeDebt = modal?.debtId
    ? store.debts.find((debt) => debt.id === modal.debtId) ?? null
    : null
  const activeReceivable = modal?.receivableId
    ? store.receivables.find((receivable) => receivable.id === modal.receivableId) ?? null
    : null

  const activeReceipt = useMemo(() => {
    if (modal?.type !== 'receipt') return null
    if (modal.kind === 'receive') {
      const receivable = store.receivables.find((entry) => entry.id === modal.receivableId) ?? null
      return buildReceipt('receive', receivable, modal.paymentId)
    }
    const debt = store.debts.find((entry) => entry.id === modal.debtId) ?? null
    return buildReceipt('utang', debt, modal.paymentId, {
      category: debt ? getType(debt.type).label : '',
    })
  }, [modal, store.debts, store.receivables])

  const notify = (message, action = null) => {
    setToast({ id: makeId('toast'), message, action })
  }

  const dismissToast = (id) => {
    setToast((previous) => (previous && previous.id === id ? null : previous))
  }

  const closeModal = () => setModal(null)

  const changeTab = (nextTab) => {
    setTab(nextTab)
    const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' })
  }

  const goToDebts = () => {
    setDebtFilter('all')
    changeTab('debts')
  }

  const openAdd = () => setModal({ type: 'form', debtId: null })
  const openDetail = (id) => setModal({ type: 'detail', debtId: id })
  const openPay = (id) => setModal({ type: 'payment', debtId: id })
  const openEdit = (id) => setModal({ type: 'form', debtId: id })
  const openAddReceivable = () => setModal({ type: 'recv-form', receivableId: null })
  const openReceivableDetail = (id) => setModal({ type: 'recv-detail', receivableId: id })
  const openReceivablePay = (id) => setModal({ type: 'recv-payment', receivableId: id })
  const openReceivableEdit = (id) => setModal({ type: 'recv-form', receivableId: id })
  const openSettings = () => setModal({ type: 'settings' })

  // Reopening a receipt from payment history pauses any visible toast (and its
  // Undo action) so it cannot cover the receipt in the top layer.
  const pauseToastForReceipt = () => {
    if (!toast) return
    setPendingToast(toast)
    setToast(null)
  }

  const openDebtReceipt = (debtId, paymentId) => {
    pauseToastForReceipt()
    setModal({
      type: 'receipt',
      kind: 'utang',
      debtId,
      paymentId,
      returnTo: { type: 'detail', debtId },
    })
  }

  const openReceivableReceipt = (receivableId, paymentId) => {
    pauseToastForReceipt()
    setModal({
      type: 'receipt',
      kind: 'receive',
      receivableId,
      paymentId,
      returnTo: { type: 'recv-detail', receivableId },
    })
  }

  const toggleHidden = () => {
    setStore((previous) => ({
      ...previous,
      settings: { ...previous.settings, hideAmounts: !previous.settings.hideAmounts },
    }))
  }

  const closeReceipt = () => {
    setModal(modal?.returnTo ?? null)
    if (pendingToast) {
      const nextToast = pendingToast
      setPendingToast(null)
      setToast(nextToast)
    }
  }

  function handleSaveDebt(input) {
    if (modal?.debtId) {
      const id = modal.debtId
      setStore((previous) => ({
        ...previous,
        debts: previous.debts.map((debt) => (debt.id === id ? editDebt(debt, input) : debt)),
      }))
      setDebtFilter('all')
      setModal(null)
      notify(`Na-update ang "${input.name}".`)
      return
    }
    const debt = createDebt(input)
    setStore((previous) => ({ ...previous, debts: [...previous.debts, debt] }))
    setDebtFilter('all')
    setModal(null)
    notify(`Na-add ang "${debt.name}".`)
  }

  function handlePaymentSubmit(input) {
    const id = modal?.debtId
    const target = store.debts.find((debt) => debt.id === id)
    if (!target) return
    let updated
    try {
      updated = applyPayment(target, input)
    } catch (error) {
      notify(error.message || 'Hindi ma-record ang payment.')
      return
    }
    const payment = updated.payments[0]
    const paymentId = payment.id
    const willBePaid = isPaid(updated)
    setStore((previous) => ({
      ...previous,
      debts: previous.debts.map((debt) => (debt.id === id ? updated : debt)),
    }))
    setPendingToast({
      id: makeId('toast'),
      message: willBePaid
        ? `Bayad na nang buo ang "${updated.name}"! 🎉`
        : `Na-record ang ${formatMoney(payment.amount)} sa "${updated.name}".`,
      action: {
        label: 'Undo',
        run: () => {
          setStore((previous) => ({
            ...previous,
            debts: previous.debts.map((debt) =>
              debt.id === id ? undoPayment(debt, paymentId) : debt,
            ),
          }))
          notify(`Na-undo ang payment sa "${updated.name}".`)
        },
      },
    })
    setToast(null)
    setModal({ type: 'receipt', kind: 'utang', debtId: id, paymentId })
  }

  function handleDeleteDebt(id) {
    const target = store.debts.find((debt) => debt.id === id)
    if (!target) return
    setConfirm({
      id: makeId('confirm'),
      title: `Delete "${target.name}"?`,
      message:
        'Mawawala rin ang payment history nito. Hindi ito maibabalik unless may backup ka.',
      confirmLabel: 'Delete utang',
      tone: 'danger',
      onConfirm: () => {
        const snapshot = target
        setStore((previous) => ({
          ...previous,
          debts: previous.debts.filter((debt) => debt.id !== id),
        }))
        setModal(null)
        notify(`Natanggal ang "${snapshot.name}".`, {
          label: 'Undo',
          run: () => {
            setStore((previous) =>
              previous.debts.some((debt) => debt.id === snapshot.id)
                ? previous
                : { ...previous, debts: [...previous.debts, snapshot] },
            )
            notify(`Naibalik ang "${snapshot.name}".`)
          },
        })
      },
    })
  }

  function handleDeletePayment(debtId, paymentId) {
    const target = store.debts.find((debt) => debt.id === debtId)
    const payment = target?.payments.find((entry) => entry.id === paymentId)
    if (!target || !payment) return
    setConfirm({
      id: makeId('confirm'),
      title: 'Delete this payment?',
      message: `${formatMoney(payment.amount)} on ${formatLongDate(payment.date)} will be removed and added back to the remaining balance.`,
      confirmLabel: 'Delete payment',
      tone: 'danger',
      onConfirm: () => {
        setStore((previous) => ({
          ...previous,
          debts: previous.debts.map((debt) =>
            debt.id === debtId ? undoPayment(debt, paymentId) : debt,
          ),
        }))
        setModal(null)
        notify(`Tinanggal ang ${formatMoney(payment.amount)} payment.`, {
          label: 'Undo',
          run: () => {
            setStore((previous) => ({
              ...previous,
              debts: previous.debts.map((debt) =>
                debt.id === debtId ? reapplyPayment(debt, payment) : debt,
              ),
            }))
            notify('Naibalik ang payment.')
          },
        })
      },
    })
  }

  function handleSaveReceivable(input) {
    if (modal?.receivableId) {
      const id = modal.receivableId
      setStore((previous) => ({
        ...previous,
        receivables: previous.receivables.map((receivable) =>
          receivable.id === id ? editReceivable(receivable, input) : receivable,
        ),
      }))
      setModal(null)
      notify(`Na-update ang "${input.name}".`)
      return
    }
    const receivable = createReceivable(input)
    setStore((previous) => ({
      ...previous,
      receivables: [...previous.receivables, receivable],
    }))
    setModal(null)
    notify(`Na-add ang "${receivable.name}" sa listahan.`)
  }

  function handleReceivablePaymentSubmit(input) {
    const id = modal?.receivableId
    const target = store.receivables.find((receivable) => receivable.id === id)
    if (!target) return
    let updated
    try {
      updated = recordReceivablePayment(target, input)
    } catch (error) {
      notify(error.message || 'Hindi ma-record ang payment.')
      return
    }
    const payment = updated.payments[0]
    const paymentId = payment.id
    const willSettle = isReceivableSettled(updated)
    setStore((previous) => ({
      ...previous,
      receivables: previous.receivables.map((receivable) =>
        receivable.id === id ? updated : receivable,
      ),
    }))
    setPendingToast({
      id: makeId('toast'),
      message: willSettle
        ? `Kumpleto na ang ${formatMoney(payment.amount)} mula kay ${updated.name}! 🎉`
        : `Na-record ang ${formatMoney(payment.amount)} mula kay ${updated.name}.`,
      action: {
        label: 'Undo',
        run: () => {
          setStore((previous) => ({
            ...previous,
            receivables: previous.receivables.map((receivable) =>
              receivable.id === id ? undoReceivablePayment(receivable, paymentId) : receivable,
            ),
          }))
          notify(`Na-undo ang payment mula kay ${updated.name}.`)
        },
      },
    })
    setToast(null)
    setModal({ type: 'receipt', kind: 'receive', receivableId: id, paymentId })
  }

  function handleDeleteReceivable(id) {
    const target = store.receivables.find((receivable) => receivable.id === id)
    if (!target) return
    setConfirm({
      id: makeId('confirm'),
      title: `Delete "${target.name}"?`,
      message:
        'Mawawala rin ang payment history nito. Hindi ito maibabalik unless may backup ka.',
      confirmLabel: 'Delete entry',
      tone: 'danger',
      onConfirm: () => {
        const snapshot = target
        setStore((previous) => ({
          ...previous,
          receivables: previous.receivables.filter((receivable) => receivable.id !== id),
        }))
        setModal(null)
        notify(`Natanggal ang "${snapshot.name}" sa listahan.`, {
          label: 'Undo',
          run: () => {
            setStore((previous) =>
              previous.receivables.some((receivable) => receivable.id === snapshot.id)
                ? previous
                : { ...previous, receivables: [...previous.receivables, snapshot] },
            )
            notify(`Naibalik ang "${snapshot.name}".`)
          },
        })
      },
    })
  }

  function handleDeleteReceivablePayment(receivableId, paymentId) {
    const target = store.receivables.find((receivable) => receivable.id === receivableId)
    const payment = target?.payments.find((entry) => entry.id === paymentId)
    if (!target || !payment) return
    setConfirm({
      id: makeId('confirm'),
      title: 'Delete this payment?',
      message: `${formatMoney(payment.amount)} received on ${formatLongDate(payment.date)} will be removed and added back to the remaining balance.`,
      confirmLabel: 'Delete payment',
      tone: 'danger',
      onConfirm: () => {
        setStore((previous) => ({
          ...previous,
          receivables: previous.receivables.map((receivable) =>
            receivable.id === receivableId
              ? undoReceivablePayment(receivable, paymentId)
              : receivable,
          ),
        }))
        setModal(null)
        notify(`Tinanggal ang ${formatMoney(payment.amount)} payment.`, {
          label: 'Undo',
          run: () => {
            setStore((previous) => ({
              ...previous,
              receivables: previous.receivables.map((receivable) =>
                receivable.id === receivableId
                  ? reapplyReceivablePayment(receivable, payment)
                  : receivable,
              ),
            }))
            notify('Naibalik ang payment.')
          },
        })
      },
    })
  }

  function loadSamples() {
    const samples = createSampleDebts(today)
    const sampleReceivables = createSampleReceivables(today)
    setStore((previous) => ({
      ...previous,
      debts: samples,
      receivables: sampleReceivables,
    }))
    setDebtFilter('all')
    setModal(null)
    notify('Naka-load ang sample utang at may utang sa akin. I-edit o palitan anytime.')
  }

  function handleLoadSample() {
    if (store.debts.length === 0 && store.receivables.length === 0) {
      loadSamples()
      return
    }
    setConfirm({
      id: makeId('confirm'),
      title: 'Replace with sample data?',
      message:
        'Papalitan ang lahat ng utang at may utang sa akin sa device na ito ng sample data. Mag-export muna ng backup kung kailangan mo ang lumang data.',
      confirmLabel: 'Replace with samples',
      tone: 'danger',
      onConfirm: loadSamples,
    })
  }

  function handleClearAll() {
    if (store.debts.length === 0 && store.receivables.length === 0) return
    const snapshot = { debts: store.debts, receivables: store.receivables }
    setConfirm({
      id: makeId('confirm'),
      title: 'Clear all data?',
      message:
        'Mabubura lahat ng utang, may utang sa akin, at payment history sa device na ito. Hindi na ito maibabalik.',
      confirmLabel: 'Clear everything',
      tone: 'danger',
      onConfirm: () => {
        setStore((previous) => ({ ...previous, debts: [], receivables: [] }))
        setDebtFilter('all')
        setModal(null)
        notify('Nabura lahat ng data.', {
          label: 'Undo',
          run: () => {
            setStore((previous) =>
              previous.debts.length > 0 || previous.receivables.length > 0
                ? previous
                : { ...previous, ...snapshot },
            )
            notify('Naibalik ang data.')
          },
        })
      },
    })
  }

  function exportBackup() {
    const filename = `utang-tracker-backup-${today}.json`
    const ok = downloadFile(filename, createBackup(store), 'application/json')
    return { ok, filename }
  }

  function exportCalendar() {
    const { content, eventCount } = buildDueDatesIcs(store.debts, today)
    if (eventCount === 0) return { ok: false, filename: '', eventCount: 0 }
    const filename = `utang-due-dates-${today}.ics`
    const ok = downloadFile(filename, content, 'text/calendar;charset=utf-8')
    return { ok, filename, eventCount }
  }

  function handleCalendarFromPlan() {
    const result = exportCalendar()
    if (result.ok) {
      notify(
        `Na-download ang ${result.filename} (${result.eventCount} due dates). Buksan ang file para idagdag sa calendar.`,
      )
    } else {
      notify('Hindi ma-export ang calendar file ngayon. Subukan ulit.')
    }
  }

  async function importBackup(file) {
    if (file.size > 5_000_000) {
      throw new Error('Masyadong malaki ang backup file (max 5 MB).')
    }
    const text = await file.text()
    const parsed = parseBackup(text)
    setStore((previous) => ({
      ...previous,
      debts: parsed.debts,
      receivables: parsed.receivables,
      settings: parsed.settings,
    }))
    setDebtFilter('all')
    setModal(null)
    const skipped = parsed.skipped > 0 ? ` (${parsed.skipped} invalid entry skipped)` : ''
    notify(
      `Na-import ang ${parsed.debts.length} utang at ${parsed.receivables.length} sa may utang sa akin${skipped}.`,
    )
    return parsed
  }

  function focusMain(event) {
    event.preventDefault()
    mainRef.current?.focus()
  }

  return (
    <>
      <a className="skip-link" href="#main-content" onClick={focusMain}>
        Skip to content
      </a>

      <div className={`app${showUpdateBar ? ' has-update-bar' : ''}`} id="app-shell">
        <TopBar
          onOpenSettings={openSettings}
          updateReady={showUpdateBar}
          onRefreshUpdate={applyServiceWorkerUpdate}
          onDismissUpdate={() => setUpdateDismissed(true)}
        />

        <main id="main-content" ref={mainRef} tabIndex={-1} className="app-main">
          {tab === 'home' && (
            <HomePage
              key="home"
              debts={store.debts}
              forecast={forecast}
              receivablesForecast={receivablesForecast}
              summary={summary}
              today={today}
              hidden={hidden}
              onToggleHidden={toggleHidden}
              onAdd={openAdd}
              onOpenDebt={openDetail}
              onPay={openPay}
              onGoToDebts={goToDebts}
              onGoToPlan={() => changeTab('plan')}
              onGoToReceivables={() => changeTab('receivables')}
              receivablesSummary={receivablesSummary}
              onLoadSample={handleLoadSample}
            />
          )}
          {tab === 'debts' && (
            <DebtsPage
              key="debts"
              debts={store.debts}
              sortedDebts={sortedDebts}
              summary={summary}
              today={today}
              hidden={hidden}
              filter={debtFilter}
              onFilterChange={setDebtFilter}
              onAdd={openAdd}
              onOpenDebt={openDetail}
              onPay={openPay}
              onLoadSample={handleLoadSample}
            />
          )}
          {tab === 'receivables' && (
            <ReceivablesPage
              key="receivables"
              receivables={store.receivables}
              sortedReceivables={sortedReceivables}
              summary={receivablesSummary}
              today={today}
              hidden={hidden}
              onAdd={openAddReceivable}
              onOpenReceivable={openReceivableDetail}
              onPay={openReceivablePay}
              onLoadSample={handleLoadSample}
            />
          )}
          {tab === 'plan' && (
            <PlanPage
              key="plan"
              debts={store.debts}
              receivableForecast={receivablesForecast}
              summary={summary}
              forecast={forecast}
              today={today}
              hidden={hidden}
              onAdd={openAdd}
              onOpenDebt={openDetail}
              onPay={openPay}
              onExportCalendar={handleCalendarFromPlan}
              whatIf={whatIf}
              onChangeWhatIf={setWhatIf}
            />
          )}
        </main>

        <BottomNav tab={tab} onChange={changeTab} />
      </div>

      {modal?.type === 'form' && (!modal.debtId || activeDebt) && (
        <DebtFormModal
          key={modal.debtId ?? 'new-utang'}
          debt={modal.debtId ? activeDebt : null}
          today={today}
          onClose={closeModal}
          onSave={handleSaveDebt}
        />
      )}
      {modal?.type === 'payment' && activeDebt && (
        <PaymentModal
          key={`pay-${activeDebt.id}`}
          debt={activeDebt}
          today={today}
          onClose={closeModal}
          onSubmit={handlePaymentSubmit}
        />
      )}
      {modal?.type === 'detail' && activeDebt && (
        <DetailModal
          key={`detail-${activeDebt.id}`}
          debt={activeDebt}
          today={today}
          onClose={closeModal}
          onEdit={openEdit}
          onPay={openPay}
          onDeleteDebt={handleDeleteDebt}
          onDeletePayment={handleDeletePayment}
          onViewReceipt={openDebtReceipt}
        />
      )}
      {modal?.type === 'recv-form' && (!modal.receivableId || activeReceivable) && (
        <ReceivableFormModal
          key={modal.receivableId ?? 'new-receivable'}
          receivable={modal.receivableId ? activeReceivable : null}
          onClose={closeModal}
          onSave={handleSaveReceivable}
        />
      )}
      {modal?.type === 'recv-payment' && activeReceivable && !isReceivableSettled(activeReceivable) && (
        <ReceivablePaymentModal
          key={`recv-pay-${activeReceivable.id}`}
          receivable={activeReceivable}
          today={today}
          onClose={closeModal}
          onSubmit={handleReceivablePaymentSubmit}
        />
      )}
      {modal?.type === 'recv-detail' && activeReceivable && (
        <ReceivableDetailModal
          key={`recv-detail-${activeReceivable.id}`}
          receivable={activeReceivable}
          today={today}
          onClose={closeModal}
          onEdit={openReceivableEdit}
          onPay={openReceivablePay}
          onDeleteReceivable={handleDeleteReceivable}
          onDeletePayment={handleDeleteReceivablePayment}
          onViewReceipt={openReceivableReceipt}
        />
      )}
      {modal?.type === 'receipt' && activeReceipt && (
        <ReceiptModal
          key={`receipt-${activeReceipt.kind}-${activeReceipt.paymentId}`}
          receipt={activeReceipt}
          onClose={closeReceipt}
        />
      )}
      {modal?.type === 'settings' && (
        <SettingsModal
          hidden={hidden}
          hasData={store.debts.length > 0 || store.receivables.length > 0}
          hasActive={summary.activeCount > 0}
          theme={theme}
          systemDark={systemDark}
          updateReady={updateReady}
          onClose={closeModal}
          onToggleHidden={toggleHidden}
          onChangeTheme={changeTheme}
          onExportBackup={exportBackup}
          onImportBackup={importBackup}
          onLoadSample={handleLoadSample}
          onClearAll={handleClearAll}
          onExportCalendar={exportCalendar}
          onRefreshApp={applyServiceWorkerUpdate}
        />
      )}
      {confirm && (
        <ConfirmDialog
          key={confirm.id}
          title={confirm.title}
          message={confirm.message}
          confirmLabel={confirm.confirmLabel}
          tone={confirm.tone}
          onConfirm={confirm.onConfirm}
          onClose={() => setConfirm(null)}
        />
      )}
      {toast && <Toast key={toast.id} toast={toast} onDismiss={dismissToast} />}
    </>
  )
}
