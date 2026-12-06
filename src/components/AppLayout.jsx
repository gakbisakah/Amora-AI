import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../lib/auth.jsx'
import Logo from './Logo.jsx'
import { quickExit } from './QuickExit.jsx'

const NAV_MAIN = [
  { to: '/app', label: 'Beranda', end: true },
  { to: '/app/brankas', label: 'Brankas Bukti' },
  { to: '/app/verifikator', label: 'Verifikasi' },
]

const NAV_TOOLS = [
  { to: '/app/takedown', label: 'Jalur Takedown' },
  { to: '/app/hud', label: 'Respon Darurat' },
  { to: '/app/sandbox', label: 'Audit Forensik' },
  { to: '/app/uji-sidang', label: 'Simulasi Sidang' },
]

export default function AppLayout() {
  const { user, signOut, demo } = useAuth()
  const nav = useNavigate()
  const location = useLocation()
  const name = user?.user_metadata?.name || user?.email

  return (
    <div className="shell">
      <aside className="side">
        <div className="side-brand">
          <Logo light />
          <span className="side-status">Lokal</span>
        </div>
        <nav aria-label="Menu utama">
          <div className="nav-group">
            <span className="nav-label">Utama</span>
            {NAV_MAIN.map((n) => (
              <NavLink key={n.to} to={n.to} end={n.end} className="navlink">
                {n.label}
              </NavLink>
            ))}
          </div>
          <div className="nav-group">
            <span className="nav-label">Tindakan</span>
            {NAV_TOOLS.map((n) => (
              <NavLink key={n.to} to={n.to} className="navlink">
                {n.label}
              </NavLink>
            ))}
          </div>
        </nav>
        <div className="side-foot">
          <button className="btn-exit" onClick={quickExit}>Keluar cepat</button>
          <div className="who">
            <span title={name}>{name}</span>
            <button onClick={async () => { await signOut(); nav('/') }}>Keluar akun</button>
          </div>
        </div>
      </aside>
      <div className="main-wrap">
        <main className="main">
          {demo && (
            <div className="banner">
              Mode tamu/demo aktif: metadata tersimpan lokal di peramban ini. Berkas bukti asli tidak pernah diunggah.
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
