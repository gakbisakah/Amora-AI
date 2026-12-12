import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import '../landing-legacy.css'
import config from '../../config.json'
import { useAuth } from '../lib/auth.jsx'
import { validatePassword } from '../lib/security.js'
import Logo from '../components/Logo.jsx'

const ROLE_QUICK_ACCOUNTS = [
  {
    role: 'korban',
    name: 'Pelapor Demo',
    email: 'korban@amora.id',
    password: 'AmoraDemo!2026',
  },
  {
    role: 'pendamping',
    name: 'Uji Pendamping',
    email: 'uji.amora.1796552414530@example.com',
    password: 'AmoraDemo!2026',
  },
  {
    role: 'penyidik',
    name: 'Penyidik Siber Demo',
    email: 'penyidik@amora.id',
    password: 'AmoraDemo!2026',
  },
  {
    role: 'admin',
    name: 'Admin Lembaga Demo',
    email: 'admin@amora.id',
    password: 'AmoraDemo!2026',
  },
]

export function AuthPanel({ initialMode = 'login', embedded = false, onBackToTop }) {
  const { signIn, signUp } = useAuth()
  const nav = useNavigate()
  const location = useLocation()

  const [mode, setMode] = useState(initialMode)
  const register = mode === 'register'

  const [f, setF] = useState({
    name: '',
    email: initialMode === 'login' && location.state?.registeredEmail ? location.state.registeredEmail : '',
    password: '',
    inviteCode: '',
  })
  const [showPw, setShowPw] = useState(false)
  const [notice, setNotice] = useState(initialMode === 'login' ? location.state?.notice || '' : '')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const [busyRole, setBusyRole] = useState(null)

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

    if (!f.email.trim() || !f.password) {
      setErr('Email dan kata sandi wajib diisi.')
      return
    }

    if (register) {
      const check = validatePassword(f.password)
      if (!check.valid) {
        setErr(check.reason)
        return
      }
    }

    setBusy(true)
    try {
      if (register) {
        const cleanEmail = f.email.trim().toLowerCase()
        await signUp(f.name, cleanEmail, f.password, f.inviteCode)
        const msg = f.inviteCode.trim()
          ? 'Akun berhasil dibuat. Jika kode undangan belum ditukar saat verifikasi email, Anda dapat menukarnya di Pengaturan Keamanan setelah masuk.'
          : 'Akun Pelapor/Korban berhasil dibuat. Silakan masuk dengan email dan kata sandi Anda.'
        if (embedded) {
          setMode('login')
          setF((prev) => ({ ...prev, email: cleanEmail, password: '', inviteCode: '' }))
          setNotice(msg)
        } else {
          nav('/masuk', {
            replace: true,
            state: { registeredEmail: cleanEmail, notice: msg },
          })
        }
      } else {
        await signIn(f.email, f.password)
        nav('/app')
      }
    } catch (x) {
      setErr(x.message || 'Autentikasi gagal. Periksa kembali email dan kata sandi Anda.')
    } finally {
      setBusy(false)
    }
  }

  const loginWithRoleAccount = async (account) => {
    setErr('')
    setNotice('')
    setBusy(true)
    setBusyRole(account.role)
    try {
      await signIn(account.email, account.password)
      nav('/app')
    } catch (x) {
      setErr(x.message || `Gagal masuk sebagai ${config.roles[account.role]?.label || account.role}.`)
    } finally {
      setBusy(false)
      setBusyRole(null)
    }
  }

  return (
    <div className="auth-seamless slide-inset-reveal">
      <aside className="auth-left">
        <Logo light monogram />
        <div className="auth-left-top">
          <h2>
            Amankan Bukti Digital.
            <br />
            <span className="auth-grad-text">Tetap Utuh di Perangkat Anda.</span>
          </h2>
          <p className="auth-left-desc">
            Sidik jari SHA-256, tanda tangan ECDSA non-extractable, enkripsi E2EE, dan laporan pra-forensik diproses 100% lokal tanpa mengunggah berkas asli.
          </p>
        </div>

        <div className="auth-left-foot">
          <span>100% Lokal</span>
          <span>•</span>
          <span>Tanpa Unggah Berkas</span>
          <span>•</span>
          <Link to="/verifikasi" className="auth-foot-accent">Verifikasi Publik →</Link>
        </div>
      </aside>

      <main className="auth-right-seamless">
        <div className="auth-panel-inner">
          {!embedded && (
            <div className="auth-mobile-brand">
              <Logo monogram />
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
              {register ? 'PENDAFTARAN AKUN PELAPOR' : 'SESI MASUK AKUN'}
            </span>
            <h1>{register ? 'Buat Akun Baru' : 'Masuk ke Amora AI'}</h1>
            <p>
              {register
                ? 'Pendaftaran publik hanya membuat akun Pelapor/Korban. Peran Pendamping Hukum atau Penyidik memerlukan kode undangan lembaga sekali pakai.'
                : 'Masukkan email dan kata sandi Anda. Sandi salah akan ditolak demi keamanan data.'}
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
            {register ? (
              <div className="auth-fields-2">
                <label>
                  Nama panggilan (boleh samaran)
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
                  minLength={register ? 8 : undefined}
                  value={f.password}
                  onChange={set('password')}
                  placeholder={register ? 'Minimal 8 karakter, bukan sandi umum' : 'Masukkan kata sandi'}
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

            {register && (
              <label>
                Kode Undangan Lembaga (opsional — khusus Pendamping / Penyidik)
                <input
                  value={f.inviteCode}
                  onChange={set('inviteCode')}
                  placeholder="Kosongkan jika mendaftar sebagai Pelapor/Korban"
                  autoComplete="off"
                />
              </label>
            )}

            <button type="submit" className="btn lg auth-submit" disabled={busy}>
              {busy ? 'Memproses…' : register ? 'Daftar Akun →' : 'Masuk →'}
            </button>
          </form>

          <div className="auth-quick-wrap">
            <span>Masuk cepat dengan akun terverifikasi per peran:</span>
            <div className="auth-role-cards" role="group" aria-label="Masuk cepat per peran">
              {ROLE_QUICK_ACCOUNTS.map((acc) => {
                const info = config.roles[acc.role]
                const isLoading = busyRole === acc.role
                return (
                  <button
                    key={acc.role}
                    type="button"
                    className={`auth-role-card role-${acc.role}`}
                    disabled={busy}
                    onClick={() => loginWithRoleAccount(acc)}
                  >
                    <div className="auth-role-card-top">
                      <span className="auth-role-badge">{info?.badge || acc.role}</span>
                      <span className="auth-role-arrow" aria-hidden="true">
                        {isLoading ? '…' : '→'}
                      </span>
                    </div>
                    <strong className="auth-role-title">{info?.label || acc.name}</strong>
                    <span className="auth-role-email" title={acc.email}>
                      {isLoading ? 'Memproses sesi…' : acc.email}
                    </span>
                  </button>
                )
              })}
            </div>
            <div className="auth-public-links">
              <Link to="/verifikasi">Verifikator Publik (Tanpa Login)</Link>
              <span>·</span>
              <Link to="/bantuan">Bantuan Darurat</Link>
            </div>
          </div>
        </div>
      </main>
    </div>
  )
}

export const Login = () => <AuthPanel initialMode="login" />
export const Register = () => <AuthPanel initialMode="register" />
