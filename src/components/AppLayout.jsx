import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../lib/auth.jsx'
import { useI18n } from '../lib/i18n.jsx'
import Logo from './Logo.jsx'
import { quickExit } from './QuickExit.jsx'
import { getSecurityPrefs } from './DisguiseOverlay.jsx'

const MOBILE_NAV_META = {
  '/app': { short: 'Beranda' },
  '/app/brankas': { short: 'Brankas' },
  '/app/kasus-saya': { short: 'Kasus' },
  '/app/kasus-masuk': { short: 'Masuk' },
  '/app/verifikator': { short: 'Verifikasi' },
  '/app/takedown': { short: 'Takedown' },
  '/app/hud': { short: 'Darurat' },
  '/app/sandbox': { short: 'Audit' },
  '/app/uji-sidang': { short: 'Sidang' },
  '/app/admin': { short: 'Admin' },
}

export default function AppLayout() {
  const { isGuest, roleConfig } = useAuth()
  const { t, dataSaver } = useI18n()
  const location = useLocation()
  const allMobileNav = [...roleConfig.navMain, ...roleConfig.navTools].slice(0, 5)
  const prefs = getSecurityPrefs()

  return (
    <div className="shell">
      <a href="#main-content" className="skip-link">
        {t('skipToContent')}
      </a>

      <aside className="side">
        <div className="side-brand">
          <div className="side-brand-left">
            <Logo light />
            <span className="side-status">{roleConfig.badge}</span>
          </div>
          <button
            type="button"
            className="side-top-exit"
            onClick={quickExit}
            title="Keluar cepat & bersihkan data lokal"
          >
            {t('quickExit')}
          </button>
        </div>

        <nav aria-label="Menu utama">
          <div className="nav-group">
            <span className="nav-label">Utama</span>
            {roleConfig.navMain.map((n) => (
              <NavLink key={n.to} to={n.to} end={n.end} className="navlink">
                {n.label}
              </NavLink>
            ))}
          </div>

          <div className="nav-group">
            <span className="nav-label">{roleConfig.navActionLabel}</span>
            {roleConfig.navTools.map((n) => (
              <NavLink key={n.to} to={n.to} className="navlink">
                {n.label}
              </NavLink>
            ))}
          </div>

          {Array.isArray(roleConfig.navSupport) && roleConfig.navSupport.length > 0 && (
            <div className="nav-group">
              <span className="nav-label">Keamanan &amp; Kepatuhan</span>
              {roleConfig.navSupport.map((n) => (
                <NavLink key={n.to} to={n.to} className="navlink">
                  {n.label}
                </NavLink>
              ))}
            </div>
          )}
        </nav>

        <div className="side-foot">
          {prefs.disguiseEnabled && prefs.pinHash && (
            <button
              type="button"
              className="ghost sm"
              style={{ width: '100%', marginBottom: '0.5rem' }}
              onClick={() => window.dispatchEvent(new Event('amora-lock-now'))}
            >
              Kunci Penyamaran
            </button>
          )}
          <button type="button" className="btn-exit" onClick={quickExit}>
            {t('quickExit')}
          </button>
        </div>
      </aside>

      <div className="main-wrap">
        <main id="main-content" className="main" tabIndex={-1}>
          {isGuest && (
            <div className="banner guest-permanent-banner" role="status">
              <strong>MODE TAMU:</strong> {t('guestBanner')}
            </div>
          )}
          {dataSaver && (
            <div className="badge" style={{ marginBottom: '0.75rem' }}>
              {t('dataSaverOn')}
            </div>
          )}
          <div key={location.pathname} className="anim-enter">
            <Outlet />
          </div>
          <p className="legal">{t('legalFooter')}</p>
        </main>
      </div>

      <nav className="android-bottom-nav" aria-label="Navigasi bawah">
        {allMobileNav.map((n) => {
          const meta = MOBILE_NAV_META[n.to]
          return (
            <NavLink key={n.to} to={n.to} end={n.end} className="android-nav-item">
              <span>{meta?.short || n.label}</span>
            </NavLink>
          )
        })}
      </nav>
    </div>
  )
}
