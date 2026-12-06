import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { listEvidence } from '../lib/store.js'
import { useAuth } from '../lib/auth.jsx'

export default function Dashboard() {
  const { user } = useAuth()
  const [items, setItems] = useState([])

  useEffect(() => { listEvidence().then(setItems) }, [])

  const anchored = items.filter((i) => i.ots).length
  const stats = [
    ['Bukti diamankan', items.length],
    ['Disegel Bitcoin', anchored],
    ['Belum disegel', items.length - anchored],
  ]

  return (
    <>
      <div className="page-head">
        <h1>Halo, {user?.user_metadata?.name || 'selamat datang'}</h1>
        <p className="sub">Langkah paling penting saat ini: amankan bukti sebelum pelaku menghapus akun atau percakapannya.</p>
      </div>

      <div className="stats">
        {stats.map(([k, v]) => (
          <div key={k} className="stat">
            <span>{k}</span>
            <b>{v}</b>
          </div>
        ))}
      </div>

      <h2 className="section-title">Tindakan cepat</h2>
      <div className="grid2">
        <Link to="/app/brankas" className="card action">
          <div className="action-top">
            <h3>Amankan bukti baru</h3>
            <span className="action-arrow" aria-hidden="true">→</span>
          </div>
          <p>Pilih tangkapan layar atau video. Hash dan tanda tangan dibuat langsung di perangkat ini.</p>
        </Link>
        <Link to="/app/hud" className="card action urgent">
          <div className="action-top">
            <h3>Sedang diperas sekarang?</h3>
            <span className="action-arrow" aria-hidden="true">→</span>
          </div>
          <p>Tempel pesan pelaku dan dapatkan balasan aman untuk mengulur waktu.</p>
        </Link>
        <Link to="/app/takedown" className="card action">
          <div className="action-top">
            <h3>Pemburu takedown &amp; kanal publik</h3>
            <span className="action-arrow" aria-hidden="true">→</span>
          </div>
          <p>Telusuri formulir NCII aktif di platform serta kanal resmi Komdigi, SAPA 129, dan StopNCII hari ini.</p>
        </Link>
        <Link to="/app/uji-sidang" className="card action">
          <div className="action-top">
            <h3>Cek kesiapan bukti</h3>
            <span className="action-arrow" aria-hidden="true">→</span>
          </div>
          <p>Simulasi penguji skeptis menunjukkan celah pembuktian yang perlu segera ditambal.</p>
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
