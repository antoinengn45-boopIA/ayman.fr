async function request(path, options = {}) {
  const res = await fetch(`/api${path}`, {
    credentials: 'include',
    ...options,
  });

  let data = null;
  const text = await res.text();
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = null;
    }
  }

  if (!res.ok) {
    const err = new Error(data?.error || `Erreur ${res.status}`);
    err.status = res.status;
    throw err;
  }
  return data;
}

function json(method, body) {
  return {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  };
}

export const api = {
  status: () => request('/auth/status'),
  setup: (password) => request('/auth/setup', json('POST', { password })),
  login: (password) => request('/auth/login', json('POST', { password })),
  logout: () => request('/auth/logout', { method: 'POST' }),
  changePassword: (currentPassword, newPassword) =>
    request('/auth/password', json('POST', { currentPassword, newPassword })),
  secretLogin: (token) =>
    request(`/auth/secret/${encodeURIComponent(token)}`, { method: 'POST' }),

  items: (folderId) =>
    request(`/vault/items${folderId ? `?folderId=${encodeURIComponent(folderId)}` : ''}`),
  createFolder: (name, parentId) =>
    request('/vault/folders', json('POST', { name, parentId: parentId || null })),
  renameFolder: (id, name) =>
    request(`/vault/folders/${encodeURIComponent(id)}`, json('PATCH', { name })),
  deleteFolder: (id) =>
    request(`/vault/folders/${encodeURIComponent(id)}`, { method: 'DELETE' }),

  uploadFiles: (files, folderId) => {
    const form = new FormData();
    files.forEach((file) => form.append('files', file));
    if (folderId) form.append('folderId', folderId);
    return request('/vault/files', { method: 'POST', body: form });
  },
  renameFile: (id, name) =>
    request(`/vault/files/${encodeURIComponent(id)}`, json('PATCH', { name })),
  deleteFile: (id) =>
    request(`/vault/files/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  downloadUrl: (id) => `/api/vault/files/${encodeURIComponent(id)}/download`,

  secretLink: () => request('/vault/secret-link'),
  regenerateSecretLink: () =>
    request('/vault/secret-link/regenerate', { method: 'POST' }),
};
