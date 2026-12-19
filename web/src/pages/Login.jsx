import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { api } from '../api.js';
import { ArrowLeftIcon, LockIcon } from '../components/Icons.jsx';

export default function Login({ auth, refreshAuth }) {
  const navigate = useNavigate();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (auth.loading) {
    return (
      <div className="center-page">
        <div className="spinner" />
      </div>
    );
  }

  if (auth.authenticated) {
    return <Navigate to="/espace" replace />;
  }

  const setupMode = !auth.configured;

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    if (setupMode) {
      if (password.length < 6) {
        setError('Le mot de passe doit contenir au moins 6 caractères.');
        return;
      }
      if (password !== confirm) {
        setError('Les deux mots de passe ne correspondent pas.');
        return;
      }
    }
    setBusy(true);
    try {
      if (setupMode) await api.setup(password);
      else await api.login(password);
      await refreshAuth();
      navigate('/espace', { replace: true });
    } catch (err) {
      setError(err.message || 'Connexion impossible.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="center-page">
      <div className="auth-card">
        <Link to="/" className="back-link">
          <ArrowLeftIcon /> Retour à l’accueil
        </Link>
        <span className="auth-icon">
          <LockIcon />
        </span>
        <h1>{setupMode ? 'Crée ton accès privé' : 'Connexion'}</h1>
        <p className="auth-subtitle">
          {setupMode
            ? 'Première utilisation : choisis le mot de passe qui protégera tes dossiers et fichiers.'
            : 'Entre ton mot de passe pour accéder à tes dossiers et fichiers.'}
        </p>

        <form className="form" onSubmit={handleSubmit}>
          <label className="field">
            <span>{setupMode ? 'Nouveau mot de passe' : 'Mot de passe'}</span>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete={setupMode ? 'new-password' : 'current-password'}
              autoFocus
              required
            />
          </label>
          {setupMode && (
            <label className="field">
              <span>Confirme le mot de passe</span>
              <input
                type="password"
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                autoComplete="new-password"
                required
              />
            </label>
          )}
          {error && <p className="form-error">{error}</p>}
          <button type="submit" className="btn btn-primary btn-block" disabled={busy || !password}>
            {busy
              ? 'Un instant…'
              : setupMode
                ? 'Créer mon espace'
                : 'Se connecter'}
          </button>
        </form>

        <p className="auth-hint">
          Tu as un lien secret ? Ouvre-le directement pour entrer sans mot de passe.
        </p>
      </div>
    </div>
  );
}
