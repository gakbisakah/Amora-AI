import { useState } from 'react'
import { searchLegalCorpus } from '../lib/legal.js'

export default function LegalAssistant() {
  const [query, setQuery] = useState('')
  const [result, setResult] = useState(null)
  const [busy, setBusy] = useState(false)

  const handleSearch = async (e) => {
    e.preventDefault()
    setBusy(true)
    try {
      const res = await searchLegalCorpus(query)
      setResult(res)
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <div className="page-head">
        <span className="kicker">SDG 16 · Akses Keadilan Bersumber Resmi</span>
        <h1>Asisten Hukum Bersumber</h1>
        <p className="sub">
          Mencari rujukan pasal HANYA dari tabel <code>legal_corpus</code> yang telah diisi dari sumber resmi pemerintah (JDIH/Lembaran Negara RI). Jika korpus kosong atau tidak ada pasal yang cocok, sistem wajib menjawab &ldquo;tidak ditemukan&rdquo;.
        </p>
      </div>

      <form className="card panel-form" onSubmit={handleSearch}>
        <label className="full">
          Kata kunci kejadian atau topik hukum (tanpa data pribadi)
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Contoh: pemerasan konten intim, ancaman elektronik, doxxing"
            required
          />
        </label>
        <button type="submit" className="btn lg" disabled={busy || !query.trim()}>
          {busy ? 'Mencari di Korpus Resmi…' : 'Cari Rujukan Pasal'}
        </button>
      </form>

      {result && (
        <section style={{ marginTop: '1.25rem' }} aria-live="polite">
          {!result.found ? (
            <div className="card verify-card neutral" role="status">
              <h3>Tidak ditemukan</h3>
              <p>{result.message}</p>
              {result.corpusEmpty && (
                <small className="note" style={{ display: 'block', marginTop: '0.5rem' }}>
                  Administrator dapat mengisi korpus resmi menggunakan skrip <code>scripts/import_legal_corpus.mjs</code> setelah melengkapi berkas dari sumber JDIH resmi.
                </small>
              )}
            </div>
          ) : (
            <div className="list">
              {result.matches.map((m) => (
                <article key={m.id || `${m.law_code}-${m.article_ref}`} className="card">
                  <span className="layer-num">{m.law_code}</span>
                  <h3>{m.law_name} — {m.article_ref}</h3>
                  {m.title && <p><strong>{m.title}</strong></p>}
                  <p>{m.article_text}</p>
                  {m.summary && <p className="sub">{m.summary}</p>}
                  <a href={m.official_url} target="_blank" rel="noopener noreferrer" className="td-ext-link">
                    Buka Tautan Sumber Resmi →
                  </a>
                </article>
              ))}
            </div>
          )}
        </section>
      )}
    </>
  )
}
