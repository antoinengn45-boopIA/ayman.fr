import { useEffect, useState } from 'react';
import { api } from '../api.js';
import Modal from './Modal.jsx';
import { CheckIcon, CopyIcon, LinkIcon, LockIcon } from './Icons.jsx';

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand('copy');
    } catch {
      /* ignore */
    }
    document.body.removeChild(ta);
    return true;
  }
}

export default function SettingsModal({ onClose }) {
  const [link, setLink] = useState(null);
  const [linkError, setLinkError] = useState('');
  const [copied, setCopied] = useState(false);
  const [confirmRegen, setConfirmRegen] = useState(false);
  const [regenBusy, setRegenBusy] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordBusy, setPasswordBusy] = useState(false);
  const [passwordError, setPasswordError] = useState('');
  const [passwordSuccess, setPasswordSuccess] = useState('');

  useEffect(() => {
    let active = true;
    api
      .secretLink()
      .then((result) => {
        if (active) setLink(result);
      })
      .catch((err) => {
        if (active) setLinkError(err.message || 'Impossible de charger le lien secret.');
      });
    return () => {
      active = false;
    };
  }, []);

  const fullUrl = link ? `${window.location.origin}${link.path}` : '';

  async function handleCopy() {
    if (!fullUrl) return;
    await copyText(fullUrl);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  }

  async function handleRegenerate() {
    setRegenBusy(true);
    setLinkError('');
    try {
      const result = await api.regenerateSecretLink();
      setLink(result);
      setConfirmRegen(false);
    } catch (err) {
      setLinkError(err.message || 'Régénération impossible.');
    } finally {
      setRegenBusy(false);
    }
  }

  async function handlePasswordSubmit(e) {
    e.preventDefault();
    setPasswordError('');
    setPasswordSuccess('');
    if (newPassword.length < 6) {
      setPasswordError('Le nouveau mot de passe doit contenir au moins 6 caractères.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError('Les deux nouveaux mots de passe ne correspondent pas.');
      return;
    }
    setPasswordBusy(true);
    try {
      await api.changePassword(currentPassword, newPassword);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setPasswordSuccess('Mot de passe modifié.');
    } catch (err) {
      setPasswordError(err.message || 'Modification impossible.');
    } finally {
      setPasswordBusy(false);
    }
  }

  return (
    <Modal title="Paramètres" onClose={onClose} width="560px">
      <section className="settings-section">
        <h3>
          <LinkIcon /> Lien secret
        </h3>
        <p className="settings-text">
          Ce lien permet d’accéder à ton espace sans mot de passe. Garde-le privé. Le régénérer
          invalide immédiatement l’ancien.
        </p>
        {linkError && <p className="form-error">{linkError}</p>}
        {link ? (
          <>
            <div className="secret-link-row">
              <input type="text" readOnly value={fullUrl} onFocus={(e) => e.target.select()} />
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={handleCopy}
                title="Copier le lien"
              >
                {copied ? <CheckIcon /> : <CopyIcon />}
                {copied ? 'Copié' : 'Copier'}
              </button>
            </div>
            {confirmRegen ? (
              <div className="regen-confirm">
                <span>Régénérer le lien ? L’ancien ne fonctionnera plus.</span>
                <div className="form-actions">
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => setConfirmRegen(false)}
                    disabled={regenBusy}
                  >
                    Annuler
                  </button>
                  <button
                    type="button"
                    className="btn btn-danger btn-sm"
                    onClick={handleRegenerate}
                    disabled={regenBusy}
                  >
                    {regenBusy ? 'Régénération…' : 'Confirmer'}
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => setConfirmRegen(true)}
              >
                Régénérer le lien
              </button>
            )}
          </>
        ) : (
          !linkError && <div className="spinner" />
        )}
      </section>

      <section className="settings-section">
        <h3>
          <LockIcon /> Changer le mot de passe
        </h3>
        <form className="form" onSubmit={handlePasswordSubmit}>
          <label className="field">
            <span>Mot de passe actuel</span>
            <input
              type="password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              autoComplete="current-password"
              required
            />
          </label>
          <div className="field-row">
            <label className="field">
              <span>Nouveau mot de passe</span>
              <input
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                autoComplete="new-password"
                required
              />
            </label>
            <label className="field">
              <span>Confirmation</span>
              <input
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                autoComplete="new-password"
                required
              />
            </label>
          </div>
          {passwordError && <p className="form-error">{passwordError}</p>}
          {passwordSuccess && <p className="form-success">{passwordSuccess}</p>}
          <div className="form-actions">
            <button
              type="submit"
              className="btn btn-primary"
              disabled={passwordBusy || !currentPassword || !newPassword}
            >
              {passwordBusy ? 'Modification…' : 'Modifier le mot de passe'}
            </button>
          </div>
        </form>
      </section>
    </Modal>
  );
}
