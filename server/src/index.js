import express from 'express';
import cookieParser from 'cookie-parser';
import authRoutes from './routes/auth.js';
import vaultRoutes from './routes/vault.js';
import { pool } from './db.js';

const app = express();
const PORT = Number(process.env.PORT || 8000);

app.set('trust proxy', 1);
app.disable('x-powered-by');
app.use(express.json({ limit: '1mb' }));
app.use(cookieParser());

app.get('/api/health', async (req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({ ok: true });
  } catch {
    res.status(503).json({ ok: false });
  }
});

app.use('/api/auth', authRoutes);
app.use('/api/vault', vaultRoutes);

app.use('/api', (req, res) => {
  res.status(404).json({ error: 'Route introuvable.' });
});

// Gestion centralisée des erreurs (JSON).
app.use((err, req, res, next) => {
  if (err?.code === 'LIMIT_FILE_SIZE') {
    return res.status(413).json({ error: 'Fichier trop volumineux (50 Mo max par fichier).' });
  }
  if (err?.code === 'LIMIT_FILE_COUNT' || err?.code === 'LIMIT_UNEXPECTED_FILE') {
    return res.status(400).json({ error: 'Trop de fichiers ou champ invalide (20 fichiers max).' });
  }
  console.error(err);
  if (res.headersSent) return next(err);
  res.status(500).json({ error: 'Erreur interne du serveur.' });
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`API prête sur http://0.0.0.0:${PORT}`);
});
