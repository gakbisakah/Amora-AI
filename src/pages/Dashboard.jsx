import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { listEvidence, subscribeEvidence } from '../lib/store.js'
import { useAuth } from '../lib/auth.jsx'

const ALL_ACTIONS = [
  {
    to: '/app/hud',
    title: 'Respon Darurat',
    desc: 'Sedang diperas sekarang? Tempel pesan pelaku untuk melihat taktik tekanan dan draf balasan aman.',
    cls: 'urgent',
  },
  {
    to: '/app/takedown',
    title: 'Jalur Takedown',
    desc: 'Telusuri formulir NCII aktif di platform serta kanal layanan publik resmi (Komdigi, SAPA 129, StopNCII).',
    cls: 'featured',
  },
  {
    to: '/app/brankas',
    title: 'Brankas Bukti',
    desc: 'Hitung SHA-256, tanda tangan ECDSA, dan unduh Laporan PDF pra-forensik secara lokal.',
    cls: '',
  },
  {
    to: '/app/verifikator',
    title: 'Verifikasi',
    desc: 'Cocokkan berkas bukti asli dengan Manifes JSON untuk memastikan tidak ada manipulasi.',
    cls: 'featured',
  },
  {
    to: '/app/sandbox',
    title: 'Audit Forensik',
    desc: 'Hitung Merkle root kumpulan bukti dan analisis pola kronologi tanpa mengirim berkas asli.',
    cls: '',
  },
  {
    to: '/app/uji-sidang',
    title: 'Simulasi Sidang',
    desc: 'Uji celah pembuktian Anda dan dapatkan daftar langkah tambalan paling mendesak.',
    cls: '',
  },
]

export default function Dashboard() {
  const { user, roleConfig } = useAuth()
  const [items, setItems] = useState([])

  useEffect(() => {
    const load = () => listEvidence().then(setItems)
    load()
    return subscribeEvidence(load)
  }, [])

  const anchored = items.filter((i) => i.ots).length
  const visibleActions = ALL_ACTIONS.filter((a) => roleConfig.allowedRoutes.includes(a.to))

  return (
    <>
      <section className="dash-hero">
        <div>
          <span className="kicker kicker-light">{roleConfig.label}</span>
          <h1>Halo, {user?.user_metadata?.name || 'selamat datang'}</h1>
          <p>{roleConfig.heroSub}</p>
        </div>
        <Link to={roleConfig.primaryCta.to} className="btn lg">
          {roleConfig.primaryCta.label}
        </Link>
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

      <h2 className="section-title">Tindakan cepat · {roleConfig.badge}</h2>
      <div className="grid2">
        {visibleActions.map((act) => (
          <Link key={act.to} to={act.to} className={`card action ${act.cls}`}>
            <div className="action-top">
              <h3>{act.title}</h3>
              <span className="action-arrow" aria-hidden="true">→</span>
            </div>
            <p>{act.desc}</p>
          </Link>
        ))}
      </div>

      <h2 className="section-title">Bukti terbaru</h2>
      {items.length === 0 ? (
        <div className="empty">
          Belum ada bukti tersimpan.{' '}
          {roleConfig.allowedRoutes.includes('/app/brankas')
            ? <Link to="/app/brankas">Amankan bukti pertama Anda.</Link>
            : <Link to="/app/verifikator">Buka portal verifikasi berkas.</Link>}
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
                  <td data-label="Berkas"><strong>{e.name}</strong></td>
                  <td data-label="SHA-256"><code>{e.sha256.slice(0, 18)}…</code></td>
                  <td data-label="Status">
                    <span className={`status-pill ${e.ots ? 'good' : 'neutral'}`}>
                      {e.ots ? 'Disegel' : 'Lokal'}
                    </span>
                  </td>
                  <td data-label="Waktu">{new Date(e.captured_at).toLocaleString('id-ID')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  )
}
