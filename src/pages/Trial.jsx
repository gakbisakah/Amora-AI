import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { getActiveIncomingCase } from '../lib/cases.js'
import { runAI } from '../lib/ai.js'
import { searchLegalCorpus } from '../lib/legal.js'

export default function Trial() {
  const [incomingCase, setIncomingCase] = useState(null)
  const [note, setNote] = useState('')
  const [r, setR] = useState(null)
  const [corpusRes, setCorpusRes] = useState(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    const active = getActiveIncomingCase()
    setIncomingCase(active)
    if (active?.summary) setNote(active.summary)
  }, [])

  const ev = incomingCase?.evidence || []

  const go = async () => {
    setBusy(true)
    const legal = await searchLegalCorpus(note)
    setCorpusRes(legal)
    const corpusContext = legal.found
      ? legal.matches.map((m) => `${m.law_name} ${m.article_ref}: ${m.summary || m.article_text}`).join('\n')
      : ''

    setR(
      await runAI('trial', {
        note,
        corpusContext,
        evidence: ev.map((e) => ({ sha256: e.sha256, captured_at: e.captured_at, mime: e.mime })),
      })
    )
    setBusy(false)
  }

  const tone = r ? (r.score >= 75 ? 'good' : r.score >= 50 ? 'mid' : 'bad') : ''

  return (
    <>
      <div className="page-head">
        <span className="kicker">Evaluasi Kelengkapan Pembuktian (Sumber: Kasus Masuk)</span>
        <h1>Simulasi Sidang</h1>
        <p className="sub">
          Penguji skeptis memetakan potensi keberatan terhadap paket bukti dari Kasus Masuk, lalu menyusun skor kesiapan, rujukan korpus hukum resmi, dan langkah tambalan paling mendesak.
        </p>
      </div>

      {!incomingCase ? (
        <div className="empty">
          Belum ada paket kasus aktif dari Kasus Masuk. Buka paket yang dikirim korban terlebih dahulu agar Simulasi Sidang mengevaluasi bukti kasus yang benar.{' '}
          <Link to="/app/kasus-masuk">Buka Kasus Masuk →</Link>
        </div>
      ) : (
        <>
          <div className="card panel-form">
            <span className="layer-num">Paket Kasus Aktif: {incomingCase.title} ({ev.length} bukti)</span>
            <label className="full">
              Ringkasan kejadian (tanpa nama lengkap atau data pribadi; PII disamarkan otomatis)
              <textarea
                rows={5}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Contoh: pelaku mengancam menyebarkan video lewat DM sejak 3 hari lalu…"
              />
            </label>
            <button type="button" className="btn lg" onClick={go} disabled={busy}>
              {busy ? 'Menguji bukti…' : 'Mulai Simulasi'}
            </button>
          </div>

          {r && (
            <div className="trial">
              <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', marginBottom: '0.75rem' }}>
                <span className={`ai-pill ${r.ai_label === 'SIMULASI' ? 'sim' : 'ai'}`}>
                  {r.ai_label || (r.demo ? 'SIMULASI' : 'AI')}
                </span>
                <span className="badge">Sumber: Paket Kasus Masuk ({ev.length} bukti)</span>
              </div>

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
                <h3>Rujukan Hukum Bersumber (Korpus Resmi)</h3>
                {corpusRes?.found ? (
                  corpusRes.matches.map((m) => (
                    <div key={m.id || m.article_ref} style={{ marginBottom: '0.75rem' }}>
                      <strong>{m.law_name} — {m.article_ref}</strong>
                      <p className="sub">{m.summary || m.article_text}</p>
                      <a href={m.official_url} target="_blank" rel="noopener noreferrer" className="td-ext-link">
                        Buka Sumber Resmi →
                      </a>
                    </div>
                  ))
                ) : (
                  <p className="sub">Tidak ditemukan pasal cocok pada korpus hukum resmi yang dimuat.</p>
                )}
              </section>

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
            </div>
          )}
        </>
      )}
    </>
  )
}
