import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../lib/auth.jsx'
import Logo from './Logo.jsx'
import { quickExit } from './QuickExit.jsx'

const MOBILE_NAV_META = {
  '/app': {
    short: 'Beranda',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M3 10.5 12 3l9 7.5" />
        <path d="M5 9.5V20h14V9.5" />
      </svg>
    ),
  },
  '/app/brankas': {
    short: 'Brankas',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <rect x="3" y="11" width="18" height="10" rx="2" />
        <path d="M7 11V7a5 5 0 0 1 10 0v4" />
      </svg>
    ),
  },
  '/app/verifikator': {
    short: 'Verifikasi',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M12 3 4 7v6c0 5 3.5 7.8 8 9 4.5-1.2 8-4 8-9V7l-8-4Z" />
        <path d="m9 12 2 2 4-4" />
      </svg>
    ),
  },
  '/app/takedown': {
    short: 'Takedown',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <circle cx="12" cy="12" r="9" />
        <path d="M12 8v5" />
        <path d="m9.5 10.5 2.5 2.5 2.5-2.5" />
        <path d="M8 16h8" />
      </svg>
    ),
  },
  '/app/hud': {
    short: 'Darurat',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M10.3 3.9 1.8 18.2A2 2 0 0 0 3.5 21h17a2 2 0 0 0 1.7-2.8L13.7 3.9a2 2 0 0 0-3.4 0Z" />
        <path d="M12 9v4" />
        <path d="M12 17h.01" />
      </svg>
    ),
  },
  '/app/sandbox': {
    short: 'Audit',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <rect x="3" y="4" width="18" height="16" rx="2" />
        <path d="m7 9 3 3-3 3" />
        <path d="M13 15h4" />
      </svg>
    ),
  },
  '/app/uji-sidang': {
    short: 'Sidang',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M12 3v18" />
        <path d="M5 7h14" />
        <path d="m3 14 3-7 3 7a3 3 0 0 1-6 0Z" />
        <path d="m15 14 3-7 3 7a3 3 0 0 1-6 0Z" />
      </svg>
    ),
  },
}

export default function AppLayout() {
  const { demo, roleConfig } = useAuth()
  const location = useLocation()
  const allMobileNav = [...roleConfig.navMain, ...roleConfig.navTools]

  return (
    <div className="shell">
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
            title="Keluar cepat ke halaman awal"
          >
            Keluar cepat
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
        </nav>
        <div className="side-foot">
          <button className="btn-exit" onClick={quickExit}>Keluar cepat</button>
        </div>
      </aside>
      <div className="main-wrap">
        <main className="main">
          {demo && (
            <div className="banner">
              Mode lokal aktif ({roleConfig.label}): metadata tersimpan di peramban ini. Berkas bukti asli tidak pernah diunggah.
            </div>
          )}
          <div key={location.pathname} className="anim-enter">
            <Outlet />
          </div>
          <p className="legal">
            Amora AI adalah alat preservasi bukti pra-forensik untuk membuktikan integritas dan waktu keberadaan berkas, bukan pengganti pemeriksaan laboratorium forensik digital resmi Polri.
          </p>
        </main>
      </div>
      <nav className="android-bottom-nav" aria-label="Navigasi bawah">
        {allMobileNav.map((n) => {
          const meta = MOBILE_NAV_META[n.to]
          return (
            <NavLink key={n.to} to={n.to} end={n.end} className="android-nav-item">
              {meta?.icon}
              <span>{meta?.short || n.label}</span>
            </NavLink>
          )
        })}
      </nav>
    </div>
  )
}
