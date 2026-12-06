import { Routes, Route, Navigate } from 'react-router-dom'
import { useAuth } from './lib/auth.jsx'
import QuickExit from './components/QuickExit.jsx'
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
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/masuk" element={<Login />} />
        <Route path="/daftar" element={<Register />} />
        <Route path="/app" element={<Private><AppLayout /></Private>}>
          <Route index element={<Dashboard />} />
          <Route path="brankas" element={<RoleGuard route="/app/brankas"><Vault /></RoleGuard>} />
          <Route path="verifikator" element={<RoleGuard route="/app/verifikator"><Verifier /></RoleGuard>} />
          <Route path="takedown" element={<RoleGuard route="/app/takedown"><Takedown /></RoleGuard>} />
          <Route path="hud" element={<RoleGuard route="/app/hud"><Hud /></RoleGuard>} />
          <Route path="sandbox" element={<RoleGuard route="/app/sandbox"><Sandbox /></RoleGuard>} />
          <Route path="uji-sidang" element={<RoleGuard route="/app/uji-sidang"><Trial /></RoleGuard>} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </>
  )
}
