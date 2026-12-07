import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useAuth } from '../lib/auth.jsx'
import {
  parseShareLink,
  openAndDecryptCasePackage,
  getActiveIncomingCase,
  createAccessRequest,
} from '../lib/cases.js'
import { verifyCustodyChain } from '../lib/custody.js'
import { merkleRoot } from '../lib/crypto.js'

export default function IncomingCases() {
  const { role } = useAuth()
  const location = useLocation()
  const [shareLinkInput, setShareLinkInput] = useState('')
  const [activeCase, setActiveCase] = useState(() => getActiveIncomingCase())
  const [custodyCheck, setCustodyCheck] = useState(null)
  const [localMerkle, setLocalMerkle] = useState('')
  const [reqReason, setReqReason] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [msg, setMsg] = useState('')

  const inspectCase = async (data) => {
    if (!data) return
    setActiveCase(data)
    if (Array.isArray(data.custodyLog)) {
      setCustodyCheck(await verifyCustodyChain(data.custodyLog))
    }
    if (Array.isArray(data.evidence) && data.evidence.length) {
      setLocalMerkle((await merkleRoot(data.evidence.map((e) => e.sha256))) || '')
    }
  }

  // Otomatis buka jika pengguna datang dari tautan ?pkg=...#k=...
  useEffect(() => {
    const params = new URLSearchParams(location.search)
    const pkgId = params.get('pkg')
    const hashParams = new URLSearchParams(location.hash.replace(/^#/, ''))
    const keyFragment = hashParams.get('k')
    if (pkgId && keyFragment) {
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
      setMsg('Paket berhasil didekripsi secara lokal di peramban Anda. Data kini siap dipakai di Audit Forensik & Simulasi Sidang.')
    } catch (x) {
      setErr(x.message || 'Gagal mendekripsi paket. Pastikan tautan dan fragmen kunci (#k=...) lengkap serta akses belum dicabut.')
    } finally {
      setBusy(false)
    }
  }

  const handleRequestExtension = async (e) => {
    e.preventDefault()
    if (!activeCase?.packageId || !reqReason.trim()) return
    setErr('')
    setMsg('')
    try {
      await createAccessRequest({
        packageId: activeCase.packageId,
        requesterRole: role,
        reason: reqReason.trim(),
      })
      setReqReason('')
      setMsg('Permintaan akses lanjutan dikirim. Hanya korban/pelapor yang dapat menyetujuinya.')
    } catch (x) {
      setErr(x.message || 'Gagal mengirim permintaan akses lanjutan.')
    }
  }

  return (
    <>
      <div className="page-head">
        <span className="kicker">Penerimaan Paket Terenkripsi E2EE</span>
        <h1>Kasus Masuk</h1>
        <p className="sub">
          Tempel tautan berbagi E2EE dari pelapor/korban untuk mendekripsi metadata bukti secara lokal. Kunci dekripsi (#k=...) tidak pernah dikirim ke server.
        </p>
      </div>

      {err && <p className="err" role="alert">{err}</p>}
      {msg && <p className="ok" role="status">{msg}</p>}

      <form className="card panel-form" onSubmit={handleOpenLink}>
        <label className="full">
          Tautan Paket Terenkripsi dari Korban (?pkg=...#k=...)
          <input
            value={shareLinkInput}
            onChange={(e) => setShareLinkInput(e.target.value)}
            placeholder="Tempel tautan lengkap beserta fragmen #k=..."
            required
          />
        </label>
        <button type="submit" className="btn lg" disabled={busy}>
          {busy ? 'Mendekripsi Lokal…' : 'Buka & Dekripsi Paket'}
        </button>
      </form>

      {activeCase && (
        <section style={{ marginTop: '1.5rem' }}>
          <div className="card">
            <div className="item-head">
              <div>
                <span className="layer-num">Paket Kasus Aktif (Terdekripsi Lokal)</span>
                <h2 style={{ margin: '0.25rem 0' }}>{activeCase.title}</h2>
              </div>
              <span className="status-pill good">
                Dibuka {activeCase.openCount}/{activeCase.maxOpens}
              </span>
            </div>
            {activeCase.summary && <p>{activeCase.summary}</p>}
            {localMerkle && (
              <p className="sub">
                Merkle Root Lokal (WebCrypto): <code>{localMerkle}</code>
              </p>
            )}
            <div className="btns" style={{ marginTop: '0.75rem' }}>
              {role === 'penyidik' && (
                <Link to="/app/sandbox" className="btn sm">Lanjut ke Audit Forensik →</Link>
              )}
              <Link to="/app/uji-sidang" className="ghost sm">Lanjut ke Simulasi Sidang →</Link>
              <Link to="/app/verifikator" className="ghost sm">Verifikasi Berkas →</Link>
            </div>
          </div>

          {custodyCheck && (
            <div className={`card verify-card ${custodyCheck.valid ? 'good' : 'bad'}`} style={{ marginTop: '1rem' }}>
              <strong>Verifikasi Chain of Custody: {custodyCheck.valid ? 'UTUH' : 'TERPUTUS'}</strong>
              <p style={{ margin: '0.25rem 0 0' }}>{custodyCheck.reason}</p>
            </div>
          )}

          <h2 className="section-title">Daftar Metadata Bukti dalam Paket ({activeCase.evidence?.length || 0})</h2>
          <div className="tbl-wrap">
            <table className="tbl">
              <thead>
                <tr>
                  <th>Nama Berkas</th>
                  <th>SHA-256</th>
                  <th>Sidik Jari Kunci</th>
                  <th>Waktu Segel</th>
                </tr>
              </thead>
              <tbody>
                {(activeCase.evidence || []).map((e) => (
                  <tr key={e.id || e.sha256}>
                    <td><strong>{e.name}</strong></td>
                    <td><code>{e.sha256.slice(0, 20)}…</code></td>
                    <td><code>{e.signer_fingerprint ? `${e.signer_fingerprint.slice(0, 14)}…` : '-'}</code></td>
                    <td>{new Date(e.captured_at).toLocaleString('id-ID')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <form className="card panel-form" style={{ marginTop: '1.25rem' }} onSubmit={handleRequestExtension}>
            <h3>Permintaan Akses Lanjutan</h3>
            <p className="sub">
              Butuh perpanjangan waktu atau kuota pembukaan untuk keperluan penyidikan/pendampingan? Permintaan hanya bisa disetujui oleh korban.
            </p>
            <label className="full">
              Alasan Permintaan Akses Lanjutan
              <textarea
                rows={2}
                value={reqReason}
                onChange={(e) => setReqReason(e.target.value)}
                placeholder="Contoh: Diperlukan untuk verifikasi tambahan oleh penyidik unit siber."
                required
              />
            </label>
            <button type="submit" className="ghost">Kirim Permintaan ke Korban</button>
          </form>
        </section>
      )}
    </>
  )
}
