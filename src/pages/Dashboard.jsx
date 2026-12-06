import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { listEvidence, subscribeEvidence } from '../lib/store.js'
import { useAuth } from '../lib/auth.jsx'

export default function Dashboard() {
  const { user } = useAuth()
  const [items, setItems] = useState([])

  useEffect(() => {
    const load = () => listEvidence().then(setItems)
    load()
    return subscribeEvidence(load)
  }, [])

  const anchored = items.filter((i) => i.ots).length

  return (
    <>
      <section className="dash-hero">
        <div>
          <h1>Halo, {user?.user_metadata?.name || 'selamat datang'}</h1>
          <p>
            Langkah paling penting saat ini: segel bukti digital Anda sebelum pelaku menghapus akun atau menarik kembali percakapannya.
          </p>
        </div>
        <Link to="/app/brankas" className="btn lg">Amankan Bukti Baru</Link>
      </section>

      <div className="stats">
        <div className="stat accent-top">
          <span>Bukti diamankan</span>
          <b>{items.length}</b>
        </div>
        <div className="stat good-top">
          <span>Disegel OpenTimestamps</span>
          <b>{anchored}</b>
        </div>
        <div className="stat">
          <span>Menunggu penyegelan</span>
          <b>{items.length - anchored}</b>
        </div>
      </div>

      <h2 className="section-title">Tindakan cepat</h2>
      <div className="grid2">
        <Link to="/app/hud" className="card action urgent">
          <div className="action-top">
            <h3>Respon Darurat</h3>
            <span className="action-arrow" aria-hidden="true">→</span>
          </div>
          <p>Sedang diperas sekarang? Tempel pesan pelaku untuk melihat taktik tekanan dan draf balasan aman.</p>
        </Link>
        <Link to="/app/takedown" className="card action featured">
          <div className="action-top">
            <h3>Jalur Takedown</h3>
            <span className="action-arrow" aria-hidden="true">→</span>
          </div>
          <p>Telusuri formulir NCII aktif di platform serta kanal layanan publik resmi (Komdigi, SAPA 129, StopNCII).</p>
        </Link>
        <Link to="/app/brankas" className="card action">
          <div className="action-top">
            <h3>Brankas Bukti</h3>
            <span className="action-arrow" aria-hidden="true">→</span>
          </div>
          <p>Hitung SHA-256, tanda tangan ECDSA, dan unduh Laporan PDF pra-forensik secara lokal.</p>
        </Link>
        <Link to="/app/uji-sidang" className="card action">
          <div className="action-top">
            <h3>Simulasi Sidang</h3>
            <span className="action-arrow" aria-hidden="true">→</span>
          </div>
          <p>Uji celah pembuktian Anda dan dapatkan daftar langkah tambalan paling mendesak.</p>
        </Link>
      </div>

      <h2 className="section-title">Bukti terbaru</h2>
      {items.length === 0 ? (
        <div className="empty">
          Belum ada bukti tersimpan. <Link to="/app/brankas">Amankan bukti pertama Anda.</Link>
        </div>
      ) : (
        <div className="tbl-wrap">
          <table className="tbl">
            <thead>
              <tr>
                <th>Berkas</th>
                <th>SHA-256</th>
                <th>Status</th>
                <th>Waktu</th>
              </tr>
            </thead>
            <tbody>
              {items.slice(0, 5).map((e) => (
                <tr key={e.id}>
                  <td><strong>{e.name}</strong></td>
                  <td><code>{e.sha256.slice(0, 18)}…</code></td>
                  <td>
                    <span className={`status-pill ${e.ots ? 'good' : 'neutral'}`}>
                      {e.ots ? 'Disegel' : 'Lokal'}
                    </span>
                  </td>
                  <td>{new Date(e.captured_at).toLocaleString('id-ID')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  )
}
