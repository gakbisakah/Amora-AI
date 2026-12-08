import { useState } from 'react'
import { Search, ExternalLink, BookOpen } from 'lucide-react'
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
        <div>
          <span className="kicker">Rujukan Hukum Resmi Terverifikasi</span>
          <h1>Pencarian Rujukan Hukum</h1>
          <p className="sub">
            Telusuri rujukan pasal dan peraturan hanya dari korpus resmi terverifikasi (<code>legal_corpus</code>). Fitur ini tidak menggunakan AI generatif untuk mengarang pasal atau tautan hukum.
          </p>
        </div>
      </div>

      <form className="card panel-form" onSubmit={handleSearch}>
        <label>
          Kata kunci kejadian atau ketentuan hukum (tanpa data pribadi)
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Contoh: kekerasan seksual berbasis elektronik, pemerasan, informasi elektronik"
            required
          />
        </label>
        <div className="form-actions-end">
          <button type="submit" className="btn-primary" disabled={busy || !query.trim()}>
            <Search size={16} aria-hidden="true" />
            {busy ? 'Mencari di Korpus Resmi…' : 'Cari Rujukan Resmi'}
          </button>
        </div>
      </form>

      {result && (
        <section style={{ marginTop: '1.25rem' }} aria-live="polite">
          {!result.found ? (
            <div className="card verify-card neutral" role="status">
              <div className="card-head-row">
                <h3>Tidak ditemukan rujukan resmi yang sesuai.</h3>
                <BookOpen size={18} aria-hidden="true" className="text-muted" />
              </div>
              <p className="sub">
                Amora AI hanya menampilkan ketentuan hukum yang telah diverifikasi dan dimuat pada tabel <code>legal_corpus</code> dengan tautan sumber resmi HTTPS.
              </p>
            </div>
          ) : (
            <div className="list">
              {result.matches.map((m) => (
                <article key={m.id || `${m.law_code}-${m.article_ref}`} className="card">
                  <div className="card-head-row">
                    <div>
                      <span className="layer-num">{m.law_code || 'Rujukan Resmi'}</span>
                      <h3>{m.law_name} — {m.article_ref}</h3>
                    </div>
                    {m.verified_at && (
                      <span className="meta-chip">
                        Terverifikasi: {new Date(m.verified_at).toLocaleDateString('id-ID')}
                      </span>
                    )}
                  </div>
                  {m.title && <p><strong>{m.title}</strong></p>}
                  <p>{m.article_text}</p>
                  {m.summary && <p className="sub">{m.summary}</p>}
                  <a
                    href={m.official_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="ext-link"
                  >
                    Buka Tautan Sumber Resmi <ExternalLink size={13} aria-hidden="true" />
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
