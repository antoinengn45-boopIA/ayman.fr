import { Router } from 'express';
import multer from 'multer';
import crypto from 'node:crypto';
import { query } from '../db.js';
import { getSetting, setSetting, requireAuth } from '../auth.js';

const router = Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 50 * 1024 * 1024, files: 20 },
});

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function cleanName(value) {
  const name = String(value ?? '').trim();
  if (!name) return { error: 'Le nom ne peut pas être vide.' };
  if (name.length > 200) return { error: 'Le nom est trop long (200 caractères max).' };
  if (/[\\/]/.test(name)) return { error: 'Le nom ne peut pas contenir de slash.' };
  return { name };
}

// null = racine, undefined = valeur invalide.
function folderIdParam(value) {
  if (value === undefined || value === null || value === '' || value === 'null') return null;
  if (!UUID_RE.test(String(value))) return undefined;
  return String(value);
}

async function getBreadcrumb(folder) {
  const crumbs = [];
  let current = folder;
  let guard = 0;
  while (current && guard++ < 100) {
    crumbs.unshift({ id: current.id, name: current.name });
    if (!current.parent_id) break;
    const { rows } = await query(
      'SELECT id, name, parent_id FROM folders WHERE id = $1',
      [current.parent_id]
    );
    current = rows[0] || null;
  }
  return crumbs;
}

/* ============ Contenu d'un dossier ============ */

router.get('/items', requireAuth, async (req, res, next) => {
  try {
    const folderId = folderIdParam(req.query.folderId);
    if (folderId === undefined) {
      return res.status(400).json({ error: 'Dossier invalide.' });
    }

    let folder = null;
    if (folderId) {
      const { rows } = await query(
        'SELECT id, name, parent_id, created_at FROM folders WHERE id = $1',
        [folderId]
      );
      if (!rows.length) return res.status(404).json({ error: 'Dossier introuvable.' });
      folder = rows[0];
    }

    const foldersResult = await query(
      `SELECT id, name, parent_id, created_at, updated_at FROM folders
       WHERE parent_id IS NOT DISTINCT FROM $1::uuid
       ORDER BY lower(name)`,
      [folderId]
    );
    const filesResult = await query(
      `SELECT id, folder_id, name, mime_type, size, created_at, updated_at FROM files
       WHERE folder_id IS NOT DISTINCT FROM $1::uuid
       ORDER BY lower(name)`,
      [folderId]
    );

    res.json({
      folder,
      breadcrumb: folder ? await getBreadcrumb(folder) : [],
      folders: foldersResult.rows,
      files: filesResult.rows.map((file) => ({ ...file, size: Number(file.size) })),
    });
  } catch (err) {
    next(err);
  }
});

/* ============ Dossiers ============ */

router.post('/folders', requireAuth, async (req, res, next) => {
  try {
    const { name, error } = cleanName(req.body?.name);
    if (error) return res.status(400).json({ error });
    const parentId = folderIdParam(req.body?.parentId);
    if (parentId === undefined) return res.status(400).json({ error: 'Dossier parent invalide.' });
    if (parentId) {
      const parent = await query('SELECT id FROM folders WHERE id = $1', [parentId]);
      if (!parent.rows.length) return res.status(404).json({ error: 'Dossier parent introuvable.' });
    }
    const { rows } = await query(
      `INSERT INTO folders (name, parent_id) VALUES ($1, $2::uuid)
       RETURNING id, name, parent_id, created_at, updated_at`,
      [name, parentId]
    );
    res.status(201).json(rows[0]);
  } catch (err) {
    next(err);
  }
});

router.patch('/folders/:id', requireAuth, async (req, res, next) => {
  try {
    if (!UUID_RE.test(req.params.id)) return res.status(400).json({ error: 'Dossier invalide.' });
    const { name, error } = cleanName(req.body?.name);
    if (error) return res.status(400).json({ error });
    const { rows } = await query(
      `UPDATE folders SET name = $1, updated_at = now() WHERE id = $2
       RETURNING id, name, parent_id, created_at, updated_at`,
      [name, req.params.id]
    );
    if (!rows.length) return res.status(404).json({ error: 'Dossier introuvable.' });
    res.json(rows[0]);
  } catch (err) {
    next(err);
  }
});

router.delete('/folders/:id', requireAuth, async (req, res, next) => {
  try {
    if (!UUID_RE.test(req.params.id)) return res.status(400).json({ error: 'Dossier invalide.' });
    const { rows } = await query('DELETE FROM folders WHERE id = $1 RETURNING id', [req.params.id]);
    if (!rows.length) return res.status(404).json({ error: 'Dossier introuvable.' });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

/* ============ Fichiers ============ */

router.post('/files', requireAuth, upload.array('files', 20), async (req, res, next) => {
  try {
    const folderId = folderIdParam(req.body?.folderId);
    if (folderId === undefined) return res.status(400).json({ error: 'Dossier invalide.' });
    if (folderId) {
      const parent = await query('SELECT id FROM folders WHERE id = $1', [folderId]);
      if (!parent.rows.length) return res.status(404).json({ error: 'Dossier introuvable.' });
    }
    const uploaded = Array.isArray(req.files) ? req.files : [];
    if (!uploaded.length) return res.status(400).json({ error: 'Aucun fichier reçu.' });

    const created = [];
    for (const file of uploaded) {
      let originalName = file.originalname || 'fichier';
      try {
        // Multer décode les noms en latin1 : on rétablit l'UTF-8 (accents, etc.).
        const utf8 = Buffer.from(originalName, 'latin1').toString('utf8');
        if (!utf8.includes('\uFFFD')) originalName = utf8;
      } catch {
        /* garde le nom original */
      }
      const { name, error } = cleanName(originalName);
      if (error) return res.status(400).json({ error });

      const { rows } = await query(
        `INSERT INTO files (folder_id, name, mime_type, size, content)
         VALUES ($1::uuid, $2, $3, $4, $5)
         RETURNING id, folder_id, name, mime_type, size, created_at, updated_at`,
        [
          folderId,
          name,
          file.mimetype || 'application/octet-stream',
          file.size,
          file.buffer,
        ]
      );
      created.push({ ...rows[0], size: Number(rows[0].size) });
    }
    res.status(201).json(created);
  } catch (err) {
    next(err);
  }
});

router.get('/files/:id/download', requireAuth, async (req, res, next) => {
  try {
    if (!UUID_RE.test(req.params.id)) return res.status(400).json({ error: 'Fichier invalide.' });
    const { rows } = await query('SELECT name, mime_type, content FROM files WHERE id = $1', [
      req.params.id,
    ]);
    if (!rows.length) return res.status(404).json({ error: 'Fichier introuvable.' });
    const file = rows[0];
    const asciiName = file.name.replace(/[^\x20-\x7E]/g, '_').replace(/["\\]/g, '_');
    res.setHeader('Content-Type', file.mime_type || 'application/octet-stream');
    res.setHeader('Content-Length', file.content.length);
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${asciiName}"; filename*=UTF-8''${encodeURIComponent(file.name)}`
    );
    res.end(file.content);
  } catch (err) {
    next(err);
  }
});

router.patch('/files/:id', requireAuth, async (req, res, next) => {
  try {
    if (!UUID_RE.test(req.params.id)) return res.status(400).json({ error: 'Fichier invalide.' });
    const { name, error } = cleanName(req.body?.name);
    if (error) return res.status(400).json({ error });
    const { rows } = await query(
      `UPDATE files SET name = $1, updated_at = now() WHERE id = $2
       RETURNING id, folder_id, name, mime_type, size, created_at, updated_at`,
      [name, req.params.id]
    );
    if (!rows.length) return res.status(404).json({ error: 'Fichier introuvable.' });
    res.json({ ...rows[0], size: Number(rows[0].size) });
  } catch (err) {
    next(err);
  }
});

router.delete('/files/:id', requireAuth, async (req, res, next) => {
  try {
    if (!UUID_RE.test(req.params.id)) return res.status(400).json({ error: 'Fichier invalide.' });
    const { rows } = await query('DELETE FROM files WHERE id = $1 RETURNING id', [req.params.id]);
    if (!rows.length) return res.status(404).json({ error: 'Fichier introuvable.' });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

/* ============ Lien secret ============ */

router.get('/secret-link', requireAuth, async (req, res, next) => {
  try {
    let token = await getSetting('secret_token');
    if (!token) {
      token = crypto.randomBytes(24).toString('base64url');
      await setSetting('secret_token', token);
    }
    res.json({ token, path: `/s/${token}` });
  } catch (err) {
    next(err);
  }
});

router.post('/secret-link/regenerate', requireAuth, async (req, res, next) => {
  try {
    const token = crypto.randomBytes(24).toString('base64url');
    await setSetting('secret_token', token);
    res.json({ token, path: `/s/${token}` });
  } catch (err) {
    next(err);
  }
});

export default router;
