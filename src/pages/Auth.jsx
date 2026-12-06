import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import config from '../../config.json'
import { useAuth } from '../lib/auth.jsx'
import Logo from '../components/Logo.jsx'

const ROLE_ENTRIES = Object.entries(config.roles)

function Form({ register }) {
  const { signIn, signUp, signInAsGuest } = useAuth()
  const nav = useNavigate()
  const location = useLocation()
  const [f, setF] = useState({
    name: '',
    email: !register && location.state?.registeredEmail ? location.state.registeredEmail : '',
    password: '',
    role: config.app.defaultRole,
  })
  const [showPw, setShowPw] = useState(false)
  const [notice, setNotice] = useState(!register ? location.state?.notice || '' : '')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!register && location.state?.notice) {
      setNotice(location.state.notice)
      if (location.state.registeredEmail) {
        setF((prev) => ({ ...prev, email: location.state.registeredEmail }))
      }
    }
  }, [register, location.state])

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
        await signUp(f.name, f.email, f.password, f.role)
        nav('/masuk', {
          replace: true,
          state: {
            registeredEmail: f.email.trim().toLowerCase(),
            notice: 'Akun berhasil dibuat. Silakan masuk dengan email dan kata sandi Anda.',
          },
        })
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

  const handleGuestLogin = () => {
    signInAsGuest(f.name, f.role)
    nav('/app')
  }

  return (
    <div className="auth">
      <div className="auth-art">
        <Logo light />
        <div className="auth-art-body anim-enter">
          <h2>
            Berkas Anda tetap <em>milik Anda</em> sepenuhnya.
          </h2>
          <p>
            Hash, tanda tangan, dan segel waktu dibuat langsung di perangkat Anda. Pilih peran sesuai kebutuhan agar ruang kerja langsung menampilkan alat yang relevan.
          </p>
          <ul className="auth-points">
            <li><strong>01</strong> <span>Pelapor / Korban — Brankas Bukti, Jalur Takedown, &amp; Respon Darurat.</span></li>
            <li><strong>02</strong> <span>Pendamping Hukum / LBH — Brankas, Verifikasi, Takedown, &amp; Simulasi Sidang.</span></li>
            <li><strong>03</strong> <span>Petugas / Penyidik Siber — Verifikasi, Audit Forensik, &amp; Simulasi Sidang.</span></li>
          </ul>
        </div>
        <div />
      </div>

      <div className="auth-right">
        <form className="auth-form" onSubmit={submit}>
          <Link to="/" className="back">← Kembali ke beranda</Link>
          <h1>{register ? 'Buat akun' : 'Masuk'}</h1>

          {notice && <p className="ok" role="status">{notice}</p>}

          {register && (
            <div className="role-picker">
              <span className="role-picker-label">Pilih peran Anda</span>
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

          {!register && (
            <div className="guest-box">
              <p>Akses langsung tanpa registrasi email</p>
              <button type="button" className="btn lg" onClick={handleGuestLogin}>
                Masuk Tanpa Akun (Mode Tamu)
              </button>
            </div>
          )}

          {!register && (
            <div className="divider">
              <hr />
              <span>atau lanjutkan dengan email</span>
              <hr />
            </div>
          )}

          {register ? (
            <div className="auth-fields-2">
              <label>
                Nama panggilan
                <input value={f.name} onChange={set('name')} placeholder="Boleh nama samaran" />
              </label>
              <label>
                Email
                <input
                  type="email"
                  required
                  value={f.email}
                  onChange={set('email')}
                  placeholder="email@contoh.com"
                  autoComplete="email"
                />
              </label>
            </div>
          ) : (
            <label>
              Email
              <input
                type="email"
                value={f.email}
                onChange={set('email')}
                placeholder="email@contoh.com"
                autoComplete="email"
              />
            </label>
          )}

          <label>
            Kata sandi
            <div className="pw-wrap">
              <input
                type={showPw ? 'text' : 'password'}
                required={register}
                minLength={register ? 6 : undefined}
                value={f.password}
                onChange={set('password')}
                placeholder="Minimal 6 karakter"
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

          {err && <p className="err" role="alert">{err}</p>}

          <button className={register ? 'btn lg' : 'btn lg'} disabled={busy}>
            {busy ? 'Memproses…' : register ? `Daftar sebagai ${config.roles[f.role].badge}` : 'Masuk'}
          </button>

          <p className="alt-link">
            {register
              ? <>Sudah punya akun? <Link to="/masuk">Masuk</Link></>
              : <>Belum punya akun? <Link to="/daftar">Buat akun</Link></>}
          </p>
        </form>
      </div>
    </div>
  )
}

export const Login = () => <Form />
export const Register = () => <Form register />
