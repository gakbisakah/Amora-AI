import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { getActiveIncomingCase } from '../lib/cases.js'
import { runAI } from '../lib/ai.js'
import { merkleRoot } from '../lib/crypto.js'

export default function Sandbox() {
  const [incomingCase, setIncomingCase] = useState(null)
  const [r, setR] = useState(null)
  const [busy, setBusy] = useState(false)
  const [localRoot, setLocalRoot] = useState('')
  const [aiRoot, setAiRoot] = useState('')

  useEffect(() => {
    setIncomingCase(getActiveIncomingCase())
  }, [])

  const ev = incomingCase?.evidence || []

  const extractHex64 = (text) => {
    const m = String(text || '').match(/\b[0-9a-fA-F]{64}\b/)
    return m ? m[0].toLowerCase() : ''
  }

  const go = async () => {
    setBusy(true)
    const safe = ev.map((e) => ({ sha256: e.sha256, captured_at: e.captured_at, mime: e.mime }))
    const computedLocal = (await merkleRoot(safe.map((e) => e.sha256))) || ''
    setLocalRoot(computedLocal)

    const aiRes = await runAI('sandbox', { evidence: safe, localMerkle: computedLocal })
    const extractedAiRoot = (aiRes.merkle_root && /^[0-9a-fA-F]{64}$/.test(aiRes.merkle_root)
      ? aiRes.merkle_root.toLowerCase()
      : extractHex64(aiRes.output)) || ''
    setAiRoot(extractedAiRoot)
    setR(aiRes)
    setBusy(false)
  }

  const merkleMatch = Boolean(localRoot && aiRoot && localRoot.toLowerCase() === aiRoot.toLowerCase())

  return (
    <>
      <div className="page-head">
        <span className="kicker">Verifikasi Kronologi &amp; Merkle Root (Sumber: Kasus Masuk)</span>
        <h1>Audit Forensik</h1>
        <p className="sub">
          Menghitung Merkle root secara lokal (WebCrypto) dari paket kasus yang didekripsi pada menu Kasus Masuk, lalu membandingkannya dengan hasil analisis AI. Berkas asli tidak pernah dikirim.
        </p>
      </div>

      {!incomingCase ? (
        <div className="empty">
          Belum ada paket kasus aktif dari Kasus Masuk. Audit Forensik menggunakan data paket yang dikirim korban (bukan brankas akun Penyidik).{' '}
          <Link to="/app/kasus-masuk">Buka Kasus Masuk →</Link>
        </div>
      ) : (
        <>
          <div className="card panel-form">
            <div className="safe-box">
              <div>
                <span className="layer-num">Paket Kasus Aktif: {incomingCase.title}</span>
                <h3>Audit Kriptografis Kumpulan Bukti</h3>
                <p className="sub">
                  {ev.length} metadata bukti siap diaudit (hanya hash SHA-256, cap waktu, dan tipe MIME).
                </p>
              </div>
              <button type="button" className="btn lg" onClick={go} disabled={busy || !ev.length}>
                {busy ? 'Menjalankan…' : `Jalankan Audit (${ev.length} bukti)`}
              </button>
            </div>
          </div>

          {localRoot && (
            <section className="grid2" style={{ marginTop: '1rem' }}>
              <article className="card verify-card good">
                <span className="layer-num">Hasil Lokal (WebCrypto — Sumber Kebenaran)</span>
                <h3>Merkle Root Lokal</h3>
                <code className="item-hash">{localRoot}</code>
              </article>
              <article className={`card verify-card ${aiRoot ? (merkleMatch ? 'good' : 'bad') : 'neutral'}`}>
                <span className="layer-num">Perbandingan dengan Output {r?.ai_label || 'AI'}</span>
                <h3>
                  {!aiRoot
                    ? 'AI Tidak Mengembalikan Merkle Root'
                    : merkleMatch
                      ? 'COCOK dengan Hasil Lokal'
                      : 'TIDAK COCOK — Percayai Hasil Lokal!'}
                </h3>
                <code className="item-hash">{aiRoot || '-'}</code>
              </article>
            </section>
          )}

          {r && (
            <div className="term" style={{ marginTop: '1rem' }}>
              <div className="term-bar">
                <span>Audit Kronologi &amp; Merkle Root</span>
                <span className={`ai-pill ${r.ai_label === 'SIMULASI' ? 'sim' : 'ai'}`}>
                  {r.ai_label || (r.demo ? 'SIMULASI' : 'AI')}
                </span>
              </div>
              <pre><span className="dim"># kode audit</span>{'\n'}{r.code}</pre>
              <pre><span className="dim"># hasil analisis</span>{'\n'}{r.output}</pre>
            </div>
          )}
        </>
      )}
    </>
  )
}
