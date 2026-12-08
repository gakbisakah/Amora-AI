import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { ShieldCheck, ArrowLeft } from 'lucide-react'
import { useAuth } from '../lib/auth.jsx'
import { validatePassword } from '../lib/security.js'
import Logo from '../components/Logo.jsx'

export function AuthPanel({ initialMode = 'login' }) {
  const { signIn, signUp, signInAsGuest } = useAuth()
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
    nav(nextMode === 'register' ? '/daftar' : '/masuk')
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
        nav('/masuk', {
          replace: true,
          state: { registeredEmail: cleanEmail, notice: msg },
        })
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

  const enterGuestMode = () => {
    signInAsGuest('Tamu Lokal')
    nav('/app')
  }

  return (
    <div className="auth-shell">
      <div className="auth-card-wrap">
        <div className="auth-top-bar">
          <Link to="/" className="public-brand" aria-label="Beranda Amora AI">
            <Logo />
          </Link>
          <Link to="/" className="btn-ghost sm">
            <ArrowLeft size={15} aria-hidden="true" /> Kembali ke Beranda
          </Link>
        </div>

        <main className="card auth-card">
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
              Daftar Akun
            </button>
          </div>

          <div className="auth-head">
            <h1>{register ? 'Daftar Akun Baru' : 'Masuk ke Amora AI'}</h1>
            <p className="sub">
              {register
                ? 'Pendaftaran publik selalu menetapkan peran awal Pelapor/Korban dari server. Peran Pendamping Hukum atau Penyidik hanya diberikan melalui kode undangan lembaga.'
                : 'Masukkan email dan kata sandi akun Anda untuk mengakses ruang kerja preservasi bukti.'}
            </p>
          </div>

          {err && <p className="err" role="alert">{err}</p>}
          {notice && <p className="ok" role="status">{notice}</p>}

          <form className="panel-form" onSubmit={submit}>
            {register && (
              <label>
                Nama Panggilan (boleh nama samaran)
                <input value={f.name} onChange={set('name')} placeholder="Boleh nama samaran" />
              </label>
            )}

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
                  className="btn-ghost sm pw-toggle"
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

            <button type="submit" className="btn-primary full-width" disabled={busy}>
              {busy ? 'Memproses…' : register ? 'Buat Akun' : 'Masuk'}
            </button>
          </form>

          <div className="auth-divider">
            <span>atau gunakan secara lokal</span>
          </div>

          <button type="button" className="btn-secondary full-width" onClick={enterGuestMode}>
            <ShieldCheck size={16} aria-hidden="true" />
            Masuk Mode Tamu (Lokal di Perangkat Ini)
          </button>

          <div className="auth-public-links">
            <Link to="/verifikasi">Verifikator Publik (Tanpa Login)</Link>
            <span>·</span>
            <Link to="/bantuan">Bantuan Darurat</Link>
          </div>
        </main>
      </div>
    </div>
  )
}

export const Login = () => <AuthPanel initialMode="login" />
export const Register = () => <AuthPanel initialMode="register" />
