import { useEffect, useState } from 'react'
import { listEvidence } from '../lib/store.js'
import { runAI } from '../lib/ai.js'

export default function Trial() {
  const [ev, setEv] = useState([])
  const [note, setNote] = useState('')
  const [r, setR] = useState(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => { listEvidence().then(setEv) }, [])

  const go = async () => {
    setBusy(true)
    setR(await runAI('trial', {
      note,
      evidence: ev.map((e) => ({ sha256: e.sha256, captured_at: e.captured_at, mime: e.mime })),
    }))
    setBusy(false)
  }

  const tone = r ? (r.score >= 75 ? 'good' : r.score >= 50 ? 'mid' : 'bad') : ''

  return (
    <>
      <div className="page-head">
        <span className="kicker">Evaluasi Kelengkapan Pembuktian</span>
        <h1>Simulasi Sidang</h1>
        <p className="sub">
          Penguji skeptis memetakan potensi keberatan terhadap bukti Anda, lalu menyusun skor kesiapan dan langkah tambalan paling mendesak.
        </p>
      </div>

      <div className="card panel-form">
        <label className="full">
          Ringkasan kejadian (tanpa nama lengkap atau data pribadi)
          <textarea
            rows={5}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Contoh: pelaku mengancam menyebarkan video lewat DM Instagram sejak 3 hari lalu…"
          />
        </label>
        <button className="btn lg" onClick={go} disabled={busy}>
          {busy ? 'Menguji bukti…' : 'Mulai simulasi'}
        </button>
      </div>

      {r && (
        <div className="trial">
          <div className={`score ${tone}`}>
            <div className="score-main">
              <b>{r.score}%</b>
              <span>Kesiapan pembuktian</span>
            </div>
            <div className="score-bar" aria-hidden="true">
              <div className="score-fill" style={{ width: `${Math.min(100, Math.max(0, r.score))}%` }} />
            </div>
          </div>

          <section className="card">
            <h3>Celah yang ditemukan penguji</h3>
            <div className="finding-list">
              {r.objections.map((o, i) => (
                <div key={i} className="finding-row">
                  <span className={`tag ${o.severity}`}>{o.severity}</span>
                  <span>{o.issue}</span>
                </div>
              ))}
            </div>
          </section>

          <section className="card">
            <h3>Tambalan paling mendesak</h3>
            <div className="finding-list">
              {r.patches.map((p, i) => (
                <div key={i} className="finding-row">
                  <span className="tag">{p.urgency}</span>
                  <span>{p.action}</span>
                </div>
              ))}
            </div>
          </section>

          {r.demo && (
            <p className="note">Hasil simulasi lokal. Aktifkan layanan analisis server untuk evaluasi penuh.</p>
          )}
        </div>
      )}
    </>
  )
}
