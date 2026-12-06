import { useEffect, useState } from 'react'
import { listEvidence } from '../lib/store.js'
import { runAI } from '../lib/ai.js'
import { merkleRoot } from '../lib/crypto.js'

export default function Sandbox() {
  const [ev, setEv] = useState([])
  const [r, setR] = useState(null)
  const [busy, setBusy] = useState(false)
  const [local, setLocal] = useState('')

  useEffect(() => { listEvidence().then(setEv) }, [])

  const go = async () => {
    setBusy(true)
    // PII disaring: hanya hash, waktu, dan tipe berkas yang dikirim — tanpa nama berkas.
    const safe = ev.map((e) => ({ sha256: e.sha256, captured_at: e.captured_at, mime: e.mime }))
    setLocal((await merkleRoot(safe.map((e) => e.sha256))) || '')
    setR(await runAI('sandbox', { evidence: safe }))
    setBusy(false)
  }

  return (
    <>
      <div className="page-head">
        <span className="kicker">Verifikasi Kronologi &amp; Merkle Root</span>
        <h1>Audit Forensik</h1>
        <p className="sub">
          Menjalankan skrip Python untuk menghitung Merkle root, mendeteksi inkonsistensi kronologi, dan pola waktu teror. Hanya hash dan cap waktu yang diproses.
        </p>
      </div>

      <div className="card panel-form">
        <div className="safe-box">
          <div>
            <h3>Audit kriptografis kumpulan bukti</h3>
            <p className="sub">
              {ev.length > 0
                ? `${ev.length} berkas bukti siap diaudit tanpa mengirim nama atau isi berkas.`
                : 'Belum ada bukti di Brankas untuk diaudit.'}
            </p>
          </div>
          <button className="btn lg" onClick={go} disabled={busy || !ev.length}>
            {busy ? 'Menjalankan…' : `Jalankan audit (${ev.length} bukti)`}
          </button>
        </div>
      </div>

      {!ev.length && (
        <div className="empty">Amankan minimal satu berkas bukti di Brankas terlebih dahulu.</div>
      )}

      {r && (
        <div className="term">
          <div className="term-bar">
            <span>Verified Python Execution</span>
            <span>{r.demo ? 'Mode Simulasi' : 'E2B Sandbox'}</span>
          </div>
          <pre><span className="dim"># kode audit</span>{'\n'}{r.code}</pre>
          <pre><span className="dim"># hasil eksekusi</span>{'\n'}{r.output}</pre>
          {local && (
            <pre><span className="dim"># pembanding Merkle root (dihitung lokal di peramban)</span>{'\n'}{local}</pre>
          )}
        </div>
      )}
    </>
  )
}
