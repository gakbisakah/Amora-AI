import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../lib/auth.jsx'
import Logo from '../components/Logo.jsx'

function Form({ register }) {
  const { signIn, signUp, signInAsGuest } = useAuth()
  const nav = useNavigate()
  const [f, setF] = useState({ name: '', email: '', password: '' })
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)

  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })

  const submit = async (e) => {
    e.preventDefault()
    setErr('')
    setBusy(true)
    try {
      if (!f.email && !f.password) {
        signInAsGuest()
      } else {
        register ? await signUp(f.name, f.email, f.password) : await signIn(f.email, f.password)
      }
      nav('/app')
    } catch (x) {
      setErr(x.message || 'Gagal. Periksa data Anda dan coba lagi.')
    } finally {
      setBusy(false)
    }
  }

  const handleGuestLogin = () => {
    signInAsGuest()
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
            Hash, tanda tangan, dan segel waktu dibuat langsung di perangkat Anda. Server hanya menyimpan metadata, tidak pernah berkas aslinya.
          </p>
          <ul className="auth-points">
            <li><strong>01</strong> <span>Tidak ada unggahan foto, video, atau dokumen ke server.</span></li>
            <li><strong>02</strong> <span>Bisa menggunakan nama samaran atau langsung Mode Tamu.</span></li>
            <li><strong>03</strong> <span>Tekan Esc dua kali kapan saja untuk keluar cepat.</span></li>
          </ul>
        </div>
        <div />
      </div>

      <div className="auth-right">
        <form className="auth-form" onSubmit={submit}>
          <Link to="/" className="back">← Kembali ke beranda</Link>
          <h1>{register ? 'Buat akun' : 'Masuk'}</h1>

          <div className="guest-box">
            <p>Akses langsung tanpa registrasi email</p>
            <button type="button" className="btn lg" onClick={handleGuestLogin}>
              Masuk Tanpa Akun (Mode Tamu)
            </button>
          </div>

          <div className="divider">
            <hr />
            <span>atau lanjutkan dengan email</span>
            <hr />
          </div>

          {register && (
            <label>
              Nama panggilan
              <input value={f.name} onChange={set('name')} placeholder="Boleh nama samaran" />
            </label>
          )}
          <label>
            Email
            <input type="email" value={f.email} onChange={set('email')} placeholder="email@contoh.com" autoComplete="email" />
          </label>
          <label>
            Kata sandi
            <input
              type="password"
              value={f.password}
              onChange={set('password')}
              placeholder="••••••••"
              autoComplete={register ? 'new-password' : 'current-password'}
            />
          </label>

          {err && <p className="err" role="alert">{err}</p>}

          <button className="ghost lg" disabled={busy}>
            {busy ? 'Memproses…' : register ? 'Buat akun dengan Email' : 'Masuk dengan Email'}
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
