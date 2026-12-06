import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import config from '../../config.json'
import { useAuth } from '../lib/auth.jsx'
import Logo from '../components/Logo.jsx'

const ROLE_ENTRIES = Object.entries(config.roles)

const FeatureIcon = ({ type }) => (
  <span className="auth-check" aria-hidden="true">
    {type === 'lock' && (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.85" strokeLinecap="round" strokeLinejoin="round">
        <rect x="4" y="11" width="16" height="10" rx="2.5" />
        <path d="M8 11V7a4 4 0 0 1 8 0v4" />
      </svg>
    )}
    {type === 'doc' && (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.85" strokeLinecap="round" strokeLinejoin="round">
        <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" />
        <path d="M14 3v5h5" />
        <path d="M9 13h6" />
        <path d="M9 17h4" />
      </svg>
    )}
    {type === 'roles' && (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.85" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="9" cy="8" r="3.5" />
        <path d="M3 19a6 6 0 0 1 12 0" />
        <path d="M16.5 6.5a3 3 0 0 1 0 5.5" />
        <path d="M18.5 14.5a4.5 4.5 0 0 1 3 4.5" />
      </svg>
    )}
  </span>
)

export function AuthPanel({ initialMode = 'login', embedded = false, onBackToTop }) {
  const { signIn, signUp, signInAsGuest } = useAuth()
  const nav = useNavigate()
  const location = useLocation()

  const [mode, setMode] = useState(initialMode)
  const register = mode === 'register'

  const [f, setF] = useState({
    name: '',
    email: initialMode === 'login' && location.state?.registeredEmail ? location.state.registeredEmail : '',
    password: '',
    role: config.app.defaultRole,
  })
  const [showPw, setShowPw] = useState(false)
  const [notice, setNotice] = useState(initialMode === 'login' ? location.state?.notice || '' : '')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    setMode(initialMode)
  }, [initialMode])

  useEffect(() => {
    setErr('')
    if (!register && location.state?.notice) {
      setNotice(location.state.notice)
      if (location.state.registeredEmail) {
        setF((prev) => ({ ...prev, email: location.state.registeredEmail }))
      }
    }
  }, [register, location.state])

  const switchTab = (nextMode) => {
    setErr('')
    setNotice('')
    if (embedded) {
      setMode(nextMode)
    } else {
      nav(nextMode === 'register' ? '/daftar' : '/masuk')
    }
  }

  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })

  const submit = async (e) => {
    e.preventDefault()
    setErr('')
    setNotice('')
    if (register && f.email && f.password && f.password.length < 6) {
      setErr('Kata sandi minimal 6 karakter.')
      return
    }
    setBusy(true)
    try {
      if (!f.email && !f.password) {
        signInAsGuest(f.name, f.role)
        nav('/app')
      } else if (register) {
        const cleanEmail = f.email.trim().toLowerCase()
        await signUp(f.name, cleanEmail, f.password, f.role)
        if (embedded) {
          setMode('login')
          setF((prev) => ({ ...prev, email: cleanEmail, password: '' }))
          setNotice('Akun berhasil dibuat. Silakan masuk dengan email dan kata sandi Anda.')
        } else {
          nav('/masuk', {
            replace: true,
            state: {
              registeredEmail: cleanEmail,
              notice: 'Akun berhasil dibuat. Silakan masuk dengan email dan kata sandi Anda.',
            },
          })
        }
      } else {
        await signIn(f.email, f.password)
        nav('/app')
      }
    } catch (x) {
      setErr(x.message || 'Gagal memproses. Silakan coba lagi.')
    } finally {
      setBusy(false)
    }
  }

  const quickGuestRole = (roleKey) => {
    signInAsGuest(config.roles[roleKey].label, roleKey)
    nav('/app')
  }

  return (
    <div className="auth-seamless slide-inset-reveal">
      <aside className="auth-left">
        <div className="auth-left-top">
          <Logo light />
          <span className="auth-pill-badge">PORTAL PRESERVASI BUKTI &amp; LAYANAN PUBLIK</span>
          <h2>
            Amankan Bukti Digital.
            <br />
            <span className="auth-grad-text">Tetap Utuh di Perangkat Anda.</span>
          </h2>
          <p className="auth-left-desc">
            Satu ruang kerja terpadu untuk pelapor, pendamping hukum/LBH, dan petugas verifikasi siber. Sidik jari SHA-256 dan tanda tangan ECDSA dihitung sepenuhnya secara lokal.
          </p>

          <div className="auth-feature-list">
            <div className="auth-feature-item">
              <FeatureIcon type="lock" />
              <div>
                <strong>100% Lokal di Peramban &amp; Tanpa Unggah Berkas</strong>
                <span>Berkas asli foto, video, atau percakapan tidak pernah dikirim ke server mana pun.</span>
              </div>
            </div>
            <div className="auth-feature-item">
              <FeatureIcon type="doc" />
              <div>
                <strong>Paket Lampiran Pra-Forensik &amp; Segel OpenTimestamps</strong>
                <span>Manifes JSON dan Laporan PDF terstandar siap diverifikasi oleh UPTD PPA, Komdigi, maupun Polri.</span>
              </div>
            </div>
            <div className="auth-feature-item">
              <FeatureIcon type="roles" />
              <div>
                <strong>Akses Berbasis Peran &amp; Keluar Cepat (Esc 2×)</strong>
                <span>Tampilan sidebar otomatis menyesuaikan peran Pelapor, Pendamping Hukum, atau Penyidik Siber.</span>
              </div>
            </div>
          </div>
        </div>

        <div className="auth-left-foot">
          <span>SHA-256 + ECDSA</span>
          <span>•</span>
          <span>100% Realtime</span>
          <span>•</span>
          <span className="auth-foot-accent">3 Peran Terpadu</span>
        </div>
      </aside>

      <section className="auth-right-seamless">
        <div className="auth-panel-inner">
          {embedded && onBackToTop ? (
            <button type="button" className="back back-btn" onClick={onBackToTop}>
              ↑ Kembali ke slide awal
            </button>
          ) : (
            <Link to="/" className="back">← Kembali ke beranda</Link>
          )}

          <div className="auth-head">
            <span className="auth-kicker">
              {register ? 'PENDAFTARAN AKUN BARU' : 'SESI MASUK AKUN'}
            </span>
            <h1>{register ? 'Buat Akun Baru' : 'Masuk ke Amora'}</h1>
            <p>
              {register
                ? 'Pilih peran Anda dan lengkapi formulir di bawah untuk mulai mengamankan atau memverifikasi bukti.'
                : 'Masukkan email dan kata sandi Anda untuk mengakses ruang kerja preservasi bukti.'}
            </p>
          </div>

          <div className="auth-tabs" role="tablist" aria-label="Pilih mode autentikasi">
            <button
              type="button"
              role="tab"
              aria-selected={!register}
              className={`auth-tab ${!register ? 'active' : ''}`}
              onClick={() => switchTab('login')}
            >
              Masuk
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={register}
              className={`auth-tab ${register ? 'active' : ''}`}
              onClick={() => switchTab('register')}
            >
              Daftar Akun Baru
            </button>
          </div>

          {err && <p className="err" role="alert">{err}</p>}
          {notice && <p className="ok" role="status">{notice}</p>}

          <form className="auth-form-clean" onSubmit={submit}>
            {register && (
              <div className="role-picker">
                <span className="role-picker-label">Peran Pengguna</span>
                <div className="role-grid">
                  {ROLE_ENTRIES.map(([key, info]) => (
                    <button
                      key={key}
                      type="button"
                      className={`role-card ${f.role === key ? 'active' : ''}`}
                      onClick={() => setF({ ...f, role: key })}
                    >
                      <strong>{info.label}</strong>
                      <span>{info.desc}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {register ? (
              <div className="auth-fields-2">
                <label>
                  Nama panggilan
                  <input value={f.name} onChange={set('name')} placeholder="Boleh nama samaran" />
                </label>
                <label>
                  Alamat Email
                  <input
                    type="email"
                    required
                    value={f.email}
                    onChange={set('email')}
                    placeholder="nama@email.com"
                    autoComplete="email"
                  />
                </label>
              </div>
            ) : (
              <label>
                Alamat Email
                <input
                  type="email"
                  required
                  value={f.email}
                  onChange={set('email')}
                  placeholder="nama@email.com"
                  autoComplete="email"
                />
              </label>
            )}

            <label>
              Kata Sandi
              <div className="pw-wrap">
                <input
                  type={showPw ? 'text' : 'password'}
                  required
                  minLength={register ? 6 : undefined}
                  value={f.password}
                  onChange={set('password')}
                  placeholder={register ? 'Minimal 6 karakter' : 'Masukkan kata sandi'}
                  autoComplete={register ? 'new-password' : 'current-password'}
                />
                <button
                  type="button"
                  className="pw-toggle"
                  onClick={() => setShowPw((v) => !v)}
                  aria-label={showPw ? 'Sembunyikan kata sandi' : 'Lihat kata sandi'}
                >
                  {showPw ? 'Sembunyikan' : 'Lihat'}
                </button>
              </div>
            </label>

            <button type="submit" className="btn lg auth-submit" disabled={busy}>
              {busy
                ? 'Memproses…'
                : register
                  ? `Daftar sebagai ${config.roles[f.role].badge} →`
                  : 'Masuk →'}
            </button>
          </form>

          {!register && (
            <div className="auth-quick-wrap">
              <span>Atau sekali klik masuk Mode Tamu sesuai peran:</span>
              <div className="auth-quick-grid">
                <button
                  type="button"
                  className="auth-quick-btn korban"
                  onClick={() => quickGuestRole('korban')}
                >
                  Pelapor / Korban
                </button>
                <button
                  type="button"
                  className="auth-quick-btn pendamping"
                  onClick={() => quickGuestRole('pendamping')}
                >
                  Pendamping Hukum
                </button>
                <button
                  type="button"
                  className="auth-quick-btn penyidik"
                  onClick={() => quickGuestRole('penyidik')}
                >
                  Penyidik Siber
                </button>
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  )
}

export const Login = () => <AuthPanel initialMode="login" />
export const Register = () => <AuthPanel initialMode="register" />
