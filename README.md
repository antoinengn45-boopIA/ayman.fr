# Antoine — Espace privé

Site personnel avec un espace privé de stockage : dossiers et fichiers confidentiels enregistrés
dans une base de données PostgreSQL, accessibles uniquement par mot de passe ou par lien secret.

## Architecture

```
├── server/            # API Node.js (Express + PostgreSQL)
│   ├── schema.sql     # Schéma de la base (dossiers, fichiers, sessions, réglages)
│   └── src/
│       ├── index.js   # Point d'entrée de l'API (port 8000)
│       ├── db.js      # Pool PostgreSQL
│       ├── auth.js    # Hachage mot de passe, sessions, cookies
│       └── routes/    # auth.js (connexion/lien secret) + vault.js (dossiers/fichiers)
└── web/               # Interface React + Vite (port 3000 via proxy /api)
    └── src/
        ├── pages/     # Home (public), Login, Vault (espace privé), SecretLink
        └── components/
```

## Fonctionnalités

- **Accueil public** : page de présentation, bouton « Accès privé ».
- **Mot de passe** : à la première utilisation, création du mot de passe (haché en scrypt).
  Limitation des tentatives de connexion, sessions en cookie HttpOnly.
- **Lien secret** : lien `/s/<jeton>` qui connecte directement à l'espace privé, régénérable
  depuis les paramètres (l'ancien lien est alors invalidé).
- **Dossiers** : création, sous-dossiers, renommage, suppression (contenu inclus).
- **Fichiers** : envoi multiple (bouton ou glisser-déposer, 50 Mo max par fichier, 20 fichiers
  par envoi), téléchargement, renommage, suppression. Le contenu est stocké dans la base
  (colonne `BYTEA`), les métadonnées dans la table `files`.

## Lancer en local

```bash
# Base de données
docker run -d --name vault-db -e POSTGRES_USER=vault -e POSTGRES_PASSWORD=vault \
  -e POSTGRES_DB=vault -p 5432:5432 postgres:16-alpine
psql "postgres://vault:vault@localhost:5432/vault" -f server/schema.sql

# API
cd server && npm install && DATABASE_URL=postgres://vault:vault@localhost:5432/vault npm run dev

# Interface
cd web && npm install && API_URL=http://localhost:8000 npm run dev
```

L'interface Vite tourne sur le port 5173 et redirige `/api` vers l'API (port 8000).
En production, définir `DATABASE_URL` et servir `web/dist` derrière un reverse proxy `/api`.
