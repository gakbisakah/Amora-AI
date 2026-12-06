import { useState } from 'react'
import { runAI } from '../lib/ai.js'

export default function Hud() {
  const [text, setText] = useState('')
  const [r, setR] = useState(null)
  const [busy, setBusy] = useState(false)
  const [copiedIdx, setCopiedIdx] = useState(-1)

  const go = async () => {
    setBusy(true)
    setCopiedIdx(-1)
    setR(await runAI('hud', { text }))
    setBusy(false)
  }

  const copyScript = (s, i) => {
    navigator.clipboard.writeText(s)
    setCopiedIdx(i)
    setTimeout(() => setCopiedIdx(-1), 1800)
  }

  return (
    <>
      <div className="page-head">
        <span className="kicker">Pendampingan Situasi Krisis</span>
        <h1>Respon Darurat</h1>
        <p className="sub">Tempel pesan ancaman pelaku. Jangan transfer uang dan jangan menghapus percakapan asli.</p>
      </div>

      {r?.escalation?.active && (
        <div className="alert" role="alert">
          <h2>Jalur darurat aktif</h2>
          <p>
            {r.escalation.reason} Hubungi layanan darurat setempat, atau psikolog klinis/layanan krisis terdekat. Anda tidak harus menghadapi ini sendirian.
          </p>
        </div>
      )}

      <div className="card panel-form">
        <label className="full">
          Pesan dari pelaku
          <textarea
            rows={6}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Tempel isi pesan ancaman atau pemerasan di sini…"
          />
        </label>
        <button className="btn lg" onClick={go} disabled={busy || !text.trim()}>
          {busy ? 'Menganalisis…' : 'Analisis pesan'}
        </button>
      </div>

      {r && (
        <div className="hud">
          <span className="badge">{r.latency_ms} ms{r.demo ? ' · simulasi' : ' · analisis langsung'}</span>
          <section className="card">
            <h3>Taktik pelaku</h3>
            {r.tactics.map((t) => (
              <div key={t.name} className="tactic-item">
                <p><b>{t.name}.</b> {t.desc}</p>
              </div>
            ))}
          </section>
          <section className="card">
            <h3>Indikasi delik</h3>
            <p><b>{r.delik.pasal}</b></p>
            <p className="sub">{r.delik.ringkasan}</p>
          </section>
          <section className="card wide">
            <h3>Tiga balasan untuk mengulur waktu</h3>
            {r.scripts.map((s, i) => (
              <div key={i} className="script">
                <p>{s}</p>
                <button type="button" onClick={() => copyScript(s, i)}>
                  {copiedIdx === i ? 'Tersalin' : 'Salin'}
                </button>
              </div>
            ))}
            <small className="note" style={{ display: 'block', marginTop: '0.75rem' }}>
              Gunakan waktu yang didapat untuk merekam ID permanen pelaku dan mengamankan bukti di Brankas.
            </small>
          </section>
        </div>
      )}
    </>
  )
}
