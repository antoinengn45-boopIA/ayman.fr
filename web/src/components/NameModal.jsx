import { useState } from 'react';
import Modal from './Modal.jsx';

export default function NameModal({
  title,
  label,
  initialValue = '',
  placeholder,
  confirmLabel = 'Valider',
  busy = false,
  error = '',
  onSubmit,
  onClose,
}) {
  const [value, setValue] = useState(initialValue);

  function handleSubmit(e) {
    e.preventDefault();
    onSubmit(value);
  }

  return (
    <Modal title={title} onClose={onClose}>
      <form className="form" onSubmit={handleSubmit}>
        <label className="field">
          <span>{label}</span>
          <input
            type="text"
            value={value}
            placeholder={placeholder}
            autoFocus
            maxLength={200}
            onChange={(e) => setValue(e.target.value)}
          />
        </label>
        {error && <p className="form-error">{error}</p>}
        <div className="form-actions">
          <button type="button" className="btn btn-ghost" onClick={onClose} disabled={busy}>
            Annuler
          </button>
          <button type="submit" className="btn btn-primary" disabled={busy || !value.trim()}>
            {busy ? 'Enregistrement…' : confirmLabel}
          </button>
        </div>
      </form>
    </Modal>
  );
}
