import { useState } from 'react'
import Dropzone from '../components/Dropzone.jsx'
import { sha256File, verifySignature } from '../lib/crypto.js'

export default function Verifier() {
  const [file, setFile] = useState(null)
  const [manifest, setManifest] = useState(null)
  const [res, setRes] = useState(null)

  const run = async (f, m) => {
    if (!f || !m) return
    const hash = await sha256File(f)
    const expected = m.assertions.find((a) => a.label === 'amora_ai.hash' || a.label === 'amora.hash' || a.label === 'saksiaman.hash')?.data.value
    const sigOk = await verifySignature(m.signature)
    const bound = m.signature.payload.split('|')[1] === expected
    setRes({ hash, expected, intact: hash === expected, valid: sigOk && bound, ts: m.signature.payload.split('|')[2] })
  }

  const onFile = async ([f]) => { setFile(f); run(f, manifest) }
  const onManifest = async ([f]) => { const m = JSON.parse(await f.text()); setManifest(m); run(file, m) }

  return (
    <>
      <div className="page-head">
        <h1>Verifikator integritas</h1>
        <p className="sub">Seret berkas bukti dan manifesnya untuk memeriksa keutuhan secara lokal. Tidak ada data yang diunggah.</p>
      </div>

      <div className="grid2">
        <div className="card step-card">
          <span className="layer-num">Langkah 01</span>
          <h3>Berkas bukti</h3>
          <Dropzone
            multiple={false}
            onFiles={onFile}
            label={file ? file.name : 'Letakkan berkas bukti'}
            hint="gambar, video, atau dokumen asli"
          />
        </div>
        <div className="card step-card">
          <span className="layer-num">Langkah 02</span>
          <h3>Manifes (.json)</h3>
          <Dropzone
            multiple={false}
            onFiles={onManifest}
            label={manifest ? manifest.title : 'Letakkan manifes JSON'}
            hint="unduhan dari Brankas bukti"
          />
        </div>
      </div>

      {res && (
        <div className={`verdict ${res.intact && res.valid ? 'good' : 'bad'}`} role="status">
          <h2>{res.intact && res.valid ? 'Utuh & terverifikasi' : 'Terdeteksi dimodifikasi'}</h2>
          <p>
            {res.intact
              ? 'Hash berkas sama persis dengan hash saat pertama kali diamankan.'
              : 'Hash berkas berbeda dari hash saat diamankan.'}{' '}
            {res.valid
              ? 'Tanda tangan ECDSA valid.'
              : 'Tanda tangan tidak valid atau tidak cocok dengan hash.'}
          </p>
          <div className="verdict-meta">
            <small>Waktu tercatat: {new Date(res.ts).toLocaleString('id-ID')}</small>
            <code>Dihitung: {res.hash}</code>
            <code>Tercatat: {res.expected}</code>
          </div>
        </div>
      )}
    </>
  )
}
