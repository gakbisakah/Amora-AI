import { useEffect, useState } from 'react'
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
    title: 'Penyimpanan Metadata Pra-Forensik (Hash, Manifes, Cap Waktu)',
    desc: 'Hanya metadata kriptografis yang disimpan. Berkas bukti asli tidak pernah diunggah.',
  },
  {
    key: 'ai_redacted_analysis',
    title: 'Analisis AI dengan Redaksi PII Otomatis',
    desc: 'Teks ancaman/kronologi disamarkan PII-nya sebelum dikirim ke Edge Function ai-proxy; tidak ada log isi pesan.',
  },
  {
    key: 'transparency_optin',
    title: 'Kontribusi Statistik Anonim Transparansi (k ≥ 5)',
    desc: 'Opsional. Hanya kategori platform dan status yang dihitung dalam agregat publik bila kelompok ≥ 5 kasus.',
  },
]

export default function Privacy() {
  const { user, isGuest, signOut } = useAuth()
  const [logs, setLogs] = useState([])
  const [confirmDelete, setConfirmDelete] = useState('')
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
    setMsg(`Persetujuan "${purpose}" berhasil diperbarui dan dicatat di consent_log.`)
    await loadConsents()
  }

  const handleDeleteAllData = async () => {
    setErr('')
    if (confirmDelete.trim().toUpperCase() !== 'HAPUS') {
      setErr('Ketik HAPUS untuk mengonfirmasi penghapusan permanen seluruh data dan akun.')
      return
    }
    setBusy(true)
    try {
      if (supabase && !isGuest && user?.id) {
        const { error } = await supabase.rpc('delete_my_account_and_data')
        if (error) throw error
      }
      await panicWipe({ supabaseClient: supabase, redirect: false })
      await signOut()
      setMsg('Seluruh data lokal, kunci, dan data akun telah dihapus secara permanen.')
    } catch (x) {
      setErr(x.message || 'Gagal menghapus data di server.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <div className="page-head">
        <span className="kicker">Kepatuhan UU No. 27 Tahun 2022 tentang Pelindungan Data Pribadi (UU PDP)</span>
        <h1>Privasi &amp; Kendali Data Anda</h1>
        <p className="sub">
          Amora AI menganut prinsip minimisasi data dan zero-upload: berkas bukti asli tidak pernah meninggalkan perangkat Anda, tidak ada pelacak pihak ketiga, dan Anda dapat mencabut persetujuan atau menghapus seluruh data kapan saja.
        </p>
      </div>

      {err && <p className="err" role="alert">{err}</p>}
      {msg && <p className="ok" role="status">{msg}</p>}

      <section className="card">
        <h3>Kelola Persetujuan (consent_log)</h3>
        <div className="list" style={{ marginTop: '0.75rem' }}>
          {PURPOSES.map((p) => {
            const granted = latestByPurpose(p.key)
            return (
              <div key={p.key} className="td-step" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <strong>{p.title}</strong>
                  <p className="sub" style={{ margin: '0.2rem 0 0' }}>{p.desc}</p>
                </div>
                <button
                  type="button"
                  className={granted ? 'btn sm' : 'ghost sm'}
                  onClick={() => toggleConsent(p.key, !granted)}
                >
                  {granted ? 'Disetujui (Cabut)' : 'Tidak Aktif (Setujui)'}
                </button>
              </div>
            )
          })}
        </div>
      </section>

      <section className="card" style={{ marginTop: '1.25rem' }}>
        <h3>Ringkasan DPIA (Data Protection Impact Assessment)</h3>
        <ul>
          <li><strong>Data yang TIDAK pernah dikumpulkan:</strong> foto, video, tangkapan layar asli, kunci privat ECDSA, dan kunci dekripsi paket E2EE (#k=...).</li>
          <li><strong>Data yang diproses:</strong> hash SHA-256, tanda tangan ECDSA, manifes JSON, ciphertext paket E2EE, serta log rantai custody.</li>
          <li><strong>Mitigasi risiko tinggi:</strong> enkripsi AES-256-GCM sisi klien, kunci non-extractable di IndexedDB, redaksi PII sebelum AI, k-anonymity ≥ 5 kasus pada transparansi, serta Panic Wipe &lt; 1 detik.</li>
        </ul>
      </section>

      <section className="card verify-card bad" style={{ marginTop: '1.25rem' }}>
        <h3>Hapus Akun &amp; Seluruh Data (Hak Penghapusan UU PDP)</h3>
        <p>
          Tindakan ini menghapus permanen seluruh metadata bukti, kasus takedown, paket berbagi, log persetujuan, kunci lokal IndexedDB, dan akun Anda. Tidak dapat dibatalkan.
        </p>
        <div className="grid2" style={{ alignItems: 'end', marginTop: '0.75rem' }}>
          <label>
            Ketik <code>HAPUS</code> untuk konfirmasi
            <input
              value={confirmDelete}
              onChange={(e) => setConfirmDelete(e.target.value)}
              placeholder="HAPUS"
            />
          </label>
          <button type="button" className="danger" onClick={handleDeleteAllData} disabled={busy}>
            {busy ? 'Menghapus…' : 'Hapus Akun & Seluruh Data Permanen'}
          </button>
        </div>
      </section>
    </>
  )
}
