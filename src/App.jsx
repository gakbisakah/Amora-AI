import { Routes, Route, Navigate } from 'react-router-dom'
import { useAuth } from './lib/auth.jsx'
import QuickExit from './components/QuickExit.jsx'
import DisguiseOverlay from './components/DisguiseOverlay.jsx'
import AppLayout from './components/AppLayout.jsx'
import Landing from './pages/Landing.jsx'
import { Login, Register } from './pages/Auth.jsx'
import Dashboard from './pages/Dashboard.jsx'
import Vault from './pages/Vault.jsx'
import Verifier from './pages/Verifier.jsx'
import Hud from './pages/Hud.jsx'
import Takedown from './pages/Takedown.jsx'
import Sandbox from './pages/Sandbox.jsx'
import Trial from './pages/Trial.jsx'
import Admin from './pages/Admin.jsx'
import MyCases from './pages/MyCases.jsx'
import IncomingCases from './pages/IncomingCases.jsx'
import LegalAssistant from './pages/LegalAssistant.jsx'
import Transparency from './pages/Transparency.jsx'
import SecuritySettings from './pages/SecuritySettings.jsx'
import Privacy from './pages/Privacy.jsx'
import Support from './pages/Support.jsx'

function Private({ children }) {
  const { user, ready } = useAuth()
  if (!ready) return <div className="boot">Memuat…</div>
  return user ? children : <Navigate to="/masuk" replace />
}

function RoleGuard({ route, children }) {
  const { roleConfig } = useAuth()
  if (!roleConfig.allowedRoutes.includes(route)) {
    return <Navigate to="/app" replace />
  }
  return children
}

export default function App() {
  return (
    <>
      <QuickExit />
      <DisguiseOverlay />
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/masuk" element={<Login />} />
        <Route path="/daftar" element={<Register />} />
        {/* Halaman Publik Tanpa Login */}
        <Route path="/verifikasi" element={<Verifier isPublic />} />
        <Route path="/transparansi" element={<Transparency />} />
        <Route path="/bantuan" element={<Support isPublic />} />

        <Route path="/app" element={<Private><AppLayout /></Private>}>
          <Route index element={<Dashboard />} />
          <Route path="brankas" element={<RoleGuard route="/app/brankas"><Vault /></RoleGuard>} />
          <Route path="kasus-saya" element={<RoleGuard route="/app/kasus-saya"><MyCases /></RoleGuard>} />
          <Route path="kasus-masuk" element={<RoleGuard route="/app/kasus-masuk"><IncomingCases /></RoleGuard>} />
          <Route path="verifikator" element={<RoleGuard route="/app/verifikator"><Verifier /></RoleGuard>} />
          <Route path="takedown" element={<RoleGuard route="/app/takedown"><Takedown /></RoleGuard>} />
          <Route path="hud" element={<RoleGuard route="/app/hud"><Hud /></RoleGuard>} />
          <Route path="hukum" element={<RoleGuard route="/app/hukum"><LegalAssistant /></RoleGuard>} />
          <Route path="sandbox" element={<RoleGuard route="/app/sandbox"><Sandbox /></RoleGuard>} />
          <Route path="uji-sidang" element={<RoleGuard route="/app/uji-sidang"><Trial /></RoleGuard>} />
          <Route path="admin" element={<RoleGuard route="/app/admin"><Admin /></RoleGuard>} />
          <Route path="keamanan" element={<RoleGuard route="/app/keamanan"><SecuritySettings /></RoleGuard>} />
          <Route path="privasi" element={<RoleGuard route="/app/privasi"><Privacy /></RoleGuard>} />
          <Route path="bantuan" element={<RoleGuard route="/app/bantuan"><Support /></RoleGuard>} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </>
  )
}
