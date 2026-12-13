import { useEffect, useState } from 'react'
import {
  ShieldCheck,
  Copy,
  Check,
  Download,
  FileText,
  Clock,
  Trash2,
  KeyRound,
  AlertTriangle,
  Lock,
  RefreshCw,
} from 'lucide-react'
import Dropzone from '../components/Dropzone.jsx'
import { sha256File, signEvidence, buildManifest, download, toB64 } from '../lib/crypto.js'
import { getOrCreateSigningKey, rotateSigningKey, listLocalSigningKeys } from '../lib/keystore.js'
import { addEvidence, listEvidence, patchEvidence, removeEvidence } from '../lib/store.js'
import { buildReport } from '../lib/pdf.js'
import { stampHash, verifyOtsProof, upgradeOtsProof } from '../lib/ots.js'
import { supabase } from '../lib/supabase.js'
import { useAuth } from '../lib/auth.jsx'
import { appendCustodyEvent } from '../lib/custody.js'

function getEvidenceRef(rec) {
  const year = rec.captured_at ? new Date(rec.captured_at).getFullYear() : new Date().getFullYear()
  return `AMR-${String(rec.sha256 || '').slice(0, 8).toUpperCase()}-${year}`
}

function getOtsBadge(rec) {
  if (!rec.ots) {
    return { code: 'UNAVAILABLE', label: 'Belum Disegel OTS', tone: 'neutral' }
  }
  const check = verifyOtsProof(rec.ots, rec.sha256)
  if (check.status === 'confirmed') {
    return {
      code: 'CONFIRMED',
      label: `Terkonfirmasi Blok #${check.blockHeight}`,
      tone: 'good',
    }
  }
  if (check.status === 'pending') {
    return { code: 'PENDING', label: 'Menunggu Konfirmasi Bitcoin', tone: 'warn' }
  }
  return { code: 'PENDING', label: 'Berkas .ots Tersimpan (Pending)', tone: 'warn' }
}

export default function Vault() {
  const { user, isGuest } = useAuth()
  const [items, setItems] = useState([])
  const [activeKey, setActiveKey] = useState(null)
  const [keyHistory, setKeyHistory] = useState([])
  const [step, setStep] = useState(1) // 1: Select, 2: Process, 3: Completed
  const [progressText, setProgressText] = useState('')
  const [progressPct, setProgressPct] = useState(0)
  const [lastSealed, setLastSealed] = useState(null)
  const [copiedId, setCopiedId] = useState('')
  const [confirmDeleteItem, setConfirmDeleteItem] = useState(null)
  const [busy, setBusy] = useState('')
  const [msg, setMsg] = useState('')
  const [err, setErr] = useState('')

  const load = async () => {
    try {
      const records = await listEvidence()
      setItems(Array.isArray(records) ? records : [])
    } catch (error) {
      setErr(error?.message || 'Data Brankas belum dapat dimuat. Periksa koneksi lalu coba lagi.')
    }
  }

  const loadKeys = async () => {
    try {
      const k = await getOrCreateSigningKey()
      setActiveKey(k)
      setKeyHistory(await listLocalSigningKeys())
    } catch (error) {
      setErr(error?.message || 'Keystore peramban belum dapat diakses. Periksa dukungan IndexedDB dan Web Crypto.')
    }
  }

  useEffect(() => {
    load()
    loadKeys()
  }, [])

  const secure = async (files) => {
    if (!files || !files.length) return
    setErr('')
    setMsg('')
    setStep(2)
    setProgressPct(10)

    let latestRecord = null
    try {
      for (let i = 0; i < files.length; i++) {
        const f = files[i]
        setProgressText(`Menghitung SHA-256 untuk ${f.name} (${i + 1}/${files.length})…`)
        setProgressPct(Math.round(((i + 0.3) / files.length) * 100))
        const sha256 = await sha256File(f)

        setProgressText(`Menandatangani ECDSA P-256 untuk ${f.name}…`)
        setProgressPct(Math.round(((i + 0.65) / files.length) * 100))
        const sig = await signEvidence(sha256, new Date().toISOString(), {
          supabaseClient: isGuest ? null : supabase,
          userId: isGuest ? null : user?.id,
        })

        setProgressText(`Menyusun Manifes JSON & mencatat Chain of Custody untuk ${f.name}…`)
        const manifest = buildManifest({ name: f.name, mime: f.type, size: f.size, sha256, sig })
        const saved = await addEvidence({
          name: f.name,
          size: f.size,
          mime: f.type,
          sha256,
          captured_at: sig.ts,
          signature: sig.signature,
          signer_fingerprint: sig.fingerprint,
          manifest,
        })
        await appendCustodyEvent({
          caseRef: saved.id,
          action: 'EVIDENCE_SEALED',
          actorRole: 'korban',
          metadata: { sha256, signer_fingerprint: sig.fingerprint },
        }).catch(() => {})

        latestRecord = saved
        setProgressPct(Math.round(((i + 1) / files.length) * 100))
      }

      setLastSealed(latestRecord)
      setStep(3)
      setMsg(
        `${files.length} berkas berhasil disegel secara lokal. Berkas asli tetap berada di perangkat Anda dan tidak diunggah.`
      )
      await load()
      await loadKeys()
    } catch (x) {
      setStep(1)
      setErr(x.message || 'Gagal menyegel berkas bukti.')
    } finally {
      setProgressText('')
    }
  }

  const anchorOts = async (e) => {
    setErr('')
    setMsg('')
    setBusy('Menyegel digest SHA-256 (32 byte) ke OpenTimestamps…')
    try {
      const ots = await stampHash(e.sha256)
      const otsB64 = toB64(ots)
      await patchEvidence(e.id, { ots: otsB64 })
      download(ots, `${e.name}.ots`, 'application/octet-stream')
      await appendCustodyEvent({
        caseRef: e.id,
        action: 'OTS_ANCHORED',
        actorRole: 'korban',
        metadata: { sha256: e.sha256 },
      }).catch(() => {})
      if (lastSealed?.id === e.id) {
        setLastSealed({ ...lastSealed, ots: otsB64 })
      }
      setMsg(
        'Berkas .ots berhasil dibuat dengan status MENUNGGU konfirmasi blok Bitcoin (PENDING). Cap waktu membuktikan keberadaan berkas saat disegel, bukan waktu kejadian insiden.'
      )
      await load()
    } catch (x) {
      setErr(x.message || 'Gagal menghubungi server calendar OpenTimestamps.')
    } finally {
      setBusy('')
    }
  }

  const checkOtsUpgrade = async (e) => {
    if (!e.ots) return
    setErr('')
    setMsg('')
    setBusy(`Memeriksa konfirmasi blok Bitcoin untuk ${e.name}…`)
    try {
      const upgraded = await upgradeOtsProof(e.ots, e.sha256)
      if (upgraded.status === 'confirmed' && upgraded.upgradedBytes) {
        const otsB64 = toB64(upgraded.upgradedBytes)
        await patchEvidence(e.id, { ots: otsB64 })
        download(upgraded.upgradedBytes, `${e.name}.ots`, 'application/octet-stream')
        await appendCustodyEvent({
          caseRef: e.id,
          action: 'OTS_CONFIRMED',
          actorRole: 'korban',
          metadata: { sha256: e.sha256, block_height: upgraded.blockHeight },
        }).catch(() => {})
        if (lastSealed?.id === e.id) {
          setLastSealed({ ...lastSealed, ots: otsB64 })
        }
        setMsg(`Bukti waktu .ots berhasil ditingkatkan: ${upgraded.summary}. File .ots terbaru telah diunduh.`)
        await load()
      } else if (upgraded.status === 'pending') {
        setMsg(upgraded.summary)
      } else {
        setErr(upgraded.reason || 'Berkas .ots tidak valid.')
      }
    } catch (x) {
      setErr(x.message || 'Gagal memeriksa konfirmasi blok Bitcoin.')
    } finally {
      setBusy('')
    }
  }

  const handleCopyHash = async (id, hash) => {
    try {
      if (!navigator.clipboard?.writeText) throw new Error('Clipboard tidak tersedia pada peramban ini.')
      await navigator.clipboard.writeText(hash)
      setCopiedId(id)
      window.setTimeout(() => setCopiedId(''), 1800)
    } catch (error) {
      setErr(error?.message || 'Hash belum dapat disalin. Silakan salin secara manual.')
    }
  }

  const handleRotateKey = async () => {
    setErr('')
    setBusy('Merotasi kunci ECDSA P-256 non-extractable…')
    try {
      const fresh = await rotateSigningKey(isGuest ? null : supabase, isGuest ? null : user?.id)
      setActiveKey(fresh)
      setKeyHistory(await listLocalSigningKeys())
      setMsg(`Kunci penandatangan berhasil dirotasi. Sidik jari aktif baru: ${fresh.fingerprint.slice(0, 16)}…`)
    } catch (error) {
      setErr(error?.message || 'Gagal merotasi kunci penandatangan.')
    } finally {
      setBusy('')
    }
  }

  const confirmDelete = async () => {
    if (!confirmDeleteItem) return
    await removeEvidence(confirmDeleteItem.id)
    if (lastSealed?.id === confirmDeleteItem.id) setLastSealed(null)
    setConfirmDeleteItem(null)
    setMsg('Metadata bukti dihapus dari daftar brankas. Berkas asli di perangkat Anda tidak disentuh.')
    await load()
  }

  return (
    <>
      <div className="page-head">
        <div>
          <span className="kicker">Preservasi Bukti Digital Lokal</span>
          <h1>Brankas Bukti</h1>
          <p className="sub">
            Segel tangkapan layar, video, audio, atau dokumen secara kriptografis di perangkat Anda menggunakan SHA-256 dan tanda tangan ECDSA P-256.
          </p>
        </div>
        <span className="badge-local">
          <Lock size={14} aria-hidden="true" />
          Pemrosesan Lokal
        </span>
      </div>

      {/* Pemberitahuan Privasi Wajib Sebelum Penyegelan */}
      <div className="notice-info" role="note">
        <ShieldCheck size={18} aria-hidden="true" className="notice-icon" />
        <div>
          <strong>Berkas asli diproses di perangkat Anda dan tidak diunggah ke penyimpanan Amora.</strong>
          <p>
            {isGuest
              ? 'Pada Mode Tamu, metadata bukti (hash SHA-256, tanda tangan, manifes) hanya disimpan secara lokal di peramban ini.'
              : 'Saat masuk dengan akun terdaftar, hanya metadata kriptografis (nama berkas, ukuran, hash SHA-256, tanda tangan ECDSA, dan manifes) yang disinkronkan ke akun Anda sesuai pengaturan privasi. Berkas asli tidak pernah diunggah.'}
          </p>
        </div>
      </div>

      {/* Indikator 3 Langkah */}
      <div className="stepper" aria-label="Tahapan penyegelan bukti">
        <div className={`stepper-item ${step >= 1 ? 'active' : ''} ${step > 1 ? 'done' : ''}`}>
          <span className="stepper-num">1</span>
          <div>
            <strong>Pilih Bukti</strong>
            <small>Seret atau pilih berkas</small>
          </div>
        </div>
        <div className={`stepper-item ${step >= 2 ? 'active' : ''} ${step > 2 ? 'done' : ''}`}>
          <span className="stepper-num">2</span>
          <div>
            <strong>Proses Kriptografi</strong>
            <small>SHA-256 &amp; ECDSA P-256</small>
          </div>
        </div>
        <div className={`stepper-item ${step === 3 ? 'active done' : ''}`}>
          <span className="stepper-num">3</span>
          <div>
            <strong>Selesai &amp; Unduh</strong>
            <small>Manifes JSON &amp; PDF</small>
          </div>
        </div>
      </div>

      {err && <p className="err" role="alert">{err}</p>}
      {busy && <p className="note" role="status">{busy}</p>}
      {msg && <p className="ok" role="status">{msg}</p>}

      {/* LANGKAH 1 — PILIH BUKTI */}
      <section className="card">
        <div className="card-head-row">
          <div>
            <span className="layer-num">Langkah 1 — Pilih Bukti</span>
            <h2>Pilih atau Letakkan Berkas Bukti</h2>
          </div>
          <span className="meta-chip">Format didukung: Gambar, Video, Audio, PDF, Teks</span>
        </div>

        <Dropzone
          onFiles={secure}
          label="Seret & letakkan berkas bukti di sini, atau klik untuk memilih"
          hint="Mendukung PNG, JPG, MP4, MP3, PDF, TXT, dan format berkas digital lainnya. Diproses 100% di peramban."
        />

        {activeKey && (
          <div className="key-inline-bar">
            <div className="key-inline-info">
              <KeyRound size={15} aria-hidden="true" />
              <span>
                Kunci penandatangan aktif (ECDSA P-256 Non-Extractable):{' '}
                <code>{activeKey.fingerprint.slice(0, 20)}…</code> ({keyHistory.length} versi)
              </span>
            </div>
            <button type="button" className="btn-secondary sm" onClick={handleRotateKey} disabled={Boolean(busy)}>
              Rotasi Kunci
            </button>
          </div>
        )}
      </section>

      {/* LANGKAH 2 — PROSES BUKTI */}
      {step === 2 && (
        <section className="card" aria-live="polite" style={{ marginTop: '1rem' }}>
          <span className="layer-num">Langkah 2 — Memproses Bukti</span>
          <h3>Menjalankan Penghitungan Kriptografi Lokal</h3>
          <p className="sub">{progressText || 'Menyiapkan hash SHA-256 dan tanda tangan ECDSA…'}</p>
          <div className="progress-track" role="progressbar" aria-valuenow={progressPct} aria-valuemin={0} aria-valuemax={100}>
            <div className="progress-fill" style={{ width: `${progressPct}%` }} />
          </div>
        </section>
      )}

      {/* LANGKAH 3 — SELESAI */}
      {step === 3 && lastSealed && (
        <section className="card card-success-highlight" aria-live="polite" style={{ marginTop: '1rem' }}>
          <div className="card-head-row">
            <div>
              <span className="layer-num">Langkah 3 — Selesai Disegel</span>
              <h3>{lastSealed.name}</h3>
            </div>
            <span className="status-pill good">Referensi: {getEvidenceRef(lastSealed)}</span>
          </div>

          <div className="detail-grid">
            <div className="detail-box">
              <span className="detail-label">Sidik Jari SHA-256</span>
              <div className="hash-copy-row">
                <code className="hash-mono">{lastSealed.sha256}</code>
                <button
                  type="button"
                  className="btn-secondary sm"
                  onClick={() => handleCopyHash(lastSealed.id, lastSealed.sha256)}
                >
                  {copiedId === lastSealed.id ? <Check size={14} /> : <Copy size={14} />}
                  {copiedId === lastSealed.id ? 'Tersalin' : 'Salin'}
                </button>
              </div>
            </div>
            <div className="detail-box">
              <span className="detail-label">Tanda Tangan Digital</span>
              <span className="status-pill good">ECDSA P-256 Terpasang</span>
              <small className="sub">Kunci: {(lastSealed.signer_fingerprint || '').slice(0, 16)}…</small>
            </div>
            <div className="detail-box">
              <span className="detail-label">Status OpenTimestamps</span>
              {(() => {
                const otsState = getOtsBadge(lastSealed)
                return <span className={`status-pill ${otsState.tone}`}>{otsState.label}</span>
              })()}
              <small className="sub">Cap waktu tidak membuktikan tanggal kejadian asli.</small>
            </div>
          </div>

          <div className="btns" style={{ marginTop: '1rem' }}>
            <button
              type="button"
              className="btn-primary"
              onClick={() => buildReport(lastSealed)}
            >
              <FileText size={16} aria-hidden="true" />
              Unduh Laporan PDF
            </button>
            <button
              type="button"
              className="btn-secondary"
              onClick={() => download(JSON.stringify(lastSealed.manifest, null, 2), `${lastSealed.name}.manifest.json`)}
            >
              <Download size={16} aria-hidden="true" />
              Unduh Manifes JSON
            </button>
            <button
              type="button"
              className="btn-secondary"
              onClick={() => anchorOts(lastSealed)}
              disabled={Boolean(busy)}
            >
              <Clock size={16} aria-hidden="true" />
              {lastSealed.ots ? 'Segel Ulang .ots' : 'Buat Cap Waktu (.ots)'}
            </button>
          </div>
        </section>
      )}

      {/* DAFTAR BUKTI TERSIMPAN */}
      <section style={{ marginTop: '1.75rem' }}>
        <div className="section-head-row">
          <h2>Daftar Bukti Tersegel ({items.length})</h2>
        </div>

        {items.length === 0 ? (
          <div className="empty">
            Belum ada bukti yang diamankan. Pilih satu atau lebih berkas pada Langkah 1 di atas untuk memulai.
          </div>
        ) : (
          <div className="tbl-wrap">
            <table className="tbl">
              <thead>
                <tr>
                  <th>Referensi &amp; Berkas</th>
                  <th>SHA-256</th>
                  <th>OpenTimestamps</th>
                  <th>Waktu Segel</th>
                  <th>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {items.map((e) => {
                  const otsState = getOtsBadge(e)
                  return (
                    <tr key={e.id}>
                      <td data-label="Referensi & Berkas">
                        <strong>{e.name}</strong>
                        <div className="sub">
                          <code>{getEvidenceRef(e)}</code> · {(e.size / 1024).toFixed(1)} KB
                        </div>
                      </td>
                      <td data-label="SHA-256">
                        <div className="hash-copy-row">
                          <code>{e.sha256.slice(0, 18)}…</code>
                          <button
                            type="button"
                            className="btn-ghost sm"
                            onClick={() => handleCopyHash(e.id, e.sha256)}
                            aria-label={`Salin hash SHA-256 untuk ${e.name}`}
                          >
                            {copiedId === e.id ? <Check size={14} /> : <Copy size={14} />}
                          </button>
                        </div>
                      </td>
                      <td data-label="OpenTimestamps">
                        <div className="btns compact" style={{ alignItems: 'center' }}>
                          <span className={`status-pill ${otsState.tone}`}>{otsState.label}</span>
                          {otsState.code === 'PENDING' && (
                            <button
                              type="button"
                              className="btn-ghost sm"
                              onClick={() => checkOtsUpgrade(e)}
                              disabled={Boolean(busy)}
                              title="Cek apakah blok Bitcoin sudah terkonfirmasi untuk meningkatkan berkas .ots"
                            >
                              <RefreshCw size={13} aria-hidden="true" /> Cek Konfirmasi
                            </button>
                          )}
                        </div>
                      </td>
                      <td data-label="Waktu Segel">{new Date(e.captured_at).toLocaleString('id-ID')}</td>
                      <td data-label="Aksi">
                        <div className="btns compact">
                          <button
                            type="button"
                            className="btn-secondary sm"
                            onClick={() => download(JSON.stringify(e.manifest, null, 2), `${e.name}.manifest.json`)}
                          >
                            JSON
                          </button>
                          <button type="button" className="btn-secondary sm" onClick={() => buildReport(e)}>
                            PDF
                          </button>
                          <button
                            type="button"
                            className="btn-secondary sm"
                            onClick={() => anchorOts(e)}
                            disabled={Boolean(busy)}
                          >
                            .ots
                          </button>
                          <button
                            type="button"
                            className="btn-danger sm"
                            onClick={() => setConfirmDeleteItem(e)}
                            aria-label={`Hapus metadata ${e.name}`}
                          >
                            <Trash2 size={14} aria-hidden="true" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Dialog Konfirmasi Hapus Metadata */}
      {confirmDeleteItem && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="del-ev-title">
          <div className="modal-card">
            <div className="modal-head">
              <AlertTriangle size={20} className="text-danger" aria-hidden="true" />
              <h3 id="del-ev-title">Hapus Metadata Bukti?</h3>
            </div>
            <p>
              Anda akan menghapus catatan metadata untuk <strong>{confirmDeleteItem.name}</strong> dari Brankas Bukti.
              Berkas asli di perangkat Anda tidak dihapus, dan salinan paket yang sudah diunduh penerima sebelumnya tidak dapat ditarik kembali.
            </p>
            <div className="modal-actions">
              <button type="button" className="btn-secondary" onClick={() => setConfirmDeleteItem(null)}>
                Batal
              </button>
              <button type="button" className="btn-danger" onClick={confirmDelete}>
                Ya, Hapus Metadata
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
