import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../lib/auth.jsx'
import Logo from './Logo.jsx'
import { quickExit } from './QuickExit.jsx'

export default function AppLayout() {
  const { demo, roleConfig } = useAuth()
  const location = useLocation()

  return (
    <div className="shell">
      <aside className="side">
        <div className="side-brand">
          <Logo light />
          <span className="side-status">{roleConfig.badge}</span>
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
            Amora adalah alat preservasi bukti pra-forensik untuk membuktikan integritas dan waktu keberadaan berkas, bukan pengganti pemeriksaan laboratorium forensik digital resmi Polri.
          </p>
        </main>
      </div>
    </div>
  )
}
