import { useEffect, useState } from 'react'
import Dropzone from '../components/Dropzone.jsx'
import { sha256File, signEvidence, buildManifest, download, toB64 } from '../lib/crypto.js'
import { getOrCreateSigningKey, rotateSigningKey, listLocalSigningKeys } from '../lib/keystore.js'
import { addEvidence, listEvidence, patchEvidence, removeEvidence, subscribeEvidence } from '../lib/store.js'
import { buildReport } from '../lib/pdf.js'
import { stampHash, buildRfc3161Request } from '../lib/ots.js'
import { supabase } from '../lib/supabase.js'
import { useAuth } from '../lib/auth.jsx'
import { appendCustodyEvent } from '../lib/custody.js'

export default function Vault() {
  const { user, isGuest } = useAuth()
  const [items, setItems] = useState([])
  const [activeKey, setActiveKey] = useState(null)
  const [keyHistory, setKeyHistory] = useState([])
  const [busy, setBusy] = useState('')
  const [msg, setMsg] = useState('')

  const load = () => listEvidence().then(setItems)
  const loadKeys = async () => {
    const k = await getOrCreateSigningKey()
    setActiveKey(k)
    setKeyHistory(await listLocalSigningKeys())
  }

  useEffect(() => {
    load()
    loadKeys()
    return subscribeEvidence(load)
  }, [])

  const secure = async (files) => {
    for (const f of files) {
      setBusy(`Menghitung hash ${f.name}…`)
      const sha256 = await sha256File(f)
      const sig = await signEvidence(sha256, new Date().toISOString(), {
        supabaseClient: isGuest ? null : supabase,
        userId: isGuest ? null : user?.id,
      })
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
    }
    setBusy('')
    setMsg(`${files.length} berkas diamankan secara lokal. Berkas asli tidak meninggalkan perangkat ini.`)
    load()
    loadKeys()
  }

  const anchorOts = async (e) => {
    setMsg('')
    setBusy('Menyegel digest 32-byte ke OpenTimestamps…')
    try {
      const ots = await stampHash(e.sha256)
      await patchEvidence(e.id, { ots: toB64(ots) })
      download(ots, `${e.name}.ots`, 'application/octet-stream')
      await appendCustodyEvent({
        caseRef: e.id,
        action: 'OTS_ANCHORED',
        actorRole: 'korban',
        metadata: { sha256: e.sha256 },
      }).catch(() => {})
      setMsg('Segel .ots dibuat (status menunggu konfirmasi Bitcoin). Simpan berkas .ots untuk diverifikasi di Verifikator.')
    } catch (x) {
      setMsg(x.message)
    } finally {
      setBusy('')
      load()
    }
  }

  const downloadRfc3161Req = (e) => {
    const tsq = buildRfc3161Request(e.sha256)
    download(tsq, `${e.name}.tsq`, 'application/timestamp-query')
    setMsg('Permintaan RFC 3161 (.tsq) dibuat lokal (hanya digest SHA-256). Kirim ke TSA pilihan Anda lalu verifikasi .tsr di Verifikator.')
  }

  const handleRotateKey = async () => {
    setBusy('Merotasi kunci ECDSA P-256 non-extractable…')
    try {
      const fresh = await rotateSigningKey(isGuest ? null : supabase, isGuest ? null : user?.id)
      setActiveKey(fresh)
      setKeyHistory(await listLocalSigningKeys())
      setMsg(`Kunci penandatangan berhasil dirotasi. Sidik jari baru: ${fresh.fingerprint.slice(0, 16)}…`)
    } finally {
      setBusy('')
    }
  }

  return (
    <>
      <div className="page-head">
        <h1>Brankas Bukti</h1>
        <p className="sub">
          Pilih berkas dari perangkat Anda. Peramban menghitung SHA-256 dan menandatanganinya memakai kunci ECDSA P-256 non-extractable di IndexedDB tanpa unggahan.
        </p>
      </div>

      {activeKey && (
        <section className="card key-status-bar">
          <div>
            <span className="layer-num">Kunci Penandatangan Persisten (Non-Extractable IndexedDB)</span>
            <p className="sub" style={{ margin: '0.25rem 0 0' }}>
              Sidik jari aktif: <code>{activeKey.fingerprint}</code> ({keyHistory.length} versi kunci)
            </p>
          </div>
          <button type="button" className="ghost sm" onClick={handleRotateKey} disabled={Boolean(busy)}>
            Rotasi Kunci
          </button>
        </section>
      )}

      <Dropzone
        onFiles={secure}
        label="Letakkan tangkapan layar, video, atau berkas di sini"
        hint="atau klik untuk memilih dari perangkat. Tidak ada berkas yang diunggah."
      />

      {busy && <p className="note" role="status">{busy}</p>}
      {msg && <p className="ok" role="status">{msg}</p>}

      {items.length === 0 ? (
        <div className="empty">Belum ada bukti tersimpan di brankas.</div>
      ) : (
        <div className="list">
          {items.map((e) => (
            <article key={e.id} className="card item">
              <div className="item-body">
                <div className="item-head">
                  <h3>{e.name}</h3>
                  <span className={`status-pill ${e.ots ? 'good' : 'neutral'}`}>
                    {e.ots ? 'Disegel OpenTimestamps' : 'Belum disegel'}
                  </span>
                </div>
                <code className="item-hash">{e.sha256}</code>
                <small>
                  {new Date(e.captured_at).toLocaleString('id-ID')} · {(e.size / 1024).toFixed(1)} KB
                  {(e.signer_fingerprint || e.manifest?.signer?.fingerprint) && (
                    <> · Kunci: {(e.signer_fingerprint || e.manifest?.signer?.fingerprint).slice(0, 12)}…</>
                  )}
                </small>
              </div>
              <div className="btns">
                <button type="button" onClick={() => download(JSON.stringify(e.manifest, null, 2), `${e.name}.manifest.json`)}>
                  Manifes JSON
                </button>
                <button type="button" onClick={() => buildReport(e)}>Laporan PDF</button>
                <button type="button" onClick={() => anchorOts(e)}>{e.ots ? 'Segel ulang .ots' : 'Segel Bitcoin (.ots)'}</button>
                <button type="button" onClick={() => downloadRfc3161Req(e)}>RFC 3161 (.tsq)</button>
                <button type="button" className="danger" onClick={async () => { await removeEvidence(e.id); load() }}>
                  Hapus
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </>
  )
}
