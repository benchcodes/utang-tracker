import Icon from './Icon.jsx'

export default function TopBar({ onOpenSettings }) {
  return (
    <header className="topbar">
      <div className="brand">
        <span className="brand-mark" aria-hidden="true">
          <span className="brand-peso">₱</span>
          <span className="brand-dot" />
        </span>
        <span className="brand-name">Utang Tracker</span>
      </div>
      <button
        type="button"
        className="topbar-button"
        aria-label="Open settings and data options"
        onClick={onOpenSettings}
      >
        <Icon name="settings" size={21} />
      </button>
    </header>
  )
}
