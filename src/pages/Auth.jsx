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
    setErr('')
    if (!register && location.state?.notice) {
      setNotice(location.state.notice)
      if (location.state.registeredEmail) {
        setF((prev) => ({ ...prev, email: location.state.registeredEmail }))
      }
    } else if (register) {
      setNotice('')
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

  const quickGuestRole = (roleKey) => {
    signInAsGuest(config.roles[roleKey].label, roleKey)
    nav('/app')
  }

  return (
    <div className="auth-seamless">
      {/* SISI KIRI: DEEP OBSIDIAN SHOWCASE (5/12 Lebar) */}
      <aside className="auth-left">
        <div className="auth-left-glow" aria-hidden="true" />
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
              <span className="auth-check" aria-hidden="true">✓</span>
              <div>
                <strong>100% Lokal di Peramban &amp; Tanpa Unggah Berkas</strong>
                <span>Berkas asli foto, video, atau percakapan tidak pernah dikirim ke server mana pun.</span>
              </div>
            </div>
            <div className="auth-feature-item">
              <span className="auth-check" aria-hidden="true">✓</span>
              <div>
                <strong>Paket Lampiran Pra-Forensik &amp; Segel OpenTimestamps</strong>
                <span>Manifes JSON dan Laporan PDF terstandar siap diverifikasi oleh UPTD PPA, Komdigi, maupun Polri.</span>
              </div>
            </div>
            <div className="auth-feature-item">
              <span className="auth-check" aria-hidden="true">✓</span>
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

      {/* SISI KANAN: SEAMLESS PURE WHITE FORM PANEL (7/12 Lebar) */}
      <section className="auth-right-seamless">
        <div className="auth-panel-inner anim-enter">
          <Link to="/" className="back">← Kembali ke beranda</Link>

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

          {/* Segmented Tab Switcher (Konsep Terang-main) */}
          <div className="auth-tabs" role="tablist" aria-label="Pilih mode autentikasi">
            <button
              type="button"
              role="tab"
              aria-selected={!register}
              className={`auth-tab ${!register ? 'active' : ''}`}
              onClick={() => nav('/masuk')}
            >
              Masuk
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={!!register}
              className={`auth-tab ${register ? 'active' : ''}`}
              onClick={() => nav('/daftar')}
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

          {/* Quick 1-Click Guest Role Shortcuts (Konsep Terang-main) */}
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

export const Login = () => <Form />
export const Register = () => <Form register />
