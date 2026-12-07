import { useState } from 'react'
import { Link } from 'react-router-dom'
import { runAI } from '../lib/ai.js'
import { searchLegalCorpus } from '../lib/legal.js'

export default function Hud() {
  const [text, setText] = useState('')
  const [r, setR] = useState(null)
  const [corpusRes, setCorpusRes] = useState(null)
  const [busy, setBusy] = useState(false)
  const [copiedIdx, setCopiedIdx] = useState(-1)

  const go = async () => {
    setBusy(true)
    setCopiedIdx(-1)
    const legal = await searchLegalCorpus(text)
    setCorpusRes(legal)
    const corpusContext = legal.found
      ? legal.matches.map((m) => `${m.law_name} ${m.article_ref}: ${m.summary || m.article_text} (${m.official_url})`).join('\n')
      : ''
    setR(await runAI('hud', { text, corpusContext, corpusMatches: legal.matches }))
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
        <p className="sub">
          Tempel pesan ancaman pelaku. Data pribadi (NIK, telepon, email) otomatis disamarkan sebelum diproses. Jangan transfer uang dan jangan menghapus percakapan asli.
        </p>
      </div>

      {r?.escalation?.active && (
        <div className="alert" role="alert">
          <h2>Jalur darurat aktif</h2>
          <p>
            {r.escalation.reason} Hubungi SAPA 129 (Telepon 129 / WA 08111-129-129) atau layanan darurat setempat.{' '}
            <Link to="/app/bantuan">Lihat Daftar Kontak Darurat →</Link>
          </p>
        </div>
      )}

      <div className="card panel-form">
        <label className="full">
          Pesan dari pelaku (PII disamarkan otomatis sebelum dikirim ke AI)
          <textarea
            rows={6}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Tempel isi pesan ancaman atau pemerasan di sini…"
          />
        </label>
        <button type="button" className="btn lg" onClick={go} disabled={busy || !text.trim()}>
          {busy ? 'Menganalisis…' : 'Analisis Pesan'}
        </button>
      </div>

      {r && (
        <div className="hud">
          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', alignItems: 'center', gridColumn: '1 / -1' }}>
            <span className={`ai-pill ${r.ai_label === 'SIMULASI' ? 'sim' : 'ai'}`}>
              {r.ai_label || (r.demo ? 'SIMULASI' : 'AI')}
            </span>
            <span className="badge">{r.latency_ms} ms · PII disamarkan</span>
          </div>

          <section className="card">
            <h3>Taktik pelaku</h3>
            {r.tactics.map((t) => (
              <div key={t.name} className="tactic-item">
                <p><b>{t.name}.</b> {t.desc}</p>
              </div>
            ))}
          </section>

          <section className="card">
            <h3>Rujukan Hukum Bersumber (Korpus Resmi)</h3>
            {corpusRes?.found ? (
              corpusRes.matches.map((m) => (
                <div key={m.id || m.article_ref} style={{ marginBottom: '0.75rem' }}>
                  <p><b>{m.law_name} — {m.article_ref}</b></p>
                  <p className="sub">{m.summary || m.article_text}</p>
                  <a href={m.official_url} target="_blank" rel="noopener noreferrer" className="td-ext-link">
                    Sumber Resmi →
                  </a>
                </div>
              ))
            ) : (
              <p className="sub">
                <b>Tidak ditemukan</b> dalam korpus hukum resmi yang dimuat.{' '}
                <Link to="/app/hukum">Periksa Asisten Hukum →</Link>
              </p>
            )}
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
