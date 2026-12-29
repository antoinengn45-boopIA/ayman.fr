import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api } from '../api.js';
import { LinkIcon, LockIcon } from '../components/Icons.jsx';

export default function SecretLink({ refreshAuth }) {
  const { token } = useParams();
  const navigate = useNavigate();
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    api
      .secretLogin(token)
      .then(async () => {
        await refreshAuth();
        if (active) navigate('/espace', { replace: true });
      })
      .catch((err) => {
        if (active) setError(err.message || 'Lien secret invalide ou expiré.');
      });
    return () => {
      active = false;
    };
  }, [token, navigate, refreshAuth]);

  return (
    <div className="center-page">
      <div className="auth-card auth-card-center">
        {error ? (
          <>
            <span className="auth-icon danger">
              <LockIcon />
            </span>
            <h1>Lien invalide</h1>
            <p className="auth-subtitle">{error}</p>
            <Link to="/connexion" className="btn btn-primary btn-block">
              Se connecter avec un mot de passe
            </Link>
          </>
        ) : (
          <>
            <span className="auth-icon">
              <LinkIcon />
            </span>
            <h1>Vérification du lien…</h1>
            <p className="auth-subtitle">Connexion à ton espace privé en cours.</p>
            <div className="spinner" />
          </>
        )}
      </div>
    </div>
  );
}
