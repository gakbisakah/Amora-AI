import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import Logo from '../components/Logo.jsx'
import { fetchTransparencyAggregates, buildTransparencyCsv, MIN_GROUP_SIZE } from '../lib/transparency.js'
import { download } from '../lib/crypto.js'

export default function Transparency() {
  const [agg, setAgg] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetchTransparencyAggregates()
      .then(setAgg)
      .finally(() => setLoading(false))
  }, [])

  const handleDownloadCsv = () => {
    if (!agg) return
    const csv = buildTransparencyCsv(agg)
    download(csv, `amora-transparansi-anonim-${new Date().toISOString().slice(0, 10)}.csv`, 'text/csv;charset=utf-8')
  }

  return (
    <div className="public-shell">
      <header className="public-header">
        <Link to="/" className="public-brand">
          <Logo />
        </Link>
        <nav className="public-nav" aria-label="Navigasi publik">
          <Link to="/verifikasi" className="navlink">Verifikasi</Link>
          <Link to="/transparansi" className="navlink active">Transparansi</Link>
          <Link to="/bantuan" className="navlink">Bantuan</Link>
          <Link to="/masuk" className="btn sm">Masuk</Link>
        </nav>
      </header>

      <main className="public-main">
        <div className="page-head">
          <span className="kicker">SDG 16 · Akuntabilitas &amp; Privasi Berbasis k-Anonymity</span>
          <h1>Dashboard Transparansi Publik</h1>
          <p className="sub">
            Statistik agregat anonim dari laporan yang disetujui secara eksplisit (opt-in). Demi mencegah re-identifikasi korban, setiap kelompok dengan kurang dari <strong>{MIN_GROUP_SIZE} kasus</strong> otomatis disembunyikan.
          </p>
        </div>

        {loading ? (
          <div className="empty">Memuat agregat anonim…</div>
        ) : !agg || agg.totalHidden || agg.platforms.length === 0 ? (
          <div className="card verify-card neutral">
            <h3>Data Agregat Belum Memenuhi Ambang Privasi (Minimal {MIN_GROUP_SIZE} Kasus)</h3>
            <p>
              Saat ini belum ada kelompok opt-in yang mencapai minimal {MIN_GROUP_SIZE} kasus. Amora AI tidak pernah menampilkan statistik kelompok kecil untuk melindungi privasi korban.
            </p>
          </div>
        ) : (
          <>
            <div className="stats">
              <div className="stat accent-top">
                <span>Total Laporan Opt-in</span>
                <b>{agg.totalOptIn}</b>
              </div>
              <div className="stat good-top">
                <span>Kelompok Memenuhi Syarat (≥{MIN_GROUP_SIZE})</span>
                <b>{agg.platforms.length}</b>
              </div>
              <div className="stat">
                <span>Kelompok Disembunyikan (&lt;{MIN_GROUP_SIZE})</span>
                <b>{agg.suppressedGroups}</b>
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: '1rem' }}>
              <button type="button" className="btn sm" onClick={handleDownloadCsv}>
                Unduh CSV Agregat Anonim
              </button>
            </div>

            <div className="tbl-wrap">
              <table className="tbl">
                <thead>
                  <tr>
                    <th>Platform</th>
                    <th>Jumlah Kasus (≥{MIN_GROUP_SIZE})</th>
                    <th>Rata-Rata Respons (Jam)</th>
                  </tr>
                </thead>
                <tbody>
                  {agg.platforms.map((p) => (
                    <tr key={p.platform}>
                      <td><strong>{p.platform}</strong></td>
                      <td>{p.case_count}</td>
                      <td>{p.avg_response_hours !== null ? `${p.avg_response_hours} jam` : '-'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </main>
    </div>
  )
}
