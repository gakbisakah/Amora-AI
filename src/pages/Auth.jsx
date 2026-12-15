import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import {
  ArrowLeft,
  Building2,
  FileImage,
  Fingerprint,
  KeyRound,
  LifeBuoy,
  Lock,
  LogIn,
  Mail,
  Scale,
  SearchCheck,
  Shield,
  ShieldCheck,
  User,
  UserPlus,
} from 'lucide-react'
import '../landing-legacy.css'
import config from '../../config.json'
import { useAuth } from '../lib/auth.jsx'
import { supabase } from '../lib/supabase.js'
import { validatePassword } from '../lib/security.js'
import Logo from '../components/Logo.jsx'

const ROLE_QUICK_ACCOUNTS = [
  {
    role: 'korban',
    name: 'Pelapor Demo',
    email: 'korban@amora.id',
    password: 'AmoraDemo!2026',
    Icon: Shield,
  },
  {
    role: 'pendamping',
    name: 'Uji Pendamping',
    email: 'uji.amora.1796552414530@example.com',
    password: 'AmoraDemo!2026',
    Icon: Scale,
  },
  {
    role: 'penyidik',
    name: 'Penyidik Siber Demo',
    email: 'penyidik@amora.id',
    password: 'AmoraDemo!2026',
    Icon: SearchCheck,
  },
  {
    role: 'admin',
    name: 'Admin Lembaga Demo',
    email: 'admin@amora.id',
    password: 'AmoraDemo!2026',
    Icon: Building2,
  },
]

function Field({ id, label, icon: Icon, valid, error, trailing, children }) {
  return (
    <div className={`fld ${valid ? 'is-valid' : ''} ${error ? 'is-error' : ''} ${trailing ? 'has-trailing' : ''}`}>
      {children}
      <label htmlFor={id} className="fld-label">{label}</label>
      <Icon size={18} className="fld-icon" aria-hidden="true" />
      <svg className="fld-check" viewBox="0 0 20 20" aria-hidden="true">
        <circle cx="10" cy="10" r="9" />
        <path d="M5.5 10.5l3 3 6-6.5" />
      </svg>
      {trailing}
      {error && <small className="fld-err" role="alert">{error}</small>}
    </div>
  )
}

function EyeIcon({ open }) {
  return (
    <svg className={`eye ${open ? 'open' : ''}`} viewBox="0 0 24 24" aria-hidden="true">
      <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" />
      <circle cx="12" cy="12" r="3" />
      <path className="slash" d="M4 4l16 16" />
    </svg>
  )
}

function Stepper({ step }) {
  const items = ['Identitas', 'Keamanan']
  return (
    <ol className="stp" aria-label="Langkah pendaftaran">
      {items.map((t, i) => (
        <li key={t} className={step > i + 1 ? 'done' : step === i + 1 ? 'now' : ''} aria-current={step === i + 1 ? 'step' : undefined}>
          <span className="stp-dot">
            {step > i + 1 ? <svg viewBox="0 0 20 20"><path d="M5 10.5l3.2 3.2L15 7" /></svg> : i + 1}
          </span>
          <span className="stp-txt">{t}</span>
        </li>
      ))}
    </ol>
  )
}

export function AuthPanel({ initialMode = 'login', embedded = false }) {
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
  const [busyRole, setBusyRole] = useState(null)
  const [step, setStep] = useState(1)
  const [hasInvite, setHasInvite] = useState(false)
  const [showDemo, setShowDemo] = useState(true)
  const [touched, setTouched] = useState({})
  const [focus, setFocus] = useState('')

  const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(f.email.trim())
  const pwRules = [
    { k: '8+ karakter', ok: f.password.length >= 8 },
    { k: 'Huruf besar & kecil', ok: /[a-z]/.test(f.password) && /[A-Z]/.test(f.password) },
    { k: 'Angka', ok: /\d/.test(f.password) },
    { k: 'Simbol', ok: /[^A-Za-z0-9]/.test(f.password) },
  ]
  const pwScore = pwRules.filter((r) => r.ok).length
  const pwLabel = ['Belum diisi', 'Lemah', 'Cukup', 'Kuat', 'Sangat kuat'][pwScore]
  const touch = (k) => () => setTouched((t) => ({ ...t, [k]: true }))

  const toggleInvite = () => {
    if (hasInvite) setF((p) => ({ ...p, inviteCode: '' }))
    setHasInvite((v) => !v)
  }

  const onMove = (e) => {
    const r = e.currentTarget.getBoundingClientRect()
    e.currentTarget.style.setProperty('--px', ((e.clientX - r.left) / r.width - 0.5).toFixed(3))
    e.currentTarget.style.setProperty('--py', ((e.clientY - r.top) / r.height - 0.5).toFixed(3))
  }

  const forgot = async () => {
    setErr('')
    setNotice('')
    if (!emailOk) {
      setTouched((t) => ({ ...t, email: true }))
      setErr('Isi alamat email dulu, lalu tekan "Lupa kata sandi?".')
      return
    }
    if (!supabase) {
      setNotice('Pengaturan ulang sandi aktif pada mode terhubung.')
      return
    }
    try {
      await supabase.auth.resetPasswordForEmail(f.email.trim())
      setNotice('Jika email terdaftar, tautan pengaturan ulang sandi sudah dikirim.')
    } catch (x) {
      setErr(x.message)
    }
  }

  useEffect(() => {
    setMode(initialMode)
    setStep(1)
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
    setStep(1)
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

    if (register && step === 1) {
      setTouched((t) => ({ ...t, email: true }))
      if (!emailOk) return
      setStep(2)
      return
    }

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
          setStep(1)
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
      if (supabase) {
        await signIn(account.email, account.password, { isDemo: true, name: account.name })
      } else {
        signInAsGuest(account.name, account.role, { isDemo: true, email: account.email })
      }
      nav('/app')
    } catch (x) {
      setErr(x.message || `Gagal masuk sebagai ${config.roles[account.role]?.label || account.role}.`)
    } finally {
      setBusy(false)
      setBusyRole(null)
    }
  }

  return (
    <div
      className={`auth-seamless ${embedded ? '' : 'slide-inset-reveal'} ${busy ? 'is-busy' : ''} ${focus === 'pw' ? 'is-pw' : ''}`}
      data-mode={mode}
    >
      <aside className="auth-left" onMouseMove={onMove}>
        <div className="auth-bg" aria-hidden="true" />
        <div className="auth-gridlines" aria-hidden="true" />
        <Logo light monogram />

        <div className="seal-stage" aria-hidden="true">
          <div className="seal-lock">
            <svg viewBox="0 0 64 64" width="56" height="56">
              <path className="shackle" d="M20 28v-8a12 12 0 0124 0v8" fill="none" stroke="currentColor" strokeWidth="5" strokeLinecap="round" />
              <rect x="14" y="28" width="36" height="28" rx="7" fill="currentColor" />
              <circle cx="32" cy="42" r="4" fill="#0B1F33" />
            </svg>
            <i className="seal-ring" />
          </div>

          <div className="seal-card">
            <div className="seal-file">
              <FileImage size={20} />
              <div>
                <b>tangkapan-layar.png</b>
                <small>Diproses di perangkat Anda</small>
              </div>
              <span className="seal-scan" />
            </div>
            <div className="seal-hash">
              <Fingerprint size={14} />
              <span>SHA-256 · contoh</span>
              <code>a3f9c2e81d04b7…</code>
            </div>
            <div className="seal-badge">
              <ShieldCheck size={14} /> TERSEGEL · UTUH
            </div>
          </div>
        </div>

        <div className="auth-left-top" key={`left-${mode}`}>
          {register ? (
            <>
              <h2>Tiga langkah <span className="auth-grad-text">melindungi bukti.</span></h2>
              <ol className="auth-steps">
                <li><b>1</b> Segel berkas di perangkat</li>
                <li><b>2</b> Bagikan paket terenkripsi</li>
                <li><b>3</b> Pendamping memverifikasi</li>
              </ol>
            </>
          ) : (
            <>
              <h2>
                Amankan Bukti Digital.
                <br />
                <span className="auth-grad-text">Tetap Utuh di Perangkat Anda.</span>
              </h2>
              <p className="auth-left-desc">
                Sidik jari SHA-256, tanda tangan ECDSA non-extractable, enkripsi E2EE, dan laporan pra-forensik diproses 100% lokal tanpa mengunggah berkas asli.
              </p>
            </>
          )}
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
        <svg className="auth-deco" viewBox="0 0 360 360" aria-hidden="true">
          <circle cx="180" cy="180" r="60" />
          <circle cx="180" cy="180" r="100" />
          <circle cx="180" cy="180" r="140" />
          <circle cx="180" cy="180" r="176" />
        </svg>

        <div className="auth-panel-inner">
          {!embedded && (
            <Link to="/" className="back">
              <ArrowLeft size={15} aria-hidden="true" />
              <span>Kembali ke beranda</span>
            </Link>
          )}

          <header className="auth-head" key={`head-${mode}-${step}`}>
            <span className="auth-kicker">
              {register ? `PENDAFTARAN · LANGKAH ${step} DARI 2` : 'MASUK RUANG KERJA'}
            </span>
            <h1>
              {register
                ? step === 1
                  ? 'Buat Akun Baru'
                  : 'Atur Kata Sandi & Akses'
                : 'Masuk ke Akun Amora AI'}
            </h1>
            <p>
              {register
                ? step === 1
                  ? 'Isi nama panggilan (boleh samaran) dan email aktif. Akun publik otomatis berstatus Pelapor/Korban.'
                  : 'Buat sandi yang kuat untuk melindungi brankas Anda. Kode undangan hanya untuk Pendamping atau Penyidik.'
                : 'Lanjutkan pengelolaan brankas bukti dan pemantauan kasus Anda.'}
            </p>
          </header>

          <div className="auth-tabs" data-mode={mode} role="tablist" aria-label="Pilih mode autentikasi">
            <button type="button" role="tab" aria-selected={!register} className={`auth-tab ${!register ? 'active' : ''}`} onClick={() => switchTab('login')}>
              <LogIn size={15} aria-hidden="true" />
              <span>Masuk</span>
            </button>
            <button type="button" role="tab" aria-selected={register} className={`auth-tab ${register ? 'active' : ''}`} onClick={() => switchTab('register')}>
              <UserPlus size={15} aria-hidden="true" />
              <span>Daftar Akun Baru</span>
            </button>
          </div>

          {register && <Stepper step={step} />}
          {err && <p className="err auth-err" role="alert">{err}</p>}
          {notice && <p className="ok" role="status">{notice}</p>}

          <form key={`form-${mode}-${step}`} className="auth-form-clean auth-swap" onSubmit={submit} noValidate>
            {/* ─── LOGIN ─── */}
            {!register && (
              <>
                <Field
                  id="auth-email"
                  label="Alamat email"
                  icon={Mail}
                  valid={emailOk}
                  error={touched.email && f.email && !emailOk ? 'Format email belum sesuai.' : ''}
                >
                  <input
                    id="auth-email"
                    type="email"
                    value={f.email}
                    onChange={set('email')}
                    onBlur={touch('email')}
                    placeholder=" "
                    autoComplete="email"
                  />
                </Field>

                <Field
                  id="auth-pw"
                  label="Kata sandi"
                  icon={Lock}
                  trailing={
                    <button
                      type="button"
                      className="fld-eye"
                      onClick={() => setShowPw((v) => !v)}
                      aria-label={showPw ? 'Sembunyikan kata sandi' : 'Lihat kata sandi'}
                      aria-pressed={showPw}
                    >
                      <EyeIcon open={showPw} />
                    </button>
                  }
                >
                  <input
                    id="auth-pw"
                    type={showPw ? 'text' : 'password'}
                    value={f.password}
                    onChange={set('password')}
                    onFocus={() => setFocus('pw')}
                    onBlur={() => setFocus('')}
                    placeholder=" "
                    autoComplete="current-password"
                  />
                </Field>

                <div className="auth-row">
                  <button type="button" className="auth-link" onClick={forgot}>Lupa kata sandi?</button>
                </div>
              </>
            )}

            {/* ─── REGISTER LANGKAH 1 ─── */}
            {register && step === 1 && (
              <>
                <Field id="reg-name" label="Nama panggilan (boleh samaran)" icon={User} valid={f.name.trim().length > 1}>
                  <input id="reg-name" value={f.name} onChange={set('name')} placeholder=" " autoComplete="nickname" />
                </Field>
                <Field
                  id="reg-email"
                  label="Alamat email"
                  icon={Mail}
                  valid={emailOk}
                  error={touched.email && !emailOk ? 'Masukkan email yang valid.' : ''}
                >
                  <input
                    id="reg-email"
                    type="email"
                    value={f.email}
                    onChange={set('email')}
                    onBlur={touch('email')}
                    placeholder=" "
                    autoComplete="email"
                  />
                </Field>
              </>
            )}

            {/* ─── REGISTER LANGKAH 2 ─── */}
            {register && step === 2 && (
              <>
                <Field
                  id="reg-pw"
                  label="Kata sandi"
                  icon={Lock}
                  valid={pwScore >= 3}
                  trailing={
                    <button
                      type="button"
                      className="fld-eye"
                      onClick={() => setShowPw((v) => !v)}
                      aria-label={showPw ? 'Sembunyikan kata sandi' : 'Lihat kata sandi'}
                      aria-pressed={showPw}
                    >
                      <EyeIcon open={showPw} />
                    </button>
                  }
                >
                  <input
                    id="reg-pw"
                    type={showPw ? 'text' : 'password'}
                    value={f.password}
                    onChange={set('password')}
                    onFocus={() => setFocus('pw')}
                    onBlur={() => setFocus('')}
                    placeholder=" "
                    autoComplete="new-password"
                  />
                </Field>

                <div className="pwbox" data-s={pwScore}>
                  <div className="pwbar" aria-hidden="true"><i /><i /><i /><i /></div>
                  <div className="pwhead"><span>Kekuatan sandi</span><b>{pwLabel}</b></div>
                  <ul className="pwrules">
                    {pwRules.map((r) => (
                      <li key={r.k} className={r.ok ? 'ok' : ''}>
                        <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5 10.5l3.2 3.2L15 7" /></svg>
                        {r.k}
                      </li>
                    ))}
                  </ul>
                </div>

                <button type="button" role="switch" aria-checked={hasInvite} className={`sw ${hasInvite ? 'on' : ''}`} onClick={toggleInvite}>
                  <span className="sw-track"><i /></span>
                  <span>Saya punya kode undangan lembaga</span>
                </button>
                <div className={`reveal ${hasInvite ? 'open' : ''}`}>
                  <div>
                    <Field id="reg-invite" label="Kode undangan (Pendamping/Penyidik)" icon={KeyRound} valid={f.inviteCode.trim().length > 3}>
                      <input
                        id="reg-invite"
                        value={f.inviteCode}
                        onChange={set('inviteCode')}
                        placeholder=" "
                        autoComplete="off"
                        tabIndex={hasInvite ? 0 : -1}
                      />
                    </Field>
                  </div>
                </div>
              </>
            )}

            <div className="auth-actions">
              {register && step === 2 && (
                <button type="button" className="auth-ghost" onClick={() => setStep(1)}>
                  <ArrowLeft size={16} aria-hidden="true" /> Kembali
                </button>
              )}
              <button type="submit" className={`auth-cta auth-submit ${busy ? 'is-loading' : ''}`} disabled={busy}>
                <span className="auth-cta-label">
                  {register ? (step === 1 ? 'Lanjut' : 'Daftar Akun') : 'Masuk ke Ruang Kerja'}
                </span>
                <svg className="auth-cta-arrow" viewBox="0 0 20 20" aria-hidden="true"><path d="M4 10h11M11 5l5 5-5 5" /></svg>
                <svg className="auth-cta-spin" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" /></svg>
              </button>
            </div>
          </form>

          {!register && (
            <section className="demo">
              <button type="button" className="demo-toggle" aria-expanded={showDemo} onClick={() => setShowDemo((v) => !v)}>
                <span className="demo-dot" aria-hidden="true" />
                <span>Mode demo juri · masuk cepat per peran</span>
                <svg className="chev" viewBox="0 0 20 20" aria-hidden="true"><path d="M5 8l5 5 5-5" /></svg>
              </button>
              <div className={`demo-body ${showDemo ? 'open' : ''}`}>
                <div>
                  <div className="demo-chips" role="group" aria-label="Masuk cepat per peran">
                    {ROLE_QUICK_ACCOUNTS.map((acc, idx) => {
                      const info = config.roles[acc.role]
                      const RoleIcon = acc.Icon
                      return (
                        <button
                          key={acc.role}
                          type="button"
                          className={`demo-chip role-${acc.role}`}
                          style={{ '--i': idx }}
                          disabled={busy}
                          tabIndex={showDemo ? 0 : -1}
                          onClick={() => loginWithRoleAccount(acc)}
                          title={acc.email}
                        >
                          <RoleIcon size={15} aria-hidden="true" />
                          <span>{busyRole === acc.role ? 'Memproses…' : info?.label || acc.name}</span>
                        </button>
                      )
                    })}
                  </div>
                </div>
              </div>
            </section>
          )}

          <div className="auth-trust" aria-label="Jaminan keamanan">
            <span><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5 10.5l3.2 3.2L15 7" /></svg>Berkas tidak diunggah</span>
            <span><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5 10.5l3.2 3.2L15 7" /></svg>Enkripsi E2EE</span>
            <span><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5 10.5l3.2 3.2L15 7" /></svg>Verifikasi terbuka</span>
          </div>

          <div className="auth-public-links">
            <Link to="/verifikasi"><ShieldCheck size={14} aria-hidden="true" /><span>Verifikator Publik (Tanpa Login)</span></Link>
            <span>·</span>
            <Link to="/bantuan" className="sos"><LifeBuoy size={14} aria-hidden="true" /><span>Bantuan Darurat</span></Link>
          </div>
        </div>
      </main>
    </div>
  )
}

export const Login = () => <AuthPanel initialMode="login" />
export const Register = () => <AuthPanel initialMode="register" />
