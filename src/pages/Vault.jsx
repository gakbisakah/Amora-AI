import { useEffect, useState } from 'react'
import Dropzone from '../components/Dropzone.jsx'
import { sha256File, signEvidence, buildManifest, download, toB64 } from '../lib/crypto.js'
import { addEvidence, listEvidence, patchEvidence, removeEvidence, subscribeEvidence } from '../lib/store.js'
import { buildReport } from '../lib/pdf.js'
import { stampHash } from '../lib/ots.js'

export default function Vault() {
  const [items, setItems] = useState([])
  const [busy, setBusy] = useState('')
  const [msg, setMsg] = useState('')

  const load = () => listEvidence().then(setItems)
  useEffect(() => {
    load()
    return subscribeEvidence(load)
  }, [])

  const secure = async (files) => {
    for (const f of files) {
      setBusy(`Menghitung hash ${f.name}…`)
      const sha256 = await sha256File(f)
      const sig = await signEvidence(sha256)
      const manifest = buildManifest({ name: f.name, mime: f.type, size: f.size, sha256, sig })
      await addEvidence({ name: f.name, size: f.size, mime: f.type, sha256, captured_at: sig.ts, signature: sig.signature, manifest })
    }
    setBusy('')
    setMsg(`${files.length} berkas diamankan. Berkas asli tidak meninggalkan perangkat ini.`)
    load()
  }

  const anchor = async (e) => {
    setMsg('')
    setBusy('Menyegel hash ke OpenTimestamps…')
    try {
      const ots = await stampHash(e.sha256)
      await patchEvidence(e.id, { ots: toB64(ots) })
      download(ots, `${e.name}.ots`, 'application/octet-stream')
      setMsg('Segel dibuat (status pending). Simpan berkas .ots; konfirmasi Bitcoin biasanya membutuhkan beberapa jam.')
    } catch (x) {
      setMsg(x.message)
    } finally {
      setBusy('')
      load()
    }
  }

  return (
    <>
      <div className="page-head">
        <h1>Brankas bukti</h1>
        <p className="sub">Pilih berkas dari perangkat Anda. Peramban menghitung SHA-256 dan menandatanganinya secara lokal tanpa unggahan.</p>
      </div>

      <Dropzone
        onFiles={secure}
        label="Letakkan tangkapan layar, video, atau berkas di sini"
        hint="atau klik untuk memilih dari perangkat. Tidak ada berkas yang diunggah."
      />

      {busy && <p className="note">{busy}</p>}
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
                </small>
              </div>
              <div className="btns">
                <button onClick={() => download(JSON.stringify(e.manifest, null, 2), `${e.name}.manifest.json`)}>
                  Manifes JSON
                </button>
                <button onClick={() => buildReport(e)}>Laporan PDF</button>
                <button onClick={() => anchor(e)}>{e.ots ? 'Segel ulang' : 'Segel ke Bitcoin'}</button>
                <button className="danger" onClick={async () => { await removeEvidence(e.id); load() }}>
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
