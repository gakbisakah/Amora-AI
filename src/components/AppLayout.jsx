import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import { useAuth } from '../lib/auth.jsx'
import Logo from './Logo.jsx'
import { quickExit } from './QuickExit.jsx'

const NAV_MAIN = [
  { to: '/app', label: 'Ringkasan', end: true },
  { to: '/app/brankas', label: 'Brankas bukti' },
  { to: '/app/verifikator', label: 'Verifikator' },
]

const NAV_TOOLS = [
  { to: '/app/takedown', label: 'Pemburu takedown' },
  { to: '/app/hud', label: 'HUD saat diteror' },
  { to: '/app/sandbox', label: 'Sandbox forensik' },
  { to: '/app/uji-sidang', label: 'Uji sidang' },
]

export default function AppLayout() {
  const { user, signOut, demo } = useAuth()
  const nav = useNavigate()
  const name = user?.user_metadata?.name || user?.email

  return (
    <div className="shell">
      <aside className="side">
        <div className="side-brand">
          <Logo light />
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
            <span className="nav-label">Alat Bantu</span>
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
      <main className="main">
        {demo && (
          <div className="banner">
            Mode demo aktif: data hanya tersimpan di peramban ini. Hubungkan Supabase untuk penyimpanan akun penuh.
          </div>
        )}
        <Outlet />
        <p className="legal">
          Amora adalah alat preservasi bukti pra-forensik untuk membuktikan integritas dan waktu keberadaan berkas, bukan pengganti pemeriksaan laboratorium forensik digital resmi Polri.
        </p>
      </main>
    </div>
  )
}
