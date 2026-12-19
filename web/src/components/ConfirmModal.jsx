import Modal from './Modal.jsx';

export default function ConfirmModal({
  title,
  message,
  confirmLabel = 'Supprimer',
  busy = false,
  error = '',
  onConfirm,
  onClose,
}) {
  return (
    <Modal title={title} onClose={onClose}>
      <div className="confirm">
        <p className="confirm-text">{message}</p>
        {error && <p className="form-error">{error}</p>}
        <div className="form-actions">
          <button type="button" className="btn btn-ghost" onClick={onClose} disabled={busy}>
            Annuler
          </button>
          <button type="button" className="btn btn-danger" onClick={onConfirm} disabled={busy}>
            {busy ? 'Suppression…' : confirmLabel}
          </button>
        </div>
      </div>
    </Modal>
  );
}
