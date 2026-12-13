import { LockKeyhole, ShieldCheck } from 'lucide-react'

export default function AuthTransitionOverlay({ state }) {
  if (!state) return null
  const isLogout = state.type === 'logout'

  return (
    <div
      className={`auth-loader-overlay ${isLogout ? 'is-logout' : 'is-login'}`}
      role="status"
      aria-live="polite"
      aria-busy="true"
    >
      <div className="auth-loader-card">
        <div className="auth-loader-orb" aria-hidden="true">
          <span className="auth-loader-halo" />
          <span className="auth-loader-ring ring-outer" />
          <span className="auth-loader-ring ring-inner" />
          <span className="auth-loader-core">
            {isLogout ? <LockKeyhole size={24} /> : <ShieldCheck size={26} />}
          </span>
        </div>

        <div className="auth-loader-copy">
          <span className="auth-loader-kicker">
            {isLogout ? 'PEMBERSIHAN SESI & CACHE' : 'AUTENTIKASI AMORA AI'}
          </span>
          <strong>{state.title}</strong>
          <p>{state.subtitle}</p>
        </div>

        <div className="auth-loader-bar" aria-hidden="true">
          <span className="auth-loader-bar-fill" />
        </div>
      </div>
    </div>
  )
}
