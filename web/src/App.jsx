import { useCallback, useEffect, useState } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { api } from './api.js';
import Home from './pages/Home.jsx';
import Login from './pages/Login.jsx';
import Vault from './pages/Vault.jsx';
import SecretLink from './pages/SecretLink.jsx';

export default function App() {
  const [auth, setAuth] = useState({
    loading: true,
    configured: false,
    authenticated: false,
  });

  const refreshAuth = useCallback(async () => {
    try {
      const status = await api.status();
      setAuth({
        loading: false,
        configured: status.configured,
        authenticated: status.authenticated,
      });
      return status;
    } catch {
      setAuth({ loading: false, configured: true, authenticated: false });
      return null;
    }
  }, []);

  useEffect(() => {
    refreshAuth();
  }, [refreshAuth]);

  return (
    <Routes>
      <Route path="/" element={<Home auth={auth} />} />
      <Route path="/connexion" element={<Login auth={auth} refreshAuth={refreshAuth} />} />
      <Route path="/espace" element={<Vault auth={auth} refreshAuth={refreshAuth} />} />
      <Route path="/s/:token" element={<SecretLink refreshAuth={refreshAuth} />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
