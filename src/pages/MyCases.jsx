import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { listEvidence } from '../lib/store.js'
import {
  createSharedCasePackage,
  listMyCasePackages,
  revokeCasePackage,
  listAccessRequests,
  decideAccessRequest,
} from '../lib/cases.js'
import { listCustodyEvents, verifyCustodyChain } from '../lib/custody.js'

export default function MyCases() {
  const [evidence, setEvidence] = useState([])
  const [selectedIds, setSelectedIds] = useState([])
  const [title, setTitle] = useState('')
  const [summary, setSummary] = useState('')
  const [recipientRole, setRecipientRole] = useState('pendamping')
  const [expiresHours, setExpiresHours] = useState(72)
  const [maxOpens, setMaxOpens] = useState(5)

  const [packages, setPackages] = useState([])
  const [requests, setRequests] = useState([])
  const [custody, setCustody] = useState([])
  const [chainStatus, setChainStatus] = useState(null)

  const [lastShareUrl, setLastShareUrl] = useState('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')
  const [err, setErr] = useState('')

  const loadAll = async () => {
    const [ev, pkgs, reqs, logs] = await Promise.all([
      listEvidence(),
      listMyCasePackages(),
      listAccessRequests(),
      listCustodyEvents(),
    ])
    setEvidence(ev)
    setPackages(pkgs)
    setRequests(reqs)
    setCustody(logs)
    setChainStatus(await verifyCustodyChain(logs))
  }

  useEffect(() => {
    loadAll()
  }, [])

  const toggleSelect = (id) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]))
  }

  const handleCreatePackage = async (e) => {
    e.preventDefault()
    setErr('')
    setMsg('')
    setLastShareUrl('')
    const chosen = evidence.filter((ev) => selectedIds.includes(ev.id))
    if (!chosen.length) {
      setErr('Pilih minimal satu bukti dari Brankas untuk dimasukkan ke paket terenkripsi.')
      return
    }
    setBusy(true)
    try {
      const res = await createSharedCasePackage({
        title: title || 'Paket Bukti Pra-Forensik',
        summary,
        recipientRole,
        evidenceItems: chosen,
        expiresHours,
        maxOpens,
      })
      setLastShareUrl(res.shareUrl)
      setTitle('')
      setSummary('')
      setSelectedIds([])
      setMsg('Paket terenkripsi E2EE berhasil dibuat. Salin tautan sekarang — kunci dekripsi (#k=...) TIDAK disimpan di server.')
      await loadAll()
    } catch (x) {
      setErr(x.message || 'Gagal membuat paket E2EE.')
    } finally {
      setBusy(false)
    }
  }

  const handleRevoke = async (id) => {
    await revokeCasePackage(id)
    setMsg('Akses paket berhasil dicabut seketika.')
    await loadAll()
  }

  const handleDecision = async (reqId, approve) => {
    await decideAccessRequest(reqId, approve)
    setMsg(approve ? 'Permintaan akses lanjutan disetujui.' : 'Permintaan akses lanjutan ditolak.')
    await loadAll()
  }

  return (
    <>
      <div className="page-head">
        <span className="kicker">Enkripsi Ujung-ke-Ujung (AES-256-GCM)</span>
        <h1>Kasus Saya &amp; Berbagi</h1>
        <p className="sub">
          Bagikan metadata bukti dan manifes ke Pendamping Hukum atau Penyidik dengan persetujuan Anda. Server hanya menyimpan ciphertext; kunci dekripsi hanya ada pada fragmen URL (#k=...).
        </p>
      </div>

      {err && <p className="err" role="alert">{err}</p>}
      {msg && <p className="ok" role="status">{msg}</p>}

      {lastShareUrl && (
        <section className="card share-result-box" role="status">
          <span className="layer-num">Tautan Berbagi E2EE (Simpan &amp; Kirim lewat Kanal Aman)</span>
          <code className="share-url-code">{lastShareUrl}</code>
          <div className="btns" style={{ marginTop: '0.75rem' }}>
            <button type="button" className="btn sm" onClick={() => navigator.clipboard?.writeText(lastShareUrl)}>
              Salin Tautan Lengkap
            </button>
          </div>
          <small className="note" style={{ display: 'block', marginTop: '0.5rem' }}>
            Demi privasi, Amora AI tidak menyimpan fragmen kunci (#k=...). Jika tautan hilang, buat paket baru.
          </small>
        </section>
      )}

      <form className="card panel-form" onSubmit={handleCreatePackage}>
        <h3>Buat Paket Kasus Terenkripsi Baru</h3>
        {evidence.length === 0 ? (
          <div className="empty">
            Belum ada bukti di Brankas. <Link to="/app/brankas">Amankan bukti terlebih dahulu →</Link>
          </div>
        ) : (
          <>
            <div className="grid2">
              <label>
                Judul Kasus (terenkripsi E2EE)
                <input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Contoh: Pelaporan Pemerasan Akun X — Okt 2026"
                  required
                />
              </label>
              <label>
                Penerima yang Dituju
                <select value={recipientRole} onChange={(e) => setRecipientRole(e.target.value)}>
                  <option value="pendamping">Pendamping Hukum / LBH</option>
                  <option value="penyidik">Petugas / Penyidik Siber</option>
                </select>
              </label>
            </div>

            <label className="full">
              Catatan Kronologi Singkat (terenkripsi lokal sebelum dikirim)
              <textarea
                rows={3}
                value={summary}
                onChange={(e) => setSummary(e.target.value)}
                placeholder="Ringkasan singkat kronologi untuk Pendamping/Penyidik…"
              />
            </label>

            <div className="grid2">
              <label>
                Kedaluwarsa (jam)
                <input
                  type="number"
                  min={1}
                  max={720}
                  value={expiresHours}
                  onChange={(e) => setExpiresHours(e.target.value)}
                />
              </label>
              <label>
                Batas Maksimal Pembukaan
                <input
                  type="number"
                  min={1}
                  max={50}
                  value={maxOpens}
                  onChange={(e) => setMaxOpens(e.target.value)}
                />
              </label>
            </div>

            <div>
              <span className="nav-label" style={{ display: 'block', marginBottom: '0.5rem' }}>
                Pilih Metadata Bukti dari Brankas ({selectedIds.length} dipilih — berkas asli tidak diunggah)
              </span>
              <div className="list">
                {evidence.map((ev) => (
                  <label key={ev.id} className="td-step" style={{ cursor: 'pointer' }}>
                    <input
                      type="checkbox"
                      checked={selectedIds.includes(ev.id)}
                      onChange={() => toggleSelect(ev.id)}
                    />
                    <div>
                      <strong>{ev.name}</strong>
                      <div className="sub"><code>{ev.sha256.slice(0, 24)}…</code> · {new Date(ev.captured_at).toLocaleString('id-ID')}</div>
                    </div>
                  </label>
                ))}
              </div>
            </div>

            <button type="submit" className="btn lg" disabled={busy}>
              {busy ? 'Mengenkripsi AES-256-GCM…' : 'Enkripsi & Buat Tautan Berbagi'}
            </button>
          </>
        )}
      </form>

      {/* Permintaan Akses Lanjutan dari Pendamping/Penyidik */}
      {requests.length > 0 && (
        <section style={{ marginTop: '1.5rem' }}>
          <h2 className="section-title">Permintaan Akses Lanjutan (Hanya Anda yang Dapat Menyetujui)</h2>
          <div className="list">
            {requests.map((req) => (
              <article key={req.id} className="card item">
                <div className="item-body">
                  <div className="item-head">
                    <h3>Permintaan dari {req.requester_role}</h3>
                    <span className={`status-pill ${req.status === 'approved' ? 'good' : req.status === 'pending' ? 'accent' : 'neutral'}`}>
                      {req.status}
                    </span>
                  </div>
                  <p>{req.reason || 'Permintaan perpanjangan akses paket.'}</p>
                  <small>
                    Paket: <code>{req.package_id.slice(0, 12)}…</code> · +{req.requested_extra_opens} buka / +{req.requested_extra_hours} jam
                  </small>
                </div>
                {req.status === 'pending' && (
                  <div className="btns">
                    <button type="button" className="btn sm" onClick={() => handleDecision(req.id, true)}>
                      Setujui
                    </button>
                    <button type="button" className="danger sm" onClick={() => handleDecision(req.id, false)}>
                      Tolak
                    </button>
                  </div>
                )}
              </article>
            ))}
          </div>
        </section>
      )}

      {/* Daftar Paket Dibagikan */}
      <h2 className="section-title">Paket yang Dibagikan</h2>
      {packages.length === 0 ? (
        <div className="empty">Belum ada paket kasus yang dibagikan.</div>
      ) : (
        <div className="tbl-wrap">
          <table className="tbl">
            <thead>
              <tr>
                <th>ID Paket</th>
                <th>Penerima</th>
                <th>Dibuka</th>
                <th>Kedaluwarsa</th>
                <th>Status</th>
                <th>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {packages.map((p) => {
                const revoked = Boolean(p.revoked_at)
                const expired = new Date(p.expires_at) < new Date()
                const maxed = (p.open_count || 0) >= (p.max_opens || 1)
                const status = revoked ? 'Dicabut' : expired ? 'Kedaluwarsa' : maxed ? 'Batas Habis' : 'Aktif'
                return (
                  <tr key={p.id}>
                    <td><code>{p.id.slice(0, 12)}…</code></td>
                    <td>{p.recipient_role}</td>
                    <td>{p.open_count || 0} / {p.max_opens}</td>
                    <td>{new Date(p.expires_at).toLocaleString('id-ID')}</td>
                    <td><span className={`status-pill ${status === 'Aktif' ? 'good' : 'neutral'}`}>{status}</span></td>
                    <td>
                      {!revoked && (
                        <button type="button" className="danger sm" onClick={() => handleRevoke(p.id)}>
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

      {/* Ringkasan Chain of Custody */}
      <h2 className="section-title">Rantai Custody (Append-Only Hash Chain)</h2>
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
                <th>#</th>
                <th>Aksi</th>
                <th>Peran</th>
                <th>Hash Entri</th>
                <th>Waktu</th>
              </tr>
            </thead>
            <tbody>
              {custody.slice(-10).reverse().map((c) => (
                <tr key={c.id}>
                  <td>{c.seq}</td>
                  <td><code>{c.action}</code></td>
                  <td>{c.actor_role}</td>
                  <td><code>{String(c.entry_hash || '').slice(0, 16)}…</code></td>
                  <td>{new Date(c.created_at).toLocaleString('id-ID')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  )
}
