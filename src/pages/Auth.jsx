import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import config from '../../config.json'
import { useAuth } from '../lib/auth.jsx'
import Logo from '../components/Logo.jsx'

const ROLE_ENTRIES = Object.entries(config.roles)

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
        <Logo light />
        <div className="auth-left-top">
          <h2>
            Amankan Bukti Digital.
            <br />
            <span className="auth-grad-text">Tetap Utuh di Perangkat Anda.</span>
          </h2>
          <p className="auth-left-desc">
            Sidik jari SHA-256, tanda tangan ECDSA, dan laporan pra-forensik diproses 100% lokal tanpa mengunggah berkas asli.
          </p>
        </div>

        <div className="auth-left-foot">
          <span>100% Lokal</span>
          <span>•</span>
          <span>Realtime</span>
          <span>•</span>
          <span className="auth-foot-accent">3 Peran Terpadu</span>
        </div>
      </aside>

      <section className="auth-right-seamless">
        <div className="auth-panel-inner">
          {!embedded && (
            <div className="auth-mobile-brand">
              <Logo />
              <Link to="/" className="back">← Beranda</Link>
            </div>
          )}
          {embedded && onBackToTop ? (
            <button type="button" className="back back-btn" onClick={onBackToTop}>
              ↑ Kembali ke slide awal
            </button>
          ) : !embedded ? (
            <Link to="/" className="back desktop-only-back">← Kembali ke beranda</Link>
          ) : null}

          <div className="auth-head">
            <span className="auth-kicker">
              {register ? 'PENDAFTARAN AKUN BARU' : 'SESI MASUK AKUN'}
            </span>
            <h1>{register ? 'Buat Akun Baru' : 'Masuk ke Amora AI'}</h1>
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
