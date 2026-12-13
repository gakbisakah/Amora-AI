import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Share2,
  Copy,
  Check,
  ShieldAlert,
  Sparkles,
  AlertTriangle,
  Lock,
  ExternalLink,
} from 'lucide-react'
import { listEvidence } from '../lib/store.js'
import {
  createSharedCasePackage,
  listMyCasePackages,
  revokeCasePackage,
} from '../lib/cases.js'
import { listCustodyEvents, verifyCustodyChain } from '../lib/custody.js'
import { searchLegalCorpus } from '../lib/legal.js'
import { runCasePrepAI } from '../lib/ai.js'
import { useAuth } from '../lib/auth.jsx'

function formatRecipientRoleLabel(r) {
  if (r === 'all') return 'Pendamping Hukum / LBH & Penyidik Siber'
  if (r === 'penyidik') return 'Petugas / Penyidik Siber'
  return 'Pendamping Hukum / LBH'
}

export default function MyCases() {
  const { isGuest } = useAuth()
  const [evidence, setEvidence] = useState([])
  const [selectedIds, setSelectedIds] = useState([])
  const [title, setTitle] = useState('')
  const [summary, setSummary] = useState('')
  const [recipientRoles, setRecipientRoles] = useState(['pendamping'])
  const [expiresHours, setExpiresHours] = useState(72)
  const [privacyConfirmed, setPrivacyConfirmed] = useState(false)

  const [packages, setPackages] = useState([])
  const [custody, setCustody] = useState([])
  const [chainStatus, setChainStatus] = useState(null)

  const [lastShareResult, setLastShareResult] = useState(null)
  const [copiedLink, setCopiedLink] = useState(false)
  const [confirmRevokeId, setConfirmRevokeId] = useState(null)

  // AI Case Preparation Assistant state
  const [showAiPrep, setShowAiPrep] = useState(false)
  const [aiBusy, setAiBusy] = useState(false)
  const [aiResult, setAiResult] = useState(null)
  const [editableDraft, setEditableDraft] = useState('')

  const [busy, setBusy] = useState(false)
  const [loadingData, setLoadingData] = useState(true)
  const [msg, setMsg] = useState('')
  const [err, setErr] = useState('')

  const loadAll = async () => {
    setLoadingData(true)
    try {
      const results = await Promise.allSettled([
        listEvidence(),
        listMyCasePackages(),
        listCustodyEvents(),
      ])
      const [evidenceResult, packageResult, custodyResult] = results
      const ev = evidenceResult.status === 'fulfilled' && Array.isArray(evidenceResult.value) ? evidenceResult.value : []
      const pkgs = packageResult.status === 'fulfilled' && Array.isArray(packageResult.value) ? packageResult.value : []
      const logs = custodyResult.status === 'fulfilled' && Array.isArray(custodyResult.value) ? custodyResult.value : []
      setEvidence(ev)
      setPackages(pkgs)
      setCustody(logs)
      setChainStatus(await verifyCustodyChain(logs))

      const failed = results.filter((result) => result.status === 'rejected').length
      if (failed) {
        setErr(`${failed} sumber data belum berhasil dimuat. Periksa koneksi atau izin akun, lalu muat ulang halaman.`)
      }
    } catch (error) {
      setErr(error?.message || 'Gagal memuat data ruang kerja.')
    } finally {
      setLoadingData(false)
    }
  }

  useEffect(() => {
    loadAll()
  }, [])

  const toggleSelect = (id) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]))
  }

  const toggleRecipientRole = (roleKey) => {
    setRecipientRoles((prev) => {
      if (prev.includes(roleKey)) {
        const next = prev.filter((r) => r !== roleKey)
        return next.length ? next : prev
      }
      return [...prev, roleKey]
    })
  }

  const resolvedRecipientRole =
    recipientRoles.includes('pendamping') && recipientRoles.includes('penyidik')
      ? 'all'
      : recipientRoles[0] || 'pendamping'

  const handleRunCasePrep = async () => {
    if (!summary.trim()) {
      setErr('Tuliskan ringkasan kronologi terlebih dahulu agar AI Case Preparation Assistant dapat membantu merapikannya.')
      return
    }
    setErr('')
    setAiBusy(true)
    try {
      const legalRes = await searchLegalCorpus(summary)
      const res = await runCasePrepAI({
        chronology: summary,
        platform: title || 'Platform Digital',
        incidentType: 'Insiden KBGO',
        verifiedReferences: legalRes.found ? legalRes.matches : [],
      })
      setAiResult(res)
      setEditableDraft(res.draft_report || '')
    } catch (x) {
      setErr(x.message || 'Gagal menjalankan AI Case Preparation Assistant.')
    } finally {
      setAiBusy(false)
    }
  }

  const applyDraftToChronology = () => {
    if (!editableDraft.trim()) return
    setSummary(editableDraft.trim())
    setMsg('Draf yang telah Anda sunting diterapkan ke kolom kronologi kasus.')
  }

  const handleCreatePackage = async (e) => {
    e.preventDefault()
    setErr('')
    setMsg('')
    setLastShareResult(null)
    const chosen = evidence.filter((ev) => selectedIds.includes(ev.id))
    if (!chosen.length) {
      setErr('Langkah 1: Pilih minimal satu metadata bukti dari Brankas Bukti.')
      return
    }
    if (!title.trim()) {
      setErr('Langkah 2: Judul kasus wajib diisi.')
      return
    }
    if (!privacyConfirmed) {
      setErr('Langkah 5: Centang konfirmasi pemahaman privasi dan penyerahan berkas asli terlebih dahulu.')
      return
    }

    setBusy(true)
    try {
      const res = await createSharedCasePackage({
        title: title.trim(),
        summary: summary.trim(),
        recipientRole: resolvedRecipientRole,
        evidenceItems: chosen,
        expiresHours,
      })
      setLastShareResult({
        id: res.pkg.id,
        recipientRole: res.pkg.recipient_role,
        expiresAt: res.pkg.expires_at,
        shareUrl: res.shareUrl,
      })
      setTitle('')
      setSummary('')
      setSelectedIds([])
      setPrivacyConfirmed(false)
      setMsg('Paket terenkripsi E2EE berhasil dibuat. Salin tautan aman di bawah ini sekarang karena kunci dekripsi (#k=...) tidak disimpan di server.')
      await loadAll()
    } catch (x) {
      setErr(x.message || 'Gagal membuat paket E2EE.')
    } finally {
      setBusy(false)
    }
  }

  const handleCopyShareLink = async () => {
    if (!lastShareResult?.shareUrl) return
    try {
      if (!navigator.clipboard?.writeText) throw new Error('Fitur salin tidak tersedia pada peramban ini.')
      await navigator.clipboard.writeText(lastShareResult.shareUrl)
      setCopiedLink(true)
      setMsg('Tautan aman berhasil disalin. Kirim hanya kepada penerima yang berwenang.')
      window.setTimeout(() => setCopiedLink(false), 2000)
    } catch (error) {
      setErr(error?.message || 'Tautan belum dapat disalin. Salin teks tautan secara manual.')
    }
  }

  const confirmRevoke = async () => {
    if (!confirmRevokeId) return
    await revokeCasePackage(confirmRevokeId)
    setConfirmRevokeId(null)
    setMsg(
      'Akses paket berhasil dicabut. Pembukaan baru melalui server diblokir, namun salinan yang mungkin sudah diunduh atau didekripsi penerima sebelumnya tidak dapat dihapus dari perangkat penerima.'
    )
    await loadAll()
  }

  return (
    <>
      <div className="page-head">
        <div>
          <span className="kicker">Berbagi Kasus Terenkripsi (AES-256-GCM)</span>
          <h1>Kasus Saya &amp; Berbagi E2EE</h1>
          <p className="sub">
            Susun paket metadata bukti terenkripsi untuk Pendamping Hukum atau Penyidik Siber. Enkripsi dilakukan di peramban Anda; kunci dekripsi hanya berada pada fragmen tautan (#k=...).
          </p>
        </div>
      </div>

      {err && <p className="err" role="alert">{err}</p>}
      {msg && <p className="ok" role="status">{msg}</p>}

      {/* Hasil Tautan E2EE Setelah Dibagikan */}
      {lastShareResult && (
        <section className="card card-success-highlight" role="status" style={{ marginBottom: '1.25rem' }}>
          <div className="card-head-row">
            <div>
              <span className="layer-num">Paket E2EE Siap Dikirim</span>
              <h3>Referensi Paket: <code>{lastShareResult.id.slice(0, 12)}…</code></h3>
            </div>
            <span className="status-pill good">Aktif</span>
          </div>
          <p className="sub">
            Penerima: <strong>{formatRecipientRoleLabel(lastShareResult.recipientRole)}</strong> ·
            Kedaluwarsa: <strong>{new Date(lastShareResult.expiresAt).toLocaleString('id-ID')}</strong>
          </p>
          <code className="share-url-code">{lastShareResult.shareUrl}</code>
          <div className="btns" style={{ marginTop: '0.75rem' }}>
            <button type="button" className="btn-primary sm" onClick={handleCopyShareLink}>
              {copiedLink ? <Check size={15} /> : <Copy size={15} />}
              {copiedLink ? 'Tautan Tersalin' : 'Salin Tautan Aman'}
            </button>
            <button
              type="button"
              className="btn-danger sm"
              onClick={() => setConfirmRevokeId(lastShareResult.id)}
            >
              Cabut Akses Paket Ini
            </button>
          </div>
          <div className="notice-warn" style={{ marginTop: '0.75rem' }}>
            <ShieldAlert size={16} aria-hidden="true" className="notice-icon" />
            <div>
              <strong>Peringatan Keamanan Tautan Kunci (#k=...)</strong>
              <p>
                Kunci dekripsi tidak dikirim ke server HTTP, namun tautan lengkap dapat terekam di riwayat clipboard, tangkapan layar, atau riwayat peramban jika dibuka sembarangan. Kirim hanya lewat saluran terenkripsi kepada penerima berwenang, dan serahkan berkas bukti asli secara terpisah.
              </p>
            </div>
          </div>
        </section>
      )}

      {/* Formulir Terpandu 6 Langkah */}
      <form className="card panel-form" onSubmit={handleCreatePackage}>
        <div className="card-head-row">
          <div>
            <span className="layer-num">Formulir Terpandu</span>
            <h2>Buat Paket Kasus Terenkripsi</h2>
          </div>
          <span className="badge-local">
            <Lock size={14} aria-hidden="true" /> AES-256-GCM
          </span>
        </div>

        {loadingData ? (
          <div className="empty" role="status">Memuat metadata bukti dan paket kasus…</div>
        ) : evidence.length === 0 ? (
          <div className="empty">
            Belum ada bukti tersegel di Brankas.{' '}
            <Link to="/app/brankas">Amankan bukti terlebih dahulu →</Link>
          </div>
        ) : (
          <>
            {/* 1. Pilih Bukti */}
            <fieldset className="form-step-group">
              <legend>1. Pilih Metadata Bukti dari Brankas ({selectedIds.length} dipilih)</legend>
              <div className="list">
                {evidence.map((ev) => (
                  <label key={ev.id} className="check-card">
                    <input
                      type="checkbox"
                      checked={selectedIds.includes(ev.id)}
                      onChange={() => toggleSelect(ev.id)}
                    />
                    <div>
                      <strong>{ev.name}</strong>
                      <div className="sub">
                        <code>{ev.sha256.slice(0, 24)}…</code> · {new Date(ev.captured_at).toLocaleString('id-ID')}
                      </div>
                    </div>
                  </label>
                ))}
              </div>
            </fieldset>

            {/* 2. Judul & Kronologi + AI Case Preparation Assistant */}
            <fieldset className="form-step-group">
              <legend>2. Judul Kasus &amp; Kronologi Kejadian</legend>
              <label>
                Judul Kasus (dienkripsi di peramban sebelum disimpan)
                <input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Contoh: Dokumentasi Ancaman Akun Media Sosial — Desember 2026"
                  required
                />
              </label>
              <label>
                Kronologi Kejadian
                <textarea
                  rows={4}
                  value={summary}
                  onChange={(e) => setSummary(e.target.value)}
                  placeholder="Tuliskan urutan kejadian secara ringkas (waktu, platform, bentuk ancaman). Hindari menuliskan data pribadi yang tidak perlu."
                />
              </label>

              {/* AI Case Preparation Assistant (Opsional) */}
              <div className="ai-prep-box">
                <div className="ai-prep-head">
                  <div>
                    <strong>AI Case Preparation Assistant (Opsional)</strong>
                    <p className="sub">
                      Bantu merapikan kronologi, menyusun draf laporan awal yang dapat diedit, dan daftar periksa persiapan. PII otomatis disamarkan sebelum dikirim; berkas asli tidak pernah dikirim ke AI.
                    </p>
                  </div>
                  <button
                    type="button"
                    className="btn-secondary sm"
                    onClick={() => setShowAiPrep((v) => !v)}
                  >
                    <Sparkles size={14} aria-hidden="true" />
                    {showAiPrep ? 'Tutup Asisten' : 'Buka Asisten AI'}
                  </button>
                </div>

                {showAiPrep && (
                  <div className="ai-prep-body">
                    <div className="btns">
                      <button
                        type="button"
                        className="btn-primary sm"
                        onClick={handleRunCasePrep}
                        disabled={aiBusy || !summary.trim()}
                      >
                        {aiBusy ? 'Menyusun Draf (PII Disamarkan)…' : 'Rapikan Kronologi & Buat Draf'}
                      </button>
                    </div>

                    {aiResult && (
                      <div className="ai-output-card" aria-live="polite">
                        <div className="ai-output-top">
                          <span className={`ai-pill ${aiResult.ai_label === 'SIMULASI' ? 'sim' : 'ai'}`}>
                            Label Keluaran: {aiResult.ai_label}
                          </span>
                          <span className="meta-chip">PII Disamarkan Otomatis</span>
                        </div>
                        <p className="sub" style={{ marginTop: '0.5rem' }}>{aiResult.disclaimer}</p>

                        {Array.isArray(aiResult.organized_chronology) && aiResult.organized_chronology.length > 0 && (
                          <div style={{ marginTop: '0.75rem' }}>
                            <h4>Kronologi Terstruktur</h4>
                            <ol className="compact-list">
                              {aiResult.organized_chronology.map((item, idx) => (
                                <li key={idx}>
                                  <strong>{item.step}:</strong> {item.detail}
                                </li>
                              ))}
                            </ol>
                          </div>
                        )}

                        <label style={{ marginTop: '0.75rem' }}>
                          Draf Laporan (Tinjau &amp; Sunting Sebelum Digunakan)
                          <textarea
                            rows={6}
                            value={editableDraft}
                            onChange={(e) => setEditableDraft(e.target.value)}
                          />
                        </label>

                        {Array.isArray(aiResult.preparation_checklist) && (
                          <div style={{ marginTop: '0.75rem' }}>
                            <h4>Daftar Periksa Persiapan</h4>
                            <ul className="compact-list">
                              {aiResult.preparation_checklist.map((item, idx) => (
                                <li key={idx}>{item}</li>
                              ))}
                            </ul>
                          </div>
                        )}

                        {Array.isArray(aiResult.verified_references) && aiResult.verified_references.length > 0 ? (
                          <div style={{ marginTop: '0.75rem' }}>
                            <h4>Rujukan Resmi Terverifikasi</h4>
                            <ul className="compact-list">
                              {aiResult.verified_references.map((ref, idx) => (
                                <li key={idx}>
                                  <strong>{ref.law_name} ({ref.article_ref})</strong> —{' '}
                                  <a href={ref.official_url} target="_blank" rel="noopener noreferrer">
                                    Sumber Resmi <ExternalLink size={12} />
                                  </a>
                                </li>
                              ))}
                            </ul>
                          </div>
                        ) : (
                          <p className="sub" style={{ marginTop: '0.5rem' }}>
                            Rujukan hukum resmi: Tidak ditemukan rujukan resmi yang sesuai pada korpus yang dimuat.
                          </p>
                        )}

                        <div className="btns" style={{ marginTop: '0.75rem' }}>
                          <button type="button" className="btn-secondary sm" onClick={applyDraftToChronology}>
                            Gunakan Draf Ini ke Kronologi Kasus
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </fieldset>

            {/* 3 & 4. Penerima & Kedaluwarsa */}
            <div className="grid2">
              <fieldset className="form-step-group">
                <legend>3. Pilih Penerima Berwenang (bisa 1 atau semua)</legend>
                <div className="btns compact" role="group" aria-label="Pilih peran penerima paket">
                  <button
                    type="button"
                    className={recipientRoles.includes('pendamping') ? 'btn-primary sm' : 'btn-secondary sm'}
                    aria-pressed={recipientRoles.includes('pendamping')}
                    onClick={() => toggleRecipientRole('pendamping')}
                  >
                    {recipientRoles.includes('pendamping') && <Check size={14} aria-hidden="true" />}
                    Pendamping Hukum / LBH
                  </button>
                  <button
                    type="button"
                    className={recipientRoles.includes('penyidik') ? 'btn-primary sm' : 'btn-secondary sm'}
                    aria-pressed={recipientRoles.includes('penyidik')}
                    onClick={() => toggleRecipientRole('penyidik')}
                  >
                    {recipientRoles.includes('penyidik') && <Check size={14} aria-hidden="true" />}
                    Petugas / Penyidik Siber
                  </button>
                  <button
                    type="button"
                    className={resolvedRecipientRole === 'all' ? 'btn-primary sm' : 'btn-ghost sm'}
                    onClick={() => setRecipientRoles(['pendamping', 'penyidik'])}
                  >
                    Pilih Semua
                  </button>
                </div>
                <p className="sub" style={{ marginTop: '0.4rem' }}>
                  Aktif: <strong>{formatRecipientRoleLabel(resolvedRecipientRole)}</strong>
                </p>
              </fieldset>

              <fieldset className="form-step-group">
                <legend>4. Atur Masa Berlaku Akses</legend>
                <label>
                  Kedaluwarsa (jam, 1–720)
                  <input
                    type="number"
                    min={1}
                    max={720}
                    value={expiresHours}
                    onChange={(e) => setExpiresHours(e.target.value)}
                  />
                </label>
              </fieldset>
            </div>

            {/* 5. Peringatan Privasi & Penyerahan Berkas Asli */}
            <fieldset className="form-step-group">
              <legend>5. Tinjau Peringatan Privasi &amp; Batasan Berbagi</legend>
              <div className="notice-warn">
                <ShieldAlert size={18} aria-hidden="true" className="notice-icon" />
                <div>
                  <strong>Penting sebelum membagikan paket E2EE:</strong>
                  <ul className="compact-list" style={{ marginTop: '0.35rem' }}>
                    <li>Paket terenkripsi ini <strong>hanya memuat metadata, hash SHA-256, tanda tangan, manifes, dan kronologi</strong> — bukan berkas bukti asli.</li>
                    <li>Serahkan berkas bukti asli secara terpisah melalui saluran aman yang disepakati dengan penerima agar penerima dapat memverifikasinya di Verifikator.</li>
                    <li>Pencabutan akses memblokir pembukaan paket baru di server, namun <strong>tidak dapat menghapus</strong> salinan yang sudah diunduh atau didekripsi penerima.</li>
                  </ul>
                </div>
              </div>
              <label className="check-card" style={{ marginTop: '0.5rem' }}>
                <input
                  type="checkbox"
                  checked={privacyConfirmed}
                  onChange={(e) => setPrivacyConfirmed(e.target.checked)}
                />
                <span>
                  Saya memahami bahwa paket ini hanya berisi metadata terenkripsi dan berkas asli perlu diserahkan terpisah melalui saluran aman.
                </span>
              </label>
            </fieldset>

            {/* 6. Bagikan Paket */}
            <div className="form-actions-end">
              <button type="submit" className="btn-primary" disabled={busy}>
                <Share2 size={16} aria-hidden="true" />
                {busy ? 'Mengenkripsi AES-256-GCM…' : '6. Enkripsi & Bagikan Paket'}
              </button>
            </div>
          </>
        )}
      </form>

      {/* Daftar Paket Dibagikan */}
      <section style={{ marginTop: '1.75rem' }}>
        <h2>Paket yang Dibagikan ({packages.length})</h2>
        {packages.length === 0 ? (
          <div className="empty">Belum ada paket kasus yang dibagikan.</div>
        ) : (
          <div className="tbl-wrap">
            <table className="tbl">
              <thead>
                <tr>
                  <th>Referensi Paket</th>
                  <th>Penerima</th>
                  <th>Kedaluwarsa</th>
                  <th>Status</th>
                  <th>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {packages.map((p) => {
                  const revoked = Boolean(p.revoked_at)
                  const expired = new Date(p.expires_at) < new Date()
                  const status = revoked ? 'Dicabut' : expired ? 'Kedaluwarsa' : 'Aktif'
                  return (
                    <tr key={p.id}>
                      <td data-label="Referensi Paket"><code>{p.id.slice(0, 12)}…</code></td>
                      <td data-label="Penerima">{formatRecipientRoleLabel(p.recipient_role)}</td>
                      <td data-label="Kedaluwarsa">{new Date(p.expires_at).toLocaleString('id-ID')}</td>
                      <td data-label="Status">
                        <span className={`status-pill ${status === 'Aktif' ? 'good' : status === 'Dicabut' ? 'bad' : 'neutral'}`}>
                          {status}
                        </span>
                      </td>
                      <td data-label="Aksi">
                        {!revoked && (
                          <button
                            type="button"
                            className="btn-danger sm"
                            onClick={() => setConfirmRevokeId(p.id)}
                          >
                            Cabut Akses
                          </button>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Ringkasan Chain of Custody */}
      <section style={{ marginTop: '1.75rem' }}>
        <div className="section-head-row">
          <h2>Chain of Custody ({custody.length} aktivitas)</h2>
          <span className="meta-chip">
            {isGuest ? 'Penyimpanan Lokal (Peramban)' : 'Append-Only Server (PostgreSQL)'}
          </span>
        </div>
        {isGuest && (
          <p className="sub" style={{ marginBottom: '0.75rem' }}>
            Catatan: Pada Mode Tamu, rantai custody disimpan lokal di peramban dan tidak memiliki perlindungan anti-ubah setara tabel append-only di server.
          </p>
        )}
        {chainStatus && (
          <div className={`card verify-card ${chainStatus.valid ? 'good' : 'bad'}`} style={{ marginBottom: '1rem' }}>
            <strong>{chainStatus.valid ? 'Rantai Custody Utuh' : 'Peringatan: Rantai Custody Terputus'}</strong>
            <p style={{ margin: '0.25rem 0 0' }}>{chainStatus.reason}</p>
          </div>
        )}
        {custody.length > 0 && (
          <div className="tbl-wrap">
            <table className="tbl">
              <thead>
                <tr>
                  <th>Urutan</th>
                  <th>Aksi</th>
                  <th>Peran</th>
                  <th>Hash Entri</th>
                  <th>Waktu</th>
                </tr>
              </thead>
              <tbody>
                {custody.slice(-10).reverse().map((c) => (
                  <tr key={c.id}>
                    <td data-label="Urutan">#{c.seq}</td>
                    <td data-label="Aksi"><code>{c.action}</code></td>
                    <td data-label="Peran">{c.actor_role}</td>
                    <td data-label="Hash Entri"><code>{String(c.entry_hash || '').slice(0, 16)}…</code></td>
                    <td data-label="Waktu">{new Date(c.created_at).toLocaleString('id-ID')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Dialog Konfirmasi Cabut Akses */}
      {confirmRevokeId && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="revoke-pkg-title">
          <div className="modal-card">
            <div className="modal-head">
              <AlertTriangle size={20} className="text-danger" aria-hidden="true" />
              <h3 id="revoke-pkg-title">Cabut Akses Paket Kasus?</h3>
            </div>
            <p>
              Pencabutan akses akan segera memblokir pembukaan paket baru melalui server. Namun, salinan informasi yang mungkin sudah dibuka, diunduh, atau didekripsi oleh penerima sebelumnya tidak dapat dihapus secara jarak jauh.
            </p>
            <div className="modal-actions">
              <button type="button" className="btn-secondary" onClick={() => setConfirmRevokeId(null)}>
                Batal
              </button>
              <button type="button" className="btn-danger" onClick={confirmRevoke}>
                Ya, Cabut Akses Sekarang
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
