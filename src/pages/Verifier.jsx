import { useState } from 'react'
import { Link } from 'react-router-dom'
import Dropzone from '../components/Dropzone.jsx'
import Logo from '../components/Logo.jsx'
import { sha256File, verifySignature, verifyManifestSignerFingerprint } from '../lib/crypto.js'
import { lookupRegisteredKey } from '../lib/keystore.js'
import { verifyOtsProof, verifyRfc3161Token } from '../lib/ots.js'
import { supabase } from '../lib/supabase.js'

export default function Verifier({ isPublic = false }) {
  const [file, setFile] = useState(null)
  const [manifest, setManifest] = useState(null)
  const [proofFile, setProofFile] = useState(null)
  const [proofBytes, setProofBytes] = useState(null)
  const [err, setErr] = useState('')
  const [res, setRes] = useState(null)

  const run = async (f, m, pFile, pBytes) => {
    if (!f || !m) return
    setErr('')
    try {
      const hash = await sha256File(f)
      const expected = m.assertions?.find(
        (a) => a.label === 'amora_ai.hash' || a.label === 'amora.hash' || a.label === 'saksiaman.hash'
      )?.data?.value

      const intact = Boolean(expected && hash === expected)
      const sigOk = m.signature ? await verifySignature(m.signature) : false
      const payloadParts = String(m.signature?.payload || '').split('|')
      const bound = payloadParts[1] === expected
      const ts = payloadParts[2] || m.assertions?.find((a) => a.label === 'amora_ai.timestamp')?.data?.iso8601 || ''

      // 3. Cek kecocokan fingerprint & status pendaftaran kunci di user_keys
      const fpCheck = await verifyManifestSignerFingerprint(m)
      const keyLookup = await lookupRegisteredKey(supabase, fpCheck.computed)

      // 4. Cek bukti waktu (.ots atau RFC 3161 .tsr)
      let timeProof = {
        status: 'none',
        valid: false,
        title: 'Belum Ada Bukti Waktu',
        detail: 'Unggah berkas .ots (OpenTimestamps) atau .tsr (RFC 3161) untuk memverifikasi waktu keberadaan berkas.',
      }

      if (pBytes && pFile) {
        const lowerName = pFile.name.toLowerCase()
        if (lowerName.endsWith('.tsr') || lowerName.endsWith('.tst')) {
          const rfc = verifyRfc3161Token(pBytes, hash)
          timeProof = {
            status: rfc.valid ? 'confirmed' : 'invalid',
            valid: rfc.valid,
            title: rfc.valid ? 'RFC 3161 Terverifikasi' : 'Token RFC 3161 Tidak Valid',
            detail: rfc.summary || rfc.reason,
          }
        } else {
          const ots = verifyOtsProof(pBytes, hash)
          if (ots.status === 'confirmed') {
            timeProof = {
              status: 'confirmed',
              valid: true,
              blockHeight: ots.blockHeight,
              title: `Terkonfirmasi Blok Bitcoin #${ots.blockHeight}`,
              detail: ots.summary,
            }
          } else if (ots.status === 'pending') {
            timeProof = {
              status: 'pending',
              valid: true,
              title: 'Menunggu Konfirmasi Blok Bitcoin',
              detail: ots.summary,
            }
          } else {
            timeProof = {
              status: 'invalid',
              valid: false,
              title: 'Bukti .ots Tidak Cocok / Rusak',
              detail: ots.reason,
            }
          }
        }
      }

      setRes({
        hash,
        expected,
        ts,
        intact,
        sigValid: sigOk && bound && fpCheck.ok,
        fingerprint: fpCheck.computed,
        claimedFingerprint: fpCheck.claimed,
        fpMatched: fpCheck.ok,
        keyLookup,
        timeProof,
      })
    } catch (e) {
      setErr(e.message || 'Gagal memverifikasi berkas.')
    }
  }

  const onFile = async ([f]) => {
    setFile(f)
    await run(f, manifest, proofFile, proofBytes)
  }

  const onManifest = async ([f]) => {
    try {
      const m = JSON.parse(await f.text())
      setManifest(m)
      await run(file, m, proofFile, proofBytes)
    } catch {
      setErr('Berkas manifes bukan JSON yang valid.')
    }
  }

  const onProof = async ([f]) => {
    const bytes = new Uint8Array(await f.arrayBuffer())
    setProofFile(f)
    setProofBytes(bytes)
    await run(file, manifest, f, bytes)
  }

  const content = (
    <>
      <div className="page-head">
        <span className="kicker">Verifikasi Independen 100% Lokal</span>
        <h1>Verifikator Integritas Bukti</h1>
        <p className="sub">
          Cocokkan berkas bukti asli, Manifes JSON, dan bukti waktu (.ots / RFC 3161 .tsr) langsung di peramban. Berkas asli tidak pernah diunggah ke server.
        </p>
      </div>

      {err && <p className="err" role="alert">{err}</p>}

      <div className="grid3">
        <div className="card step-card">
          <span className="layer-num">Langkah 01 · Wajib</span>
          <h3>Berkas Bukti Asli</h3>
          <Dropzone
            multiple={false}
            onFiles={onFile}
            label={file ? file.name : 'Letakkan berkas bukti'}
            hint="gambar, video, audio, atau dokumen asli"
          />
        </div>
        <div className="card step-card">
          <span className="layer-num">Langkah 02 · Wajib</span>
          <h3>Manifes (.manifest.json)</h3>
          <Dropzone
            multiple={false}
            onFiles={onManifest}
            label={manifest ? manifest.title || 'Manifes dimuat' : 'Letakkan manifes JSON'}
            hint="berkas manifes dari Brankas Bukti"
          />
        </div>
        <div className="card step-card">
          <span className="layer-num">Langkah 03 · Opsional</span>
          <h3>Bukti Waktu (.ots / .tsr)</h3>
          <Dropzone
            multiple={false}
            onFiles={onProof}
            label={proofFile ? proofFile.name : 'Letakkan .ots atau .tsr'}
            hint="OpenTimestamps (.ots) atau RFC 3161 (.tsr)"
          />
        </div>
      </div>

      {res && (
        <section className="verify-cards-wrap" aria-live="polite">
          <h2 className="section-title">Hasil Verifikasi 4 Lapisan</h2>
          <div className="grid2">
            {/* Kartu 1: Keutuhan Berkas */}
            <article className={`card verify-card ${res.intact ? 'good' : 'bad'}`}>
              <span className="layer-num">01 · Keutuhan Berkas (SHA-256)</span>
              <h3>{res.intact ? 'Utuh & Tidak Berubah' : 'Terdeteksi Dimodifikasi'}</h3>
              <p>
                {res.intact
                  ? 'Hash SHA-256 berkas asli cocok persis dengan hash pada manifes.'
                  : 'Hash SHA-256 berkas berbeda dari yang tercatat. Berkas kemungkinan telah diubah atau bukan berkas aslinya.'}
              </p>
              <div className="verdict-meta">
                <code>Dihitung: {res.hash}</code>
                <code>Manifes : {res.expected || '-'}</code>
              </div>
            </article>

            {/* Kartu 2: Tanda Tangan Digital */}
            <article className={`card verify-card ${res.sigValid ? 'good' : 'bad'}`}>
              <span className="layer-num">02 · Tanda Tangan (ECDSA P-256)</span>
              <h3>{res.sigValid ? 'Tanda Tangan Valid' : 'Tanda Tangan Tidak Valid'}</h3>
              <p>
                {res.sigValid
                  ? 'Tanda tangan kriptografis ES256 sah dan terikat langsung pada digest SHA-256 serta sidik jari penanda tangan.'
                  : 'Tanda tangan ECDSA gagal diverifikasi atau payload tidak terikat pada hash berkas.'}
              </p>
              <div className="verdict-meta">
                <small>Waktu tercatat: {res.ts ? new Date(res.ts).toLocaleString('id-ID') : '-'}</small>
                <code>Sidik jari kunci: {res.fingerprint || '-'}</code>
              </div>
            </article>

            {/* Kartu 3: Kunci Terdaftar */}
            <article
              className={`card verify-card ${
                res.keyLookup.found ? (res.keyLookup.status === 'active' ? 'good' : 'mid') : 'neutral'
              }`}
            >
              <span className="layer-num">03 · Kunci Terdaftar (user_keys)</span>
              <h3>
                {res.keyLookup.found
                  ? res.keyLookup.status === 'active'
                    ? 'Kunci Terdaftar & Aktif'
                    : 'Kunci Terdaftar (Telah Dirotasi)'
                  : 'Kunci Tidak Terdaftar di Server'}
              </h3>
              <p>
                {res.keyLookup.found
                  ? `Kunci publik ditemukan pada registri ${res.keyLookup.source === 'supabase' ? 'server Supabase (user_keys)' : 'lokal perangkat'}.`
                  : 'Kunci tidak ditemukan di tabel user_keys (mungkin dibuat saat Mode Tamu / offline).'}
              </p>
              <div className="verdict-meta">
                <code>Fingerprint: {res.fingerprint || '-'}</code>
              </div>
            </article>

            {/* Kartu 4: Bukti Waktu (.ots / RFC 3161) */}
            <article
              className={`card verify-card ${
                res.timeProof.status === 'confirmed'
                  ? 'good'
                  : res.timeProof.status === 'pending'
                    ? 'mid'
                    : res.timeProof.status === 'invalid'
                      ? 'bad'
                      : 'neutral'
              }`}
            >
              <span className="layer-num">04 · Bukti Waktu (OpenTimestamps / RFC 3161)</span>
              <h3>{res.timeProof.title}</h3>
              <p>{res.timeProof.detail}</p>
            </article>
          </div>
        </section>
      )}
    </>
  )

  if (!isPublic) return content

  return (
    <div className="public-shell">
      <header className="public-header">
        <Link to="/" className="public-brand">
          <Logo />
        </Link>
        <nav className="public-nav" aria-label="Navigasi publik">
          <Link to="/verifikasi" className="navlink active">Verifikasi</Link>
          <Link to="/transparansi" className="navlink">Transparansi</Link>
          <Link to="/bantuan" className="navlink">Bantuan</Link>
          <Link to="/masuk" className="btn sm">Masuk</Link>
        </nav>
      </header>
      <main className="public-main">{content}</main>
    </div>
  )
}
