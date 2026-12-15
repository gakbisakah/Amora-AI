import { lazy, Suspense } from 'react'
import { Routes, Route, Navigate } from 'react-router-dom'
import { useAuth } from './lib/auth.jsx'
import AppLayout from './components/AppLayout.jsx'
import ActivityTracker from './components/ActivityTracker.jsx'
import Landing from './pages/Landing.jsx'
import { Login, Register } from './pages/Auth.jsx'

// Keep the public landing and authentication screens eager. Authenticated tools are
// loaded only when their route is opened so the first application bundle stays small.
const Dashboard = lazy(() => import('./pages/Dashboard.jsx'))
const Vault = lazy(() => import('./pages/Vault.jsx'))
const Verifier = lazy(() => import('./pages/Verifier.jsx'))
const Takedown = lazy(() => import('./pages/Takedown.jsx'))
const Admin = lazy(() => import('./pages/Admin.jsx'))
const MyCases = lazy(() => import('./pages/MyCases.jsx'))
const IncomingCases = lazy(() => import('./pages/IncomingCases.jsx'))
const LegalAssistant = lazy(() => import('./pages/LegalAssistant.jsx'))
const SecuritySettings = lazy(() => import('./pages/SecuritySettings.jsx'))
const Privacy = lazy(() => import('./pages/Privacy.jsx'))
const Support = lazy(() => import('./pages/Support.jsx'))
const Monitor = lazy(() => import('./pages/Monitor.jsx'))

function RouteLoading() {
  return (
    <div className="route-loading" role="status" aria-live="polite" aria-label="Memuat halaman">
      <span className="route-loading-mark" aria-hidden="true" />
      <div>
        <strong>Menyiapkan ruang kerja</strong>
        <p>Memuat fitur yang Anda pilih…</p>
      </div>
    </div>
  )
}

function Private({ children }) {
  const { user, ready } = useAuth()
  if (!ready) return <div className="boot" role="status">Memuat ruang kerja…</div>
  return user ? children : <Navigate to="/masuk" replace />
}

function RoleGuard({ route, children }) {
  const { roleConfig } = useAuth()
  if (!roleConfig.allowedRoutes.includes(route)) {
    return <Navigate to="/app" replace />
  }
  return children
}

function AppRoute({ children }) {
  return <Suspense fallback={<RouteLoading />}>{children}</Suspense>
}

export default function App() {
  return (
    <>
      <ActivityTracker />
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/masuk" element={<Login />} />
        <Route path="/daftar" element={<Register />} />
        <Route path="/monitor" element={<AppRoute><Monitor /></AppRoute>} />
        {/* Public pages remain available without authentication. */}
        <Route path="/verifikasi" element={<AppRoute><Verifier isPublic /></AppRoute>} />
        <Route path="/bantuan" element={<AppRoute><Support isPublic /></AppRoute>} />

        <Route path="/app" element={<Private><AppLayout /></Private>}>
          <Route index element={<AppRoute><Dashboard /></AppRoute>} />
          <Route path="brankas" element={<RoleGuard route="/app/brankas"><AppRoute><Vault /></AppRoute></RoleGuard>} />
          <Route path="kasus-saya" element={<RoleGuard route="/app/kasus-saya"><AppRoute><MyCases /></AppRoute></RoleGuard>} />
          <Route path="kasus-masuk" element={<RoleGuard route="/app/kasus-masuk"><AppRoute><IncomingCases /></AppRoute></RoleGuard>} />
          <Route path="verifikator" element={<RoleGuard route="/app/verifikator"><AppRoute><Verifier /></AppRoute></RoleGuard>} />
          <Route path="takedown" element={<RoleGuard route="/app/takedown"><AppRoute><Takedown /></AppRoute></RoleGuard>} />
          <Route path="hukum" element={<RoleGuard route="/app/hukum"><AppRoute><LegalAssistant /></AppRoute></RoleGuard>} />
          <Route path="admin" element={<RoleGuard route="/app/admin"><AppRoute><Admin /></AppRoute></RoleGuard>} />
          <Route path="keamanan" element={<RoleGuard route="/app/keamanan"><AppRoute><SecuritySettings /></AppRoute></RoleGuard>} />
          <Route path="privasi" element={<RoleGuard route="/app/privasi"><AppRoute><Privacy /></AppRoute></RoleGuard>} />
          <Route path="bantuan" element={<RoleGuard route="/app/bantuan"><AppRoute><Support /></AppRoute></RoleGuard>} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </>
  )
}
