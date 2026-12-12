import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { AlertTriangle, ShieldCheck } from 'lucide-react'
import config from '../../config.json'
import { supabase } from '../lib/supabase.js'
import { useAuth } from '../lib/auth.jsx'
import { panicWipe } from '../lib/security.js'

const CONSENT_KEY = config.storageKeys.consentLog

function readLocalConsents() {
  try {
    return JSON.parse(localStorage.getItem(CONSENT_KEY) || '[]')
  } catch {
    return []
  }
}

const PURPOSES = [
  {
    key: 'metadata_preservation',
    title: 'Penyimpanan Metadata Bukti Pra-Forensik',
    desc: 'Menyimpan nama berkas, ukuran, digest SHA-256, tanda tangan ECDSA, dan manifes JSON. Berkas bukti asli tidak pernah diunggah.',
  },
  {
    key: 'ai_redacted_analysis',
    title: 'Pemrosesan AI Case Preparation Assistant (Opsional)',
    desc: 'Mengirimkan ringkasan kronologi yang PII-nya telah disamarkan secara otomatis ke layanan AI server untuk merapikan draf laporan.',
  },
]

export default function Privacy() {
  const { user, isGuest, signOut } = useAuth()
  const navigate = useNavigate()
  const [logs, setLogs] = useState([])
  const [showDeleteModal, setShowDeleteModal] = useState(false)
  const [confirmDeleteText, setConfirmDeleteText] = useState('')
  const [msg, setMsg] = useState('')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)

  const loadConsents = async () => {
    if (supabase && !isGuest && user?.id) {
      const { data } = await supabase
        .from(config.supabase.tables.consentLog)
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })
      if (data) {
        setLogs(data)
        return
      }
    }
    setLogs(readLocalConsents())
  }

  useEffect(() => {
    loadConsents()
  }, [user?.id, isGuest])

  const latestByPurpose = (purpose) => {
    const found = logs.find((l) => l.purpose === purpose)
    return found ? Boolean(found.granted) : purpose === 'metadata_preservation'
  }

  const toggleConsent = async (purpose, nextGranted) => {
    setErr('')
    setMsg('')
    const entry = {
      purpose,
      granted: Boolean(nextGranted),
      policy_version: 'UU-PDP-2026.1',
      created_at: new Date().toISOString(),
    }
    if (supabase && !isGuest && user?.id) {
      const { error } = await supabase
        .from(config.supabase.tables.consentLog)
        .insert({ ...entry, user_id: user.id })
      if (error) {
        setErr(error.message)
        return
      }
    } else {
      const next = [{ id: crypto.randomUUID(), ...entry }, ...readLocalConsents()]
      localStorage.setItem(CONSENT_KEY, JSON.stringify(next))
    }
    setMsg(`Persetujuan "${purpose}" diperbarui dan dicatat dalam riwayat persetujuan (consent_log).`)
    await loadConsents()
  }

  const handleDeleteAllData = async () => {
    setErr('')
    if (confirmDeleteText.trim().toUpperCase() !== 'HAPUS') {
      setErr('Ketik HAPUS dengan benar untuk mengonfirmasi penghapusan permanen.')
      return
    }
    setBusy(true)
    try {
      if (supabase && !isGuest && user?.id) {
        const { error } = await supabase.rpc('delete_my_account_and_data')
        if (error) throw error
      }
      await panicWipe({ supabaseClient: supabase, redirect: false })
      setShowDeleteModal(false)
      setConfirmDeleteText('')
      navigate('/', { replace: true })
      await signOut()
    } catch (x) {
      setErr(x.message || 'Gagal menghapus data di server.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <div className="page-head">
        <div>
          <span className="kicker">Kepatuhan Privasi &amp; UU PDP</span>
          <h1>Privasi &amp; Persetujuan Data</h1>
          <p className="sub">
            Kelola persetujuan pemrosesan data, pahami batasan penyimpanan lokal vs server, dan gunakan hak penghapusan data kapan saja.
          </p>
        </div>
      </div>

      {err && <p className="err" role="alert">{err}</p>}
      {msg && <p className="ok" role="status">{msg}</p>}

      {/* 1. Kelola Persetujuan */}
      <section className="card">
        <h2>Kelola Persetujuan (consent_log)</h2>
        <div className="list" style={{ marginTop: '0.75rem' }}>
          {PURPOSES.map((p) => {
            const granted = latestByPurpose(p.key)
            return (
              <div key={p.key} className="consent-row">
                <div>
                  <strong>{p.title}</strong>
                  <p className="sub" style={{ margin: '0.25rem 0 0' }}>{p.desc}</p>
                </div>
                <button
                  type="button"
                  className={granted ? 'btn-primary sm' : 'btn-secondary sm'}
                  onClick={() => toggleConsent(p.key, !granted)}
                >
                  {granted ? 'Disetujui (Cabut)' : 'Tidak Aktif (Setujui)'}
                </button>
              </div>
            )
          })}
        </div>
      </section>

      {/* 2. Penjelasan Pemrosesan Data */}
      <section className="card" style={{ marginTop: '1rem' }}>
        <div className="card-head-row">
          <h2>Penjelasan Pemrosesan Data</h2>
          <ShieldCheck size={18} className="text-teal" aria-hidden="true" />
        </div>
        <ul className="compact-list">
          <li>
            <strong>Tetap di perangkat Anda:</strong> Berkas bukti asli (foto, video, audio, dokumen), kunci privat ECDSA P-256 (non-extractable di IndexedDB), serta kunci dekripsi paket E2EE (<code>#k=...</code>).
          </li>
          <li>
            <strong>Disimpan saat masuk akun terdaftar:</strong> Metadata bukti (nama berkas, ukuran, digest SHA-256, tanda tangan, manifes JSON), ciphertext paket kasus E2EE, catatan pelacakan takedown, log persetujuan, dan Chain of Custody.
          </li>
          <li>
            <strong>Dikirim ke pihak ketiga hanya atas aksi eksplisit Anda:</strong> Digest 32-byte SHA-256 saat membuat cap waktu OpenTimestamps; serta teks kronologi yang PII-nya sudah disamarkan saat Anda menggunakan AI Case Preparation Assistant.
          </li>
        </ul>
      </section>

      {/* 3. Penghapusan Data & Akun */}
      <section className="card verify-card bad" style={{ marginTop: '1rem' }}>
        <h2>Hapus Data &amp; Akun Permanen</h2>
        <p>
          Anda dapat menghapus permanen seluruh metadata bukti, catatan pelaporan, paket berbagi, log persetujuan, kunci lokal IndexedDB pada peramban ini, serta akun terdaftar Anda.
        </p>
        <p className="sub" style={{ marginTop: '0.35rem' }}>
          <strong>Batasan penghapusan:</strong> Penghapusan akun tidak menghapus berkas bukti asli yang tersimpan di penyimpanan perangkat Anda, dan <strong>tidak dapat menarik kembali</strong> salinan informasi atau berkas yang sebelumnya sudah diunduh atau didekripsi oleh penerima berwenang.
        </p>
        <div style={{ marginTop: '1rem' }}>
          <button
            type="button"
            className="btn-danger"
            onClick={() => {
              setErr('')
              setConfirmDeleteText('')
              setShowDeleteModal(true)
            }}
          >
            Hapus Data &amp; Akun Permanen…
          </button>
        </div>
      </section>

      {/* Modal Konfirmasi Penghapusan Akun */}
      {showDeleteModal && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="delete-acct-title">
          <div className="modal-card">
            <div className="modal-head">
              <AlertTriangle size={20} className="text-danger" aria-hidden="true" />
              <h3 id="delete-acct-title">Konfirmasi Penghapusan Permanen</h3>
            </div>
            <p>
              Tindakan ini bersifat permanen dan tidak dapat dibatalkan. Data yang dihapus meliputi seluruh metadata bukti, paket E2EE, catatan takedown, riwayat persetujuan, kunci ECDSA lokal di peramban ini, dan akun Anda di server.
            </p>
            <p className="sub">
              Salinan yang sudah diunduh atau didekripsi oleh penerima sebelumnya tidak dapat dihapus dari perangkat penerima.
            </p>
            {err && <p className="err" role="alert">{err}</p>}
            <label style={{ marginTop: '0.75rem' }}>
              Ketik <code>HAPUS</code> untuk melanjutkan
              <input
                value={confirmDeleteText}
                onChange={(e) => setConfirmDeleteText(e.target.value)}
                placeholder="HAPUS"
                autoComplete="off"
              />
            </label>
            <div className="modal-actions">
              <button type="button" className="btn-secondary" onClick={() => setShowDeleteModal(false)} disabled={busy}>
                Batal
              </button>
              <button type="button" className="btn-danger" onClick={handleDeleteAllData} disabled={busy}>
                {busy ? 'Menghapus…' : 'Konfirmasi Hapus Permanen'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
