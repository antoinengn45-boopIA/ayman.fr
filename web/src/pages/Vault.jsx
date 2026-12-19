import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '../api.js';
import {
  CheckIcon,
  DatabaseIcon,
  DownloadIcon,
  FileIcon,
  FolderIcon,
  FolderPlusIcon,
  LockIcon,
  LogOutIcon,
  PencilIcon,
  SettingsIcon,
  TrashIcon,
  UploadIcon,
} from '../components/Icons.jsx';
import NameModal from '../components/NameModal.jsx';
import ConfirmModal from '../components/ConfirmModal.jsx';
import SettingsModal from '../components/SettingsModal.jsx';

function formatSize(bytes) {
  if (bytes < 1024) return `${bytes} o`;
  if (bytes < 1024 ** 2) return `${(bytes / 1024).toFixed(1).replace('.', ',')} Ko`;
  if (bytes < 1024 ** 3) return `${(bytes / 1024 ** 2).toFixed(1).replace('.', ',')} Mo`;
  return `${(bytes / 1024 ** 3).toFixed(1).replace('.', ',')} Go`;
}

function formatDate(iso) {
  return new Date(iso).toLocaleDateString('fr-FR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export default function Vault({ auth, refreshAuth }) {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const folderId = searchParams.get('d') || null;

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [modal, setModal] = useState(null);
  const [modalBusy, setModalBusy] = useState(false);
  const [modalError, setModalError] = useState('');
  const [uploading, setUploading] = useState(false);
  const [dragging, setDragging] = useState(false);
  const fileInputRef = useRef(null);
  const dragCounter = useRef(0);
  const noticeTimer = useRef(null);

  const showNotice = useCallback((message) => {
    setNotice(message);
    window.clearTimeout(noticeTimer.current);
    noticeTimer.current = window.setTimeout(() => setNotice(''), 3200);
  }, []);

  useEffect(() => () => window.clearTimeout(noticeTimer.current), []);

  const handleSessionExpired = useCallback(async () => {
    await refreshAuth();
    navigate('/connexion', { replace: true });
  }, [navigate, refreshAuth]);

  const load = useCallback(async () => {
    setError('');
    try {
      const result = await api.items(folderId);
      setData(result);
    } catch (err) {
      if (err.status === 401) {
        await handleSessionExpired();
        return;
      }
      if (err.status === 404 && folderId) {
        setSearchParams({}, { replace: true });
        return;
      }
      setError(err.message || 'Impossible de charger le dossier.');
    } finally {
      setLoading(false);
    }
  }, [folderId, handleSessionExpired, setSearchParams]);

  useEffect(() => {
    if (auth.authenticated) {
      setLoading(true);
      load();
    }
  }, [auth.authenticated, load]);

  if (auth.loading) {
    return (
      <div className="center-page">
        <div className="spinner" />
      </div>
    );
  }
  if (!auth.authenticated) {
    return <Navigate to="/connexion" replace />;
  }

  const folders = data?.folders || [];
  const files = data?.files || [];
  const breadcrumb = data?.breadcrumb || [];

  function openFolder(id) {
    if (id) setSearchParams({ d: id });
    else setSearchParams({});
  }

  function openModal(config) {
    setModalError('');
    setModalBusy(false);
    setModal(config);
  }

  function closeModal() {
    if (modalBusy) return;
    setModal(null);
  }

  async function runModalAction(action, successMessage) {
    setModalBusy(true);
    setModalError('');
    try {
      await action();
      setModal(null);
      if (successMessage) showNotice(successMessage);
      await load();
    } catch (err) {
      if (err.status === 401) {
        await handleSessionExpired();
        return;
      }
      setModalError(err.message || 'Une erreur est survenue.');
    } finally {
      setModalBusy(false);
    }
  }

  async function handleUpload(fileList) {
    const selected = Array.from(fileList || []);
    if (!selected.length) return;
    setUploading(true);
    setError('');
    try {
      const created = await api.uploadFiles(selected, folderId);
      const count = created.length;
      showNotice(`${count} fichier${count > 1 ? 's' : ''} envoyé${count > 1 ? 's' : ''}.`);
      await load();
    } catch (err) {
      if (err.status === 401) {
        await handleSessionExpired();
        return;
      }
      setError(err.message || "L’envoi a échoué.");
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  }

  function onDragEnter(e) {
    e.preventDefault();
    dragCounter.current += 1;
    setDragging(true);
  }

  function onDragLeave(e) {
    e.preventDefault();
    dragCounter.current -= 1;
    if (dragCounter.current <= 0) {
      dragCounter.current = 0;
      setDragging(false);
    }
  }

  function onDragOver(e) {
    e.preventDefault();
  }

  function onDrop(e) {
    e.preventDefault();
    dragCounter.current = 0;
    setDragging(false);
    handleUpload(e.dataTransfer.files);
  }

  async function handleLogout() {
    try {
      await api.logout();
    } catch {
      /* ignore */
    }
    await refreshAuth();
    navigate('/', { replace: true });
  }

  return (
    <div className="vault-page">
      <header className="vault-header">
        <Link to="/" className="brand">
          <span className="brand-dot" />
          Antoine
        </Link>
        <div className="vault-header-actions">
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => openModal({ type: 'settings' })}
          >
            <SettingsIcon /> Paramètres
          </button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={handleLogout}>
            <LogOutIcon /> Déconnexion
          </button>
        </div>
      </header>

      <main className="vault-main">
        <div className="vault-title-row">
          <div>
            <p className="eyebrow">
              <LockIcon /> Espace privé
            </p>
            <h1>{data?.folder ? data.folder.name : 'Mes dossiers'}</h1>
          </div>
          <div className="vault-toolbar">
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => openModal({ type: 'new-folder' })}
            >
              <FolderPlusIcon /> Nouveau dossier
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => fileInputRef.current?.click()}
              disabled={uploading}
            >
              <UploadIcon /> {uploading ? 'Envoi en cours…' : 'Envoyer des fichiers'}
            </button>
            <input
              ref={fileInputRef}
              type="file"
              multiple
              hidden
              onChange={(e) => handleUpload(e.target.files)}
            />
          </div>
        </div>

        <nav className="breadcrumb" aria-label="Chemin du dossier">
          <button
            type="button"
            className={folderId ? 'crumb' : 'crumb current'}
            onClick={() => openFolder(null)}
          >
            <DatabaseIcon /> Racine
          </button>
          {breadcrumb.map((crumb, index) => (
            <span key={crumb.id} className="crumb-wrap">
              <span className="crumb-sep">/</span>
              <button
                type="button"
                className={index === breadcrumb.length - 1 ? 'crumb current' : 'crumb'}
                onClick={() => openFolder(crumb.id)}
              >
                {crumb.name}
              </button>
            </span>
          ))}
        </nav>

        {error && <p className="alert alert-error">{error}</p>}

        <div
          className={`drop-zone ${dragging ? 'dragging' : ''}`}
          onDragEnter={onDragEnter}
          onDragLeave={onDragLeave}
          onDragOver={onDragOver}
          onDrop={onDrop}
        >
          {dragging && (
            <div className="drop-overlay">
              <UploadIcon size="2rem" />
              <p>Dépose tes fichiers pour les envoyer</p>
            </div>
          )}

          {loading && !data ? (
            <div className="empty-state">
              <div className="spinner" />
            </div>
          ) : (
            <>
              {folders.length > 0 && (
                <section className="vault-section">
                  <h2 className="section-title">
                    Dossiers <span>{folders.length}</span>
                  </h2>
                  <div className="folder-grid">
                    {folders.map((folder) => (
                      <div className="folder-card" key={folder.id}>
                        <button
                          type="button"
                          className="folder-main"
                          onClick={() => openFolder(folder.id)}
                        >
                          <span className="folder-icon">
                            <FolderIcon />
                          </span>
                          <span className="folder-info">
                            <span className="folder-name">{folder.name}</span>
                            <span className="folder-date">
                              Modifié le {formatDate(folder.updated_at)}
                            </span>
                          </span>
                        </button>
                        <div className="item-actions">
                          <button
                            type="button"
                            className="icon-btn"
                            title="Renommer"
                            aria-label={`Renommer ${folder.name}`}
                            onClick={() => openModal({ type: 'rename-folder', folder })}
                          >
                            <PencilIcon />
                          </button>
                          <button
                            type="button"
                            className="icon-btn danger"
                            title="Supprimer"
                            aria-label={`Supprimer ${folder.name}`}
                            onClick={() => openModal({ type: 'delete-folder', folder })}
                          >
                            <TrashIcon />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {files.length > 0 && (
                <section className="vault-section">
                  <h2 className="section-title">
                    Fichiers <span>{files.length}</span>
                  </h2>
                  <div className="file-list">
                    {files.map((file) => (
                      <div className="file-row" key={file.id}>
                        <span className="file-icon">
                          <FileIcon />
                        </span>
                        <div className="file-info">
                          <span className="file-name">{file.name}</span>
                          <span className="file-meta">
                            {formatSize(file.size)} · {formatDate(file.created_at)}
                          </span>
                        </div>
                        <div className="item-actions">
                          <a
                            className="icon-btn"
                            href={api.downloadUrl(file.id)}
                            title="Télécharger"
                            aria-label={`Télécharger ${file.name}`}
                          >
                            <DownloadIcon />
                          </a>
                          <button
                            type="button"
                            className="icon-btn"
                            title="Renommer"
                            aria-label={`Renommer ${file.name}`}
                            onClick={() => openModal({ type: 'rename-file', file })}
                          >
                            <PencilIcon />
                          </button>
                          <button
                            type="button"
                            className="icon-btn danger"
                            title="Supprimer"
                            aria-label={`Supprimer ${file.name}`}
                            onClick={() => openModal({ type: 'delete-file', file })}
                          >
                            <TrashIcon />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {!folders.length && !files.length && !loading && (
                <div className="empty-state">
                  <span className="empty-icon">
                    <FolderIcon />
                  </span>
                  <h3>Ce dossier est vide</h3>
                  <p>Crée un dossier ou envoie des fichiers pour commencer.</p>
                </div>
              )}
            </>
          )}
        </div>
      </main>

      {notice && (
        <div className="toast" role="status">
          <CheckIcon /> {notice}
        </div>
      )}

      {modal?.type === 'new-folder' && (
        <NameModal
          title="Nouveau dossier"
          label="Nom du dossier"
          placeholder="Ex. Factures, Projets…"
          confirmLabel="Créer"
          busy={modalBusy}
          error={modalError}
          onClose={closeModal}
          onSubmit={(name) =>
            runModalAction(() => api.createFolder(name, folderId), 'Dossier créé.')
          }
        />
      )}

      {modal?.type === 'rename-folder' && (
        <NameModal
          title="Renommer le dossier"
          label="Nouveau nom"
          initialValue={modal.folder.name}
          confirmLabel="Renommer"
          busy={modalBusy}
          error={modalError}
          onClose={closeModal}
          onSubmit={(name) =>
            runModalAction(() => api.renameFolder(modal.folder.id, name), 'Dossier renommé.')
          }
        />
      )}

      {modal?.type === 'delete-folder' && (
        <ConfirmModal
          title="Supprimer le dossier"
          message={`Supprimer « ${modal.folder.name} » et tout son contenu ? Cette action est irréversible.`}
          busy={modalBusy}
          error={modalError}
          onClose={closeModal}
          onConfirm={() =>
            runModalAction(() => api.deleteFolder(modal.folder.id), 'Dossier supprimé.')
          }
        />
      )}

      {modal?.type === 'rename-file' && (
        <NameModal
          title="Renommer le fichier"
          label="Nouveau nom"
          initialValue={modal.file.name}
          confirmLabel="Renommer"
          busy={modalBusy}
          error={modalError}
          onClose={closeModal}
          onSubmit={(name) =>
            runModalAction(() => api.renameFile(modal.file.id, name), 'Fichier renommé.')
          }
        />
      )}

      {modal?.type === 'delete-file' && (
        <ConfirmModal
          title="Supprimer le fichier"
          message={`Supprimer « ${modal.file.name} » ? Cette action est irréversible.`}
          busy={modalBusy}
          error={modalError}
          onClose={closeModal}
          onConfirm={() =>
            runModalAction(() => api.deleteFile(modal.file.id), 'Fichier supprimé.')
          }
        />
      )}

      {modal?.type === 'settings' && <SettingsModal onClose={() => setModal(null)} />}
    </div>
  );
}
