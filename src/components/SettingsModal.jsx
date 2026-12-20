import { useRef, useState } from 'react'
import Icon from '../components/Icon.jsx'
import Modal from '../components/Modal.jsx'

export default function SettingsModal({
  hidden,
  hasDebts,
  hasActive,
  onClose,
  onToggleHidden,
  onExportBackup,
  onImportBackup,
  onLoadSample,
  onClearAll,
  onExportCalendar,
}) {
  const fileRef = useRef(null)
  const [notice, setNotice] = useState(null)
  const [busy, setBusy] = useState(false)

  function showNotice(tone, text) {
    setNotice({ tone, text })
  }

  function handleBackup() {
    const result = onExportBackup()
    if (result?.ok) {
      showNotice('ok', `Na-download ang ${result.filename}. Keep it somewhere safe.`)
    } else {
      showNotice('error', 'Hindi na-download ang backup. Subukan ulit.')
    }
  }

  function handleCalendar() {
    const result = onExportCalendar()
    if (result?.ok) {
      showNotice(
        'ok',
        `Na-download ang ${result.filename} (${result.eventCount} due date${result.eventCount === 1 ? '' : 's'}). Buksan ang file para idagdag sa calendar.`,
      )
    } else {
      showNotice('error', 'Hindi ma-export ang calendar file ngayon. Subukan ulit.')
    }
  }

  async function handleFile(event) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    setBusy(true)
    setNotice(null)
    try {
      await onImportBackup(file)
    } catch (error) {
      showNotice('error', error?.message || 'Hindi ma-import ang backup file.')
    } finally {
      setBusy(false)
    }
  }

  const noticeId = 'settings-notice'

  return (
    <Modal labelledBy="settings-title" onClose={onClose}>
      <header className="modal-head">
        <p className="modal-eyebrow">Utang Tracker</p>
        <h1 id="settings-title" className="modal-title">
          Settings &amp; data
        </h1>
        <p className="modal-sub">Your utang stays private, on this device.</p>
      </header>

      <div className="modal-body settings-body">
        {notice && (
          <p
            id={noticeId}
            className={`settings-notice settings-notice-${notice.tone}`}
            role={notice.tone === 'error' ? 'alert' : 'status'}
          >
            <Icon name={notice.tone === 'error' ? 'alert' : 'check'} size={17} />
            <span>{notice.text}</span>
          </p>
        )}

        <section className="settings-group" aria-labelledby="settings-privacy-title">
          <h2 id="settings-privacy-title" className="settings-heading">
            Privacy
          </h2>
          <label className="pref-row" htmlFor="hide-amounts-switch">
            <span className="pref-icon" aria-hidden="true">
              <Icon name="eyeOff" size={19} />
            </span>
            <span className="pref-text">
              <span className="pref-title">Hide amounts</span>
              <span className="pref-desc">Mask balances on the Home and Utang screens.</span>
            </span>
            <input
              id="hide-amounts-switch"
              type="checkbox"
              role="switch"
              className="switch"
              checked={hidden}
              onChange={onToggleHidden}
            />
          </label>
        </section>

        <section className="settings-group" aria-labelledby="settings-backup-title">
          <h2 id="settings-backup-title" className="settings-heading">
            Backup &amp; restore
          </h2>
          <p className="settings-desc">
            Save a JSON copy of your utang and payment history, or restore one from a file.
          </p>
          <div className="settings-actions">
            <button type="button" className="button button-secondary button-block" onClick={handleBackup}>
              <Icon name="download" size={18} />
              Export backup (.json)
            </button>
            <button
              type="button"
              className="button button-secondary button-block"
              onClick={() => fileRef.current?.click()}
              disabled={busy}
            >
              <Icon name="upload" size={18} />
              {busy ? 'Importing…' : 'Import backup'}
            </button>
            <input
              ref={fileRef}
              id="import-backup-file"
              className="visually-hidden"
              type="file"
              accept="application/json,.json"
              tabIndex={-1}
              aria-hidden="true"
              onChange={handleFile}
            />
          </div>
        </section>

        <section className="settings-group" aria-labelledby="settings-reminders-title">
          <h2 id="settings-reminders-title" className="settings-heading">
            Payment reminders
          </h2>
          <p className="settings-desc">
            Add your next 12 due dates to your phone calendar, with a 1-day reminder for each.
          </p>
          <button
            type="button"
            className="button button-secondary button-block"
            onClick={handleCalendar}
            disabled={!hasActive}
          >
            <Icon name="calendarPlus" size={18} />
            Add due dates to calendar
          </button>
          {!hasActive && (
            <p className="field-hint field-hint-tight">
              Add an active utang first para may due dates na mailalagay.
            </p>
          )}
        </section>

        <section className="settings-group" aria-labelledby="settings-data-title">
          <h2 id="settings-data-title" className="settings-heading">
            Sample &amp; reset
          </h2>
          <div className="settings-actions">
            <button type="button" className="button button-secondary button-block" onClick={onLoadSample}>
              <Icon name="spark" size={18} />
              {hasDebts ? 'Replace with sample data' : 'Load sample data'}
            </button>
            <button
              type="button"
              className="button button-danger-ghost button-block"
              onClick={onClearAll}
              disabled={!hasDebts}
            >
              <Icon name="trash" size={18} />
              Clear all data
            </button>
          </div>
        </section>

        <section className="settings-group" aria-labelledby="settings-install-title">
          <h2 id="settings-install-title" className="settings-heading">
            Use it like an app
          </h2>
          <div className="install-card">
            <span className="pref-icon" aria-hidden="true">
              <Icon name="smartphone" size={19} />
            </span>
            <div>
              <p className="pref-title">Add to Home screen</p>
              <p className="settings-desc">
                Open your browser menu (⋮ or Share) and choose <strong>Add to Home screen</strong>{' '}
                or <strong>Install app</strong>. After the first load, Utang Tracker works offline.
              </p>
            </div>
          </div>
        </section>

        <div className="privacy-note">
          <Icon name="shield" size={19} />
          <p>
            <strong>Nasa device mo lang ang data.</strong> There is no account, server, or
            tracking. If you clear browser data, export a backup first.
          </p>
        </div>
      </div>

      <footer className="modal-foot">
        <button type="button" className="button button-primary" onClick={onClose}>
          Done
        </button>
      </footer>
    </Modal>
  )
}
