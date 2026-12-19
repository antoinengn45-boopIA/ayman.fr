import { Link } from 'react-router-dom';
import {
  ArrowRightIcon,
  DatabaseIcon,
  FolderIcon,
  LockIcon,
  ShieldIcon,
} from '../components/Icons.jsx';

const FEATURES = [
  {
    icon: <FolderIcon />,
    title: 'Dossiers organisés',
    text: 'Crée des dossiers et sous-dossiers pour ranger tes documents, puis renomme-les ou supprime-les en un clic.',
  },
  {
    icon: <DatabaseIcon />,
    title: 'Fichiers sauvegardés',
    text: 'Chaque fichier envoyé est stocké dans une base de données PostgreSQL et reste disponible à tout moment.',
  },
  {
    icon: <ShieldIcon />,
    title: 'Accès verrouillé',
    text: 'Mot de passe protégé, sessions sécurisées et lien secret régénérable : personne d’autre ne peut entrer.',
  },
];

export default function Home({ auth }) {
  return (
    <div className="site">
      <header className="nav">
        <Link to="/" className="brand">
          <span className="brand-dot" />
          Antoine
        </Link>
        <nav className="nav-links">
          <a href="#fonctionnalites" className="nav-link">
            Fonctionnalités
          </a>
          <Link
            to={auth.authenticated ? '/espace' : '/connexion'}
            className="btn btn-outline btn-sm"
          >
            {auth.authenticated ? 'Mon espace' : 'Accès privé'}
          </Link>
        </nav>
      </header>

      <main className="landing">
        <section className="hero">
          <div className="hero-glow" aria-hidden="true" />
          <span className="hero-badge">
            <LockIcon /> Espace privé sécurisé
          </span>
          <h1>
            Ton coffre-fort numérique,
            <br />
            <span className="accent-text">rien qu’à toi.</span>
          </h1>
          <p className="hero-text">
            Dossiers et fichiers confidentiels sauvegardés dans une base de données, accessibles
            uniquement par mot de passe ou par lien secret.
          </p>
          <div className="hero-actions">
            <Link
              to={auth.authenticated ? '/espace' : '/connexion'}
              className="btn btn-primary btn-lg"
            >
              {auth.authenticated ? 'Ouvrir mon espace' : 'Accéder à mon espace'}
              <ArrowRightIcon />
            </Link>
            <a href="#fonctionnalites" className="btn btn-ghost btn-lg">
              En savoir plus
            </a>
          </div>
        </section>

        <section id="fonctionnalites" className="features">
          {FEATURES.map((feature) => (
            <article className="feature-card" key={feature.title}>
              <span className="feature-icon">{feature.icon}</span>
              <h2>{feature.title}</h2>
              <p>{feature.text}</p>
            </article>
          ))}
        </section>
      </main>

      <footer className="footer">
        <span>© {new Date().getFullYear()} Antoine — Espace privé</span>
        <span className="footer-note">Données stockées de façon confidentielle.</span>
      </footer>
    </div>
  );
}
