import Icon from './Icon.jsx'

export default function TopBar({
  onOpenSettings,
  updateReady = false,
  onRefreshUpdate,
  onDismissUpdate,
}) {
  return (
    <header className="topbar">
      <div className="topbar-main">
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
      </div>

      {updateReady && (
        <div className="update-bar" role="status">
          <span className="update-bar-icon" aria-hidden="true">
            <Icon name="spark" size={17} />
          </span>
          <p className="update-bar-text">
            <strong>May bagong version.</strong> Refresh para ma-update.
          </p>
          <button type="button" className="update-bar-refresh" onClick={onRefreshUpdate}>
            Refresh
          </button>
          <button
            type="button"
            className="update-bar-dismiss"
            aria-label="Dismiss update notice"
            onClick={onDismissUpdate}
          >
            <Icon name="close" size={16} />
          </button>
        </div>
      )}
    </header>
  )
}
