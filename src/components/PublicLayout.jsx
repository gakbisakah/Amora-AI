import { Link, NavLink } from 'react-router-dom'
import Logo from './Logo.jsx'
import { useI18n } from '../lib/i18n.jsx'

export default function PublicLayout({ children }) {
  const { t } = useI18n()

  return (
    <div className="public-shell">
      <a href="#main-content" className="skip-link">
        {t('skipToContent')}
      </a>

      <header className="public-header">
        <div className="public-header-inner">
          <Link to="/" className="public-brand" aria-label="Beranda Amora AI">
            <Logo />
          </Link>
          <nav className="public-nav" aria-label="Navigasi publik">
            <NavLink to="/verifikasi" className={({ isActive }) => `pub-link ${isActive ? 'active' : ''}`}>
              Verifikasi Bukti
            </NavLink>
            <NavLink to="/bantuan" className={({ isActive }) => `pub-link ${isActive ? 'active' : ''}`}>
              Bantuan Darurat
            </NavLink>
            <Link to="/masuk" className="btn-primary sm">
              Masuk
            </Link>
          </nav>
        </div>
      </header>

      <main id="main-content" className="public-main" tabIndex={-1}>
        <div className="content-container">
          {children}
          <footer className="app-legal-footer">{t('legalFooter')}</footer>
        </div>
      </main>
    </div>
  )
}
