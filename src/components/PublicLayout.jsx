import { Link, NavLink, useLocation } from 'react-router-dom'
import Logo from './Logo.jsx'
import { useI18n } from '../lib/i18n.jsx'

const PUBLIC_NAV = [
  { to: '/verifikasi', label: 'Verifikasi' },
  { to: '/transparansi', label: 'Transparansi' },
  { to: '/bantuan', label: 'Bantuan' },
]

export default function PublicLayout({ children }) {
  const { t } = useI18n()
  const location = useLocation()

  return (
    <div className="shell">
      <a href="#main-content" className="skip-link">
        {t('skipToContent')}
      </a>

      <aside className="side">
        <div className="side-brand">
          <div className="side-brand-left">
            <Link to="/" className="public-brand" aria-label="Beranda Amora AI">
              <Logo light />
            </Link>
            <span className="side-status">Publik</span>
          </div>
        </div>

        <nav aria-label="Menu layanan publik">
          <div className="nav-group">
            <span className="nav-label">Layanan Publik</span>
            {PUBLIC_NAV.map((n) => (
              <NavLink key={n.to} to={n.to} className="navlink">
                {n.label}
              </NavLink>
            ))}
          </div>

          <div className="nav-group">
            <span className="nav-label">Navigasi</span>
            <Link to="/" className="navlink">
              Beranda Utama
            </Link>
          </div>
        </nav>

        <div className="side-foot">
          <Link to="/masuk" className="btn sm" style={{ width: '100%', textAlign: 'center', display: 'block' }}>
            Masuk
          </Link>
        </div>
      </aside>

      <div className="main-wrap">
        <main id="main-content" className="main" tabIndex={-1}>
          <div key={location.pathname} className="anim-enter">
            {children}
          </div>
          <p className="legal">{t('legalFooter')}</p>
        </main>
      </div>

      <nav className="android-bottom-nav" aria-label="Navigasi bawah publik">
        {PUBLIC_NAV.map((n) => (
          <NavLink key={n.to} to={n.to} className="android-nav-item">
            <span>{n.label}</span>
          </NavLink>
        ))}
        <Link to="/masuk" className="android-nav-item">
          <span>Masuk</span>
        </Link>
      </nav>
    </div>
  )
}
