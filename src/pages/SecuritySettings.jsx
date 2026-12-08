import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { KeyRound, LogOut, ShieldCheck, Globe } from 'lucide-react'
import { listLocalSigningKeys, rotateSigningKey } from '../lib/keystore.js'
import { useAuth } from '../lib/auth.jsx'
import { useI18n } from '../lib/i18n.jsx'
import { supabase } from '../lib/supabase.js'

export default function SecuritySettings() {
  const { user, isGuest, role, roleConfig, redeemInviteCode, signOut } = useAuth()
  const { locale, setLocale } = useI18n()
  const navigate = useNavigate()

  const [inviteCode, setInviteCode] = useState('')
  const [keys, setKeys] = useState([])
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')
  const [err, setErr] = useState('')

  useEffect(() => {
    listLocalSigningKeys().then(setKeys).catch(() => {})
  }, [])

  const handleRedeemInvite = async (e) => {
    e.preventDefault()
    setErr('')
    setMsg('')
    setBusy(true)
    try {
      const res = await redeemInviteCode(inviteCode)
      setInviteCode('')
      setMsg(`Kode undangan diterima. Peran akun Anda diperbarui menjadi: ${res?.role || 'terverifikasi'}.`)
    } catch (x) {
      setErr(x.message || 'Gagal menukar kode undangan.')
    } finally {
      setBusy(false)
    }
  }

  const handleRotate = async () => {
    setErr('')
    setMsg('')
    setBusy(true)
    try {
      const fresh = await rotateSigningKey(isGuest ? null : supabase, isGuest ? null : user?.id)
      setKeys(await listLocalSigningKeys())
      setMsg(`Kunci ECDSA P-256 berhasil dirotasi. Sidik jari aktif baru: ${fresh.fingerprint.slice(0, 16)}…`)
    } catch (x) {
      setErr(x.message || 'Gagal merotasi kunci penandatangan.')
    } finally {
      setBusy(false)
    }
  }

  const handleSafeLogout = async () => {
    try {
      sessionStorage.clear()
    } catch {}
    await signOut()
    navigate('/masuk', { replace: true })
  }

  const activeKey = keys.find((k) => k.active)

  return (
    <>
      <div className="page-head">
        <div>
          <span className="kicker">Keamanan Kunci &amp; Sesi</span>
          <h1>Pengaturan Keamanan</h1>
          <p className="sub">
            Kelola status kunci penandatangan ECDSA P-256 perangkat Anda, keamanan sesi, bahasa antarmuka, dan penukaran kode undangan lembaga.
          </p>
        </div>
      </div>

      {err && <p className="err" role="alert">{err}</p>}
      {msg && <p className="ok" role="status">{msg}</p>}

      {/* 1. Status Pendaftaran Kunci ECDSA */}
      <section className="card">
        <div className="card-head-row">
          <div>
            <span className="layer-num">Kriptografi Perangkat</span>
            <h2>
              <KeyRound size={18} aria-hidden="true" style={{ verticalAlign: 'text-bottom', marginRight: '0.4rem' }} />
              Status Kunci Penandatangan (ECDSA P-256)
            </h2>
          </div>
          <button type="button" className="btn-secondary sm" onClick={handleRotate} disabled={busy}>
            Rotasi Kunci
          </button>
        </div>
        <p className="sub">
          Kunci privat dibuat dengan properti <code>extractable: false</code> dan disimpan di IndexedDB peramban ini. Kunci privat tidak pernah meninggalkan perangkat.
        </p>
        {activeKey ? (
          <div className="detail-grid" style={{ marginTop: '0.75rem' }}>
            <div className="detail-box">
              <span className="detail-label">Sidik Jari Kunci Aktif</span>
              <code className="hash-mono">{activeKey.fingerprint}</code>
            </div>
            <div className="detail-box">
              <span className="detail-label">Status Pendaftaran</span>
              <span className={`status-pill ${isGuest ? 'warn' : 'good'}`}>
                {isGuest ? 'Lokal Saja (Mode Tamu)' : 'Terdaftar di Registri Kunci Akun'}
              </span>
              <small className="sub">Total {keys.length} versi kunci tercatat di perangkat ini.</small>
            </div>
          </div>
        ) : (
          <p className="sub" style={{ marginTop: '0.5rem' }}>
            Kunci penandatangan akan otomatis dibuat saat Anda pertama kali menyegel bukti di Brankas Bukti.
          </p>
        )}
      </section>

      {/* 2. Keamanan Sesi & Keluar Aman */}
      <section className="card" style={{ marginTop: '1rem' }}>
        <div className="card-head-row">
          <div>
            <span className="layer-num">Keamanan Sesi</span>
            <h2>
              <ShieldCheck size={18} aria-hidden="true" style={{ verticalAlign: 'text-bottom', marginRight: '0.4rem' }} />
              Sesi Aktif &amp; Keluar Aman
            </h2>
          </div>
          <button type="button" className="btn-secondary sm" onClick={handleSafeLogout}>
            <LogOut size={15} aria-hidden="true" /> Keluar Akun dengan Aman
          </button>
        </div>
        <p className="sub">
          Peran aktif: <strong>{roleConfig.label}</strong> ({isGuest ? 'Mode Tamu Lokal' : 'Akun Terdaftar'}).
          Keluar dengan aman akan mengakhiri sesi autentikasi dan membersihkan data sesi sementara tanpa menghapus bukti lokal atau kunci perangkat Anda.
        </p>
      </section>

      {/* 3. Bahasa Antarmuka */}
      <section className="card panel-form" style={{ marginTop: '1rem' }}>
        <h3>
          <Globe size={17} aria-hidden="true" style={{ verticalAlign: 'text-bottom', marginRight: '0.4rem' }} />
          Bahasa Antarmuka
        </h3>
        <label style={{ maxWidth: '420px' }}>
          Pilihan Bahasa / Gaya Bahasa
          <select value={locale} onChange={(e) => setLocale(e.target.value)}>
            <option value="id">Bahasa Indonesia (Standar)</option>
            <option value="id-simple">Bahasa Indonesia Sederhana (Ramah Trauma)</option>
            <option value="en">English</option>
          </select>
        </label>
      </section>

      {/* 4. Penukaran Kode Undangan Lembaga (khusus korban akun cloud) */}
      {!isGuest && role === 'korban' && (
        <form className="card panel-form" style={{ marginTop: '1rem' }} onSubmit={handleRedeemInvite}>
          <h3>Tukar Kode Undangan Lembaga</h3>
          <p className="sub">
            Khusus petugas Pendamping Hukum (LBH/UPTD PPA) atau Penyidik Siber yang memiliki kode undangan sekali pakai resmi dari Administrator.
          </p>
          <label style={{ maxWidth: '420px' }}>
            Kode Undangan Sekali Pakai
            <input
              value={inviteCode}
              onChange={(e) => setInviteCode(e.target.value)}
              placeholder="AMR-PEN-..."
              autoComplete="off"
              required
            />
          </label>
          <div>
            <button type="submit" className="btn-primary sm" disabled={busy}>
              {busy ? 'Memverifikasi…' : 'Tukar Kode Undangan'}
            </button>
          </div>
        </form>
      )}
    </>
  )
}
