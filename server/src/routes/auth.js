import { Router } from 'express';
import {
  SESSION_COOKIE,
  hashPassword,
  verifyPassword,
  getSetting,
  setSetting,
  createSession,
  isValidSession,
  deleteSession,
  requireAuth,
  sessionCookieOptions,
  timingSafeEqualStrings,
} from '../auth.js';
import { query } from '../db.js';

const router = Router();
const MIN_PASSWORD = 6;

// Limitation simple des tentatives de connexion par IP.
const attempts = new Map();
const MAX_ATTEMPTS = 10;
const WINDOW_MS = 5 * 60 * 1000;

function isThrottled(ip) {
  const entry = attempts.get(ip);
  if (!entry) return false;
  if (Date.now() > entry.resetAt) {
    attempts.delete(ip);
    return false;
  }
  return entry.count >= MAX_ATTEMPTS;
}

function recordFailure(ip) {
  const entry = attempts.get(ip);
  if (!entry || Date.now() > entry.resetAt) {
    attempts.set(ip, { count: 1, resetAt: Date.now() + WINDOW_MS });
  } else {
    entry.count += 1;
  }
}

function clearFailures(ip) {
  attempts.delete(ip);
}

router.get('/status', async (req, res, next) => {
  try {
    const passwordHash = await getSetting('password_hash');
    const token = req.cookies?.[SESSION_COOKIE];
    const authenticated = token ? await isValidSession(token) : false;
    res.json({ configured: Boolean(passwordHash), authenticated });
  } catch (err) {
    next(err);
  }
});

router.post('/setup', async (req, res, next) => {
  try {
    const existing = await getSetting('password_hash');
    if (existing) {
      return res.status(409).json({ error: 'Un mot de passe est déjà configuré.' });
    }
    const password = String(req.body?.password || '');
    if (password.length < MIN_PASSWORD) {
      return res.status(400).json({
        error: `Le mot de passe doit contenir au moins ${MIN_PASSWORD} caractères.`,
      });
    }
    await setSetting('password_hash', hashPassword(password));
    const token = await createSession();
    res.cookie(SESSION_COOKIE, token, sessionCookieOptions());
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

router.post('/login', async (req, res, next) => {
  try {
    const ip = req.ip || 'unknown';
    if (isThrottled(ip)) {
      return res.status(429).json({
        error: 'Trop de tentatives. Réessaie dans quelques minutes.',
      });
    }
    const passwordHash = await getSetting('password_hash');
    if (!passwordHash) {
      return res.status(409).json({ error: 'Aucun mot de passe configuré.' });
    }
    const password = String(req.body?.password || '');
    if (!verifyPassword(password, passwordHash)) {
      recordFailure(ip);
      return res.status(401).json({ error: 'Mot de passe incorrect.' });
    }
    clearFailures(ip);
    const token = await createSession();
    res.cookie(SESSION_COOKIE, token, sessionCookieOptions());
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

router.post('/logout', async (req, res, next) => {
  try {
    await deleteSession(req.cookies?.[SESSION_COOKIE]);
    res.clearCookie(SESSION_COOKIE, { path: '/' });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

router.post('/password', requireAuth, async (req, res, next) => {
  try {
    const currentPassword = String(req.body?.currentPassword || '');
    const newPassword = String(req.body?.newPassword || '');
    const passwordHash = await getSetting('password_hash');
    if (!verifyPassword(currentPassword, passwordHash)) {
      return res.status(401).json({ error: 'Mot de passe actuel incorrect.' });
    }
    if (newPassword.length < MIN_PASSWORD) {
      return res.status(400).json({
        error: `Le nouveau mot de passe doit contenir au moins ${MIN_PASSWORD} caractères.`,
      });
    }
    await setSetting('password_hash', hashPassword(newPassword));
    await query('DELETE FROM sessions WHERE token <> $1', [req.sessionToken]);
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

router.post('/secret/:token', async (req, res, next) => {
  try {
    const stored = await getSetting('secret_token');
    if (!stored || !timingSafeEqualStrings(stored, req.params.token)) {
      return res.status(404).json({ error: 'Lien secret invalide ou expiré.' });
    }
    const token = await createSession();
    res.cookie(SESSION_COOKIE, token, sessionCookieOptions());
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

export default router;
