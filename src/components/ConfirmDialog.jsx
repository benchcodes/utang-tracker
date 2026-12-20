import Icon from './Icon.jsx'
import Modal from './Modal.jsx'

export default function ConfirmDialog({
  title,
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  tone = 'danger',
  onConfirm,
  onClose,
}) {
  return (
    <Modal labelledBy="confirm-title" onClose={onClose} hideClose className="modal-confirm-dialog">
      <div className="confirm-body">
        <span className={`confirm-icon confirm-icon-${tone}`} aria-hidden="true">
          <Icon name={tone === 'danger' ? 'alert' : 'info'} size={24} />
        </span>
        <h1 id="confirm-title" className="modal-title confirm-title">
          {title}
        </h1>
        <p className="confirm-message">{message}</p>
      </div>
      <footer className="modal-foot">
        <button type="button" className="button button-secondary" data-autofocus onClick={onClose}>
          {cancelLabel}
        </button>
        <button
          type="button"
          className={`button ${tone === 'danger' ? 'button-danger' : 'button-primary'}`}
          onClick={() => {
            onConfirm?.()
            onClose?.()
          }}
        >
          {confirmLabel}
        </button>
      </footer>
    </Modal>
  )
}
