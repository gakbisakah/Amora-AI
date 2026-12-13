import { useEffect, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { CheckCircle2, XCircle, Clock, HelpCircle, ShieldAlert } from 'lucide-react'
import Dropzone from '../components/Dropzone.jsx'
import PublicLayout from '../components/PublicLayout.jsx'
import { sha256File, verifySignature, verifyManifestSignerFingerprint, fromB64 } from '../lib/crypto.js'
import { lookupRegisteredKey } from '../lib/keystore.js'
import { verifyOtsProof } from '../lib/ots.js'
import { supabase } from '../lib/supabase.js'

function StatusBadge({ status }) {
  if (status === 'PASS') {
    return (
      <span className="status-pill good">
        <CheckCircle2 size={14} aria-hidden="true" /> PASS
      </span>
    )
  }
  if (status === 'FAIL') {
    return (
      <span className="status-pill bad">
        <XCircle size={14} aria-hidden="true" /> FAIL
      </span>
    )
  }
  if (status === 'PENDING') {
    return (
      <span className="status-pill warn">
        <Clock size={14} aria-hidden="true" /> PENDING
      </span>
    )
  }
  return (
    <span className="status-pill neutral">
      <HelpCircle size={14} aria-hidden="true" /> UNAVAILABLE
    </span>
  )
}

export default function Verifier({ isPublic = false }) {
  const location = useLocation()
  const [file, setFile] = useState(null)
  const [manifest, setManifest] = useState(() => location.state?.preloadedManifest || null)
  const [proofFile, setProofFile] = useState(() =>
    location.state?.preloadedOtsB64 ? { name: `${location.state?.preloadedFileName || 'bukti'}.ots` } : null
  )
  const [proofBytes, setProofBytes] = useState(() => {
    if (!location.state?.preloadedOtsB64) return null
    try {
      return fromB64(location.state.preloadedOtsB64)
    } catch {
      return null
    }
  })
  const [preloadNotice, setPreloadNotice] = useState(() =>
    location.state?.preloadedManifest
      ? `Manifes JSON untuk "${location.state?.preloadedFileName || 'bukti'}" sudah dimuat otomatis dari Kasus Masuk. Tinggal masukkan Berkas Bukti Asli pada Input 01.`
      : ''
  )
  const [err, setErr] = useState('')
  const [res, setRes] = useState(null)

  useEffect(() => {
    if (location.state?.preloadedManifest) {
      setManifest(location.state.preloadedManifest)
      setPreloadNotice(
        `Manifes JSON untuk "${location.state?.preloadedFileName || 'bukti'}" sudah dimuat otomatis dari Kasus Masuk. Tinggal masukkan Berkas Bukti Asli pada Input 01.`
      )
      if (location.state?.preloadedOtsB64) {
        try {
          setProofFile({ name: `${location.state?.preloadedFileName || 'bukti'}.ots` })
          setProofBytes(fromB64(location.state.preloadedOtsB64))
        } catch {}
      }
    }
  }, [location.state])

  const run = async (f, m, pFile, pBytes) => {
    if (!f || !m) return
    setErr('')
    try {
      const hash = await sha256File(f)
      const expected = m.assertions?.find(
        (a) => a.label === 'amora_ai.hash' || a.label === 'amora.hash' || a.label === 'saksiaman.hash'
      )?.data?.value

      // Lapisan 1: SHA-256
      const intact = Boolean(expected && hash === expected)
      const layer1Status = intact ? 'PASS' : 'FAIL'

      // Lapisan 2: ECDSA P-256 Signature & Payload Binding & Fingerprint
      const sigOk = m.signature ? await verifySignature(m.signature) : false
      const payloadParts = String(m.signature?.payload || '').split('|')
      const bound = Boolean(expected && payloadParts[1] === expected)
      const ts = payloadParts[2] || m.assertions?.find((a) => a.label === 'amora_ai.timestamp')?.data?.iso8601 || ''
      const fpCheck = await verifyManifestSignerFingerprint(m)
      const sigValid = Boolean(sigOk && bound && fpCheck.ok)
      const layer2Status = sigValid ? 'PASS' : 'FAIL'

      // Lapisan 3: Public Key Registry (user_keys)
      const keyLookup = await lookupRegisteredKey(supabase, fpCheck.computed)
      const layer3Status = keyLookup.found
        ? keyLookup.status === 'active'
          ? 'PASS'
          : 'PENDING'
        : 'UNAVAILABLE'

      // Lapisan 4: OpenTimestamps (.ots) — Opsional
      let layer4 = {
        status: 'UNAVAILABLE',
        title: 'Bukti Waktu Tidak Disertakan',
        detail: 'Berkas .ots bersifat opsional dan belum diunggah. Unggah berkas .ots dari Brankas Bukti untuk memeriksa atestasi OpenTimestamps.',
        blockHeight: null,
      }

      if (pBytes && pFile) {
        const ots = verifyOtsProof(pBytes, hash)
        if (ots.status === 'confirmed') {
          layer4 = {
            status: 'PASS',
            blockHeight: ots.blockHeight,
            title: `Terkonfirmasi pada Blok Bitcoin #${ots.blockHeight}`,
            detail: `${ots.summary}. Cap waktu membuktikan berkas telah ada sebelum blok tersebut dikonfirmasi, bukan tanggal kejadian asli.`,
          }
        } else if (ots.status === 'pending') {
          layer4 = {
            status: 'PENDING',
            blockHeight: null,
            title: 'Menunggu Konfirmasi Blok Bitcoin',
            detail: `${ots.summary}. Status masih PENDING dan belum dapat dinyatakan terkonfirmasi.`,
          }
        } else {
          layer4 = {
            status: 'FAIL',
            blockHeight: null,
            title: 'Bukti OpenTimestamps Tidak Valid / Tidak Cocok',
            detail: ots.reason || 'Berkas .ots rusak atau digest SHA-256 tidak cocok dengan berkas bukti.',
          }
        }
      }

      // Ringkasan keseluruhan: DILARANG menampilkan VALID jika lapisan wajib (1 atau 2) atau OTS (jika diunggah) FAIL.
      const requiredPassed = layer1Status === 'PASS' && layer2Status === 'PASS'
      const anyFailed = layer1Status === 'FAIL' || layer2Status === 'FAIL' || layer4.status === 'FAIL'
      const overallStatus = anyFailed ? 'FAIL' : requiredPassed ? 'PASS' : 'FAIL'

      setRes({
        hash,
        expected,
        ts,
        fingerprint: fpCheck.computed,
        claimedFingerprint: fpCheck.claimed,
        fpMatched: fpCheck.ok,
        keyLookup,
        layer1Status,
        layer2Status,
        layer3Status,
        layer4,
        overallStatus,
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
        <div>
          <span className="kicker">Verifikasi Integritas 4 Lapisan · 100% Lokal</span>
          <h1>Verifikator Bukti Digital</h1>
          <p className="sub">
            Periksa keutuhan berkas asli terhadap Manifes JSON dan berkas OpenTimestamps (.ots) langsung di peramban tanpa perlu login dan tanpa mengunggah berkas asli.
          </p>
        </div>
      </div>

      {err && <p className="err" role="alert">{err}</p>}
      {preloadNotice && <p className="ok" role="status">{preloadNotice}</p>}

      <div className="grid3">
        <div className="card step-card">
          <span className="layer-num">Input 01 · Wajib</span>
          <h3>Berkas Bukti Asli</h3>
          <Dropzone
            multiple={false}
            onFiles={onFile}
            label={file ? file.name : 'Pilih atau letakkan berkas bukti'}
            hint="Gambar, video, audio, atau dokumen asli"
          />
        </div>
        <div className="card step-card">
          <span className="layer-num">Input 02 · Wajib</span>
          <h3>Manifes JSON (.manifest.json)</h3>
          <Dropzone
            multiple={false}
            onFiles={onManifest}
            label={manifest ? manifest.title || 'Manifes dimuat' : 'Pilih atau letakkan manifes JSON'}
            hint="Berkas manifes hasil penyegelan Brankas Bukti"
          />
        </div>
        <div className="card step-card">
          <span className="layer-num">Input 03 · Opsional</span>
          <h3>Bukti Waktu OpenTimestamps (.ots)</h3>
          <Dropzone
            multiple={false}
            onFiles={onProof}
            label={proofFile ? proofFile.name : 'Pilih atau letakkan berkas .ots'}
            hint="Opsional — atestasi waktu OpenTimestamps"
          />
        </div>
      </div>

      {res && (
        <section className="verify-cards-wrap" aria-live="polite">
          {/* Ringkasan Keseluruhan */}
          <div className={`verdict-banner ${res.overallStatus === 'PASS' ? 'good' : 'bad'}`}>
            <div>
              <span className="layer-num">Kesimpulan Verifikasi Kriptografis</span>
              <h2>
                {res.overallStatus === 'PASS'
                  ? 'INTEGRITAS WAJIB TERVERIFIKASI (SHA-256 & ECDSA PASS)'
                  : 'VERIFIKASI GAGAL — TERDAPAT LAPISAN YANG TIDAK VALID'}
              </h2>
              <p>
                {res.overallStatus === 'PASS'
                  ? 'Berkas asli cocok dengan digest SHA-256 pada manifes dan tanda tangan ECDSA P-256 sah.'
                  : 'Satu atau lebih pemeriksaan kriptografis gagal. Jangan menganggap berkas ini utuh tanpa pemeriksaan lanjutan.'}
              </p>
            </div>
            <StatusBadge status={res.overallStatus} />
          </div>

          <div className="grid2">
            {/* Lapisan 1: SHA-256 */}
            <article className={`card verify-card ${res.layer1Status === 'PASS' ? 'good' : 'bad'}`}>
              <div className="verify-card-top">
                <span className="layer-num">Lapisan 01 · Integritas Berkas (SHA-256)</span>
                <StatusBadge status={res.layer1Status} />
              </div>
              <h3>{res.layer1Status === 'PASS' ? 'Hash Berkas Cocok' : 'Hash Berkas Tidak Cocok'}</h3>
              <p>
                {res.layer1Status === 'PASS'
                  ? 'Digest SHA-256 yang dihitung ulang dari berkas asli identik dengan nilai hash di dalam manifes.'
                  : 'Digest SHA-256 berkas berbeda dari manifes. Berkas telah dimodifikasi atau bukan berkas yang sama.'}
              </p>
              <div className="verdict-meta">
                <code>Dihitung: {res.hash}</code>
                <code>Manifes : {res.expected || '-'}</code>
              </div>
            </article>

            {/* Lapisan 2: ECDSA P-256 */}
            <article className={`card verify-card ${res.layer2Status === 'PASS' ? 'good' : 'bad'}`}>
              <div className="verify-card-top">
                <span className="layer-num">Lapisan 02 · Tanda Tangan (ECDSA P-256)</span>
                <StatusBadge status={res.layer2Status} />
              </div>
              <h3>{res.layer2Status === 'PASS' ? 'Tanda Tangan Sah' : 'Tanda Tangan Tidak Valid'}</h3>
              <p>
                {res.layer2Status === 'PASS'
                  ? 'Tanda tangan ECDSA P-256 terverifikasi valid dan terikat pada digest SHA-256 serta sidik jari kunci.'
                  : 'Tanda tangan gagal diverifikasi, payload telah diubah, atau sidik jari kunci tidak cocok.'}
              </p>
              <div className="verdict-meta">
                <small>Waktu penyegelan lokal: {res.ts ? new Date(res.ts).toLocaleString('id-ID') : '-'}</small>
                <code>Sidik jari kunci: {res.fingerprint || '-'}</code>
              </div>
            </article>

            {/* Lapisan 3: Registri Kunci Publik */}
            <article
              className={`card verify-card ${
                res.layer3Status === 'PASS' ? 'good' : res.layer3Status === 'PENDING' ? 'warn' : 'neutral'
              }`}
            >
              <div className="verify-card-top">
                <span className="layer-num">Lapisan 03 · Status Registri Kunci Publik</span>
                <StatusBadge status={res.layer3Status} />
              </div>
              <h3>
                {res.keyLookup.found
                  ? res.keyLookup.status === 'active'
                    ? 'Kunci Terdaftar & Aktif'
                    : 'Kunci Terdaftar (Sudah Dirotasi)'
                  : 'Status Registri Tidak Tersedia'}
              </h3>
              <p>
                {res.keyLookup.found
                  ? `Kunci publik ditemukan di registri ${res.keyLookup.source === 'supabase' ? 'server (user_keys)' : 'lokal perangkat'} dengan status "${res.keyLookup.status}".`
                  : 'Kunci publik tidak ditemukan pada registri server (mis. dibuat saat Mode Tamu / offline).'}
              </p>
              <div className="verdict-meta">
                <code>Fingerprint: {res.fingerprint || '-'}</code>
              </div>
            </article>

            {/* Lapisan 4: OpenTimestamps */}
            <article
              className={`card verify-card ${
                res.layer4.status === 'PASS'
                  ? 'good'
                  : res.layer4.status === 'PENDING'
                    ? 'warn'
                    : res.layer4.status === 'FAIL'
                      ? 'bad'
                      : 'neutral'
              }`}
            >
              <div className="verify-card-top">
                <span className="layer-num">Lapisan 04 · OpenTimestamps (.ots)</span>
                <StatusBadge status={res.layer4.status} />
              </div>
              <h3>{res.layer4.title}</h3>
              <p>{res.layer4.detail}</p>
            </article>
          </div>

          {/* Penjelasan Batasan Hukum & Keaslian */}
          <div className="notice-warn" role="note" style={{ marginTop: '1rem' }}>
            <ShieldAlert size={18} aria-hidden="true" className="notice-icon" />
            <div>
              <strong>Batasan Verifikasi Integritas</strong>
              <p>
                Keberhasilan verifikasi integritas membuktikan bahwa berkas tidak mengalami perubahan sejak saat disegel, namun{' '}
                <strong>tidak secara otomatis</strong> membuktikan keaslian peristiwa asal maupun menjamin kelayakan pembuktian di pengadilan tanpa pemeriksaan resmi aparat penegak hukum.
              </p>
            </div>
          </div>
        </section>
      )}
    </>
  )

  if (!isPublic) return content
  return <PublicLayout>{content}</PublicLayout>
}
