import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { LockOpen, ShieldCheck, ShieldAlert, FileSearch, Trash2, Download, ArrowRight } from 'lucide-react'
import { useAuth } from '../lib/auth.jsx'
import {
  parseShareLink,
  openAndDecryptCasePackage,
  getActiveIncomingCase,
  clearActiveIncomingCase,
} from '../lib/cases.js'
import { verifyCustodyChain } from '../lib/custody.js'

export default function IncomingCases() {
  const { role } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const [shareLinkInput, setShareLinkInput] = useState('')
  const [activeCase, setActiveCase] = useState(() => getActiveIncomingCase())
  const [custodyCheck, setCustodyCheck] = useState(null)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [msg, setMsg] = useState('')

  const inspectCase = async (data) => {
    if (!data) return
    setActiveCase(data)
    if (Array.isArray(data.custodyLog)) {
      setCustodyCheck(await verifyCustodyChain(data.custodyLog))
    }
  }

  // Otomatis buka jika datang dari tautan ?pkg=...#k=..., lalu segera bersihkan fragmen #k= dari address bar
  useEffect(() => {
    const params = new URLSearchParams(location.search)
    const pkgId = params.get('pkg')
    const hashParams = new URLSearchParams(location.hash.replace(/^#/, ''))
    const keyFragment = hashParams.get('k')
    if (pkgId && keyFragment) {
      try {
        window.history.replaceState(null, '', '/app/kasus-masuk')
      } catch {}
      setBusy(true)
      setErr('')
      openAndDecryptCasePackage(pkgId, keyFragment, role)
        .then(inspectCase)
        .catch((x) => setErr(x.message || 'Gagal membuka paket terenkripsi.'))
        .finally(() => setBusy(false))
    } else if (activeCase) {
      inspectCase(activeCase)
    }
  }, [location.search, location.hash])

  const handleOpenLink = async (e) => {
    e.preventDefault()
    setErr('')
    setMsg('')
    setBusy(true)
    try {
      const { packageId, keyFragment } = parseShareLink(shareLinkInput)
      const data = await openAndDecryptCasePackage(packageId, keyFragment, role)
      await inspectCase(data)
      setShareLinkInput('')
      setMsg('Paket berhasil didekripsi secara lokal di peramban Anda.')
    } catch (x) {
      setErr(
        x.message ||
          'Gagal mendekripsi paket. Pastikan tautan beserta fragmen kunci (#k=...) lengkap, peran sesuai, serta akses belum dicabut atau kedaluwarsa.'
      )
    } finally {
      setBusy(false)
    }
  }

  const handleClearSession = () => {
    clearActiveIncomingCase()
    setActiveCase(null)
    setCustodyCheck(null)
    setMsg('Tampilan paket aktif dibersihkan dari sesi peramban ini.')
  }

  const handleDownloadManifest = (ev) => {
    if (!ev?.manifest) return
    const blob = new Blob([JSON.stringify(ev.manifest, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${ev.name || 'bukti'}.manifest.json`
    a.click()
    URL.revokeObjectURL(url)
  }

  const handleSendToVerifier = (ev) => {
    if (!ev?.manifest) return
    navigate('/app/verifikator', {
      state: {
        preloadedManifest: ev.manifest,
        preloadedFileName: ev.name || 'bukti',
        preloadedOtsB64: ev.ots || null,
      },
    })
  }

  const timelineEntries = Array.isArray(activeCase?.custodyTimeline) && activeCase.custodyTimeline.length > 0
    ? activeCase.custodyTimeline
    : Array.isArray(activeCase?.custodyLog)
      ? activeCase.custodyLog
      : []

  return (
    <>
      <div className="page-head">
        <div>
          <span className="kicker">Penerimaan Paket Terenkripsi E2EE</span>
          <h1>Kasus Masuk</h1>
          <p className="sub">
            Buka dan dekripsi paket metadata kasus yang dibagikan pelapor secara lokal di peramban. Kunci dekripsi (#k=...) tidak pernah dikirim ke server.
          </p>
        </div>
      </div>

      {err && <p className="err" role="alert">{err}</p>}
      {msg && <p className="ok" role="status">{msg}</p>}

      <form className="card panel-form" onSubmit={handleOpenLink}>
        <label>
          Tautan Paket Terenkripsi dari Pelapor (?pkg=...#k=...)
          <input
            value={shareLinkInput}
            onChange={(e) => setShareLinkInput(e.target.value)}
            placeholder="Tempel tautan lengkap beserta fragmen #k=..."
            autoComplete="off"
            required
          />
        </label>
        <div className="form-actions-end">
          <button type="submit" className="btn-primary" disabled={busy}>
            <LockOpen size={16} aria-hidden="true" />
            {busy ? 'Mendekripsi Lokal…' : 'Buka & Dekripsi Paket'}
          </button>
        </div>
      </form>

      {activeCase ? (
        <section style={{ marginTop: '1.5rem' }}>
          <div className="card">
            <div className="card-head-row">
              <div>
                <span className="layer-num">Status Dekripsi: Berhasil (Lokal di Peramban)</span>
                <h2>{activeCase.title}</h2>
              </div>
              <span className="status-pill good">
                <ShieldCheck size={14} aria-hidden="true" /> Terdekripsi
              </span>
            </div>

            {activeCase.summary && (
              <div className="chronology-box">
                <span className="detail-label">Ringkasan Kronologi</span>
                <p style={{ whiteSpace: 'pre-wrap', margin: '0.25rem 0 0' }}>{activeCase.summary}</p>
              </div>
            )}

            <div className="notice-info" style={{ marginTop: '1rem' }}>
              <ShieldAlert size={18} aria-hidden="true" className="notice-icon" />
              <div>
                <strong>Penyerahan Berkas Asli Terpisah</strong>
                <p>
                  Paket terenkripsi ini hanya memuat metadata bukti, digest SHA-256, tanda tangan, manifes, dan rantai custody.
                  Untuk menjalankan verifikasi integritas 4 lapisan, minta berkas bukti asli melalui saluran aman yang disepakati lalu periksa di Verifikator lokal.
                </p>
              </div>
            </div>

            <div className="btns" style={{ marginTop: '1rem' }}>
              <Link to="/app/verifikator" className="btn-primary sm">
                <FileSearch size={15} aria-hidden="true" /> Buka Verifikator Bukti
              </Link>
              <button type="button" className="btn-secondary sm" onClick={handleClearSession}>
                <Trash2 size={15} aria-hidden="true" /> Tutup Tampilan Kasus
              </button>
            </div>
          </div>

          {custodyCheck && (
            <div className={`card verify-card ${custodyCheck.valid ? 'good' : 'bad'}`} style={{ marginTop: '1rem' }}>
              <strong>Verifikasi Chain of Custody: {custodyCheck.valid ? 'UTUH' : 'TERPUTUS'}</strong>
              <p style={{ margin: '0.25rem 0 0' }}>
                {timelineEntries.length > 0
                  ? `${timelineEntries.length} aktivitas tercatat dalam paket ini (segel → berbagi → buka).`
                  : custodyCheck.reason}
              </p>
              {timelineEntries.length > 0 && (
                <div className="tbl-wrap" style={{ marginTop: '0.75rem' }}>
                  <table className="tbl">
                    <thead>
                      <tr>
                        <th>Waktu</th>
                        <th>Aktivitas</th>
                        <th>Peran</th>
                      </tr>
                    </thead>
                    <tbody>
                      {timelineEntries.map((item, idx) => (
                        <tr key={item.id || `${item.action}-${idx}`}>
                          <td data-label="Waktu">
                            {item.created_at ? new Date(item.created_at).toLocaleString('id-ID') : '-'}
                          </td>
                          <td data-label="Aktivitas"><code>{item.action}</code></td>
                          <td data-label="Peran">{item.actor_role || '-'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          <section style={{ marginTop: '1.5rem' }}>
            <h2>Daftar Metadata Bukti ({activeCase.evidence?.length || 0})</h2>
            <div className="tbl-wrap">
              <table className="tbl">
                <thead>
                  <tr>
                    <th>Nama Berkas</th>
                    <th>SHA-256</th>
                    <th>Sidik Jari Kunci</th>
                    <th>Waktu Segel</th>
                    <th>Aksi Verifikasi</th>
                  </tr>
                </thead>
                <tbody>
                  {(activeCase.evidence || []).map((e) => (
                    <tr key={e.id || e.sha256}>
                      <td data-label="Nama Berkas"><strong>{e.name}</strong></td>
                      <td data-label="SHA-256"><code>{e.sha256.slice(0, 20)}…</code></td>
                      <td data-label="Sidik Jari Kunci">
                        <code>{e.signer_fingerprint ? `${e.signer_fingerprint.slice(0, 14)}…` : '-'}</code>
                      </td>
                      <td data-label="Waktu Segel">{new Date(e.captured_at).toLocaleString('id-ID')}</td>
                      <td data-label="Aksi Verifikasi">
                        {e.manifest ? (
                          <div className="btns compact">
                            <button
                              type="button"
                              className="btn-primary sm"
                              onClick={() => handleSendToVerifier(e)}
                            >
                              Bawa ke Verifikator <ArrowRight size={14} aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              className="btn-secondary sm"
                              onClick={() => handleDownloadManifest(e)}
                            >
                              <Download size={14} aria-hidden="true" /> JSON
                            </button>
                          </div>
                        ) : (
                          <span className="sub">Manifes tidak tersedia</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </section>
      ) : (
        <div className="empty" style={{ marginTop: '1.25rem' }}>
          Belum ada paket kasus aktif yang dibuka. Tempel tautan E2EE dari pelapor pada formulir di atas.
        </div>
      )}
    </>
  )
}
