import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { FolderLock, Share2, FileSearch, ClipboardList, ArrowRight } from 'lucide-react'
import { listEvidence, listTakedownCases } from '../lib/store.js'
import { listMyCasePackages } from '../lib/cases.js'
import { verifyOtsProof } from '../lib/ots.js'
import { useAuth } from '../lib/auth.jsx'

function getDashboardOtsBadge(e) {
  if (!e.ots) return { tone: 'neutral', label: 'Belum Disegel OTS' }
  const check = verifyOtsProof(e.ots, e.sha256)
  if (check.status === 'confirmed') {
    return { tone: 'good', label: `Terkonfirmasi Blok #${check.blockHeight}` }
  }
  return { tone: 'warn', label: 'Menunggu Konfirmasi (Pending)' }
}

export default function Dashboard() {
  const { user, role, roleConfig } = useAuth()
  const [items, setItems] = useState([])
  const [packages, setPackages] = useState([])
  const [takedowns, setTakedowns] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    Promise.all([listEvidence(), listMyCasePackages(), listTakedownCases()])
      .then(([ev, pkgs, tds]) => {
        setItems(ev)
        setPackages(pkgs)
        setTakedowns(tds)
      })
      .finally(() => setLoading(false))
  }, [])

  const anchored = items.filter((i) => i.ots).length
  const activePackages = packages.filter((p) => !p.revoked_at && new Date(p.expires_at) > new Date()).length
  const displayName = user?.user_metadata?.name || 'Pengguna'

  const nextSteps =
    role === 'korban'
      ? [
          {
            to: '/app/brankas',
            title: '1. Amankan Bukti di Brankas',
            desc: 'Hitung SHA-256, tanda tangan ECDSA P-256, dan unduh Manifes JSON serta Laporan PDF secara lokal.',
            icon: FolderLock,
          },
          {
            to: '/app/kasus-saya',
            title: '2. Susun & Bagikan Paket E2EE',
            desc: 'Enkripsi metadata bukti dan kronologi untuk dibagikan aman ke Pendamping Hukum atau Penyidik.',
            icon: Share2,
          },
          {
            to: '/app/takedown',
            title: '3. Kelola Tindak Lanjut Takedown',
            desc: 'Catat pelaporan platform, nomor tiket, dan pantau status tindak lanjut secara terstruktur.',
            icon: ClipboardList,
          },
        ]
      : [
          {
            to: '/app/kasus-masuk',
            title: '1. Buka Paket Kasus Masuk',
            desc: 'Dekripsi tautan E2EE dari pelapor secara lokal dan tinjau rantai Chain of Custody.',
            icon: Share2,
          },
          {
            to: '/app/verifikator',
            title: '2. Verifikasi Integritas 4 Lapisan',
            desc: 'Cocokkan berkas asli dengan Manifes JSON dan bukti waktu .ots secara deterministik.',
            icon: FileSearch,
          },
          {
            to: '/app/hukum',
            title: '3. Cari Rujukan Hukum Resmi',
            desc: 'Telusuri ketentuan hukum yang terverifikasi dari korpus resmi tanpa halusinasi.',
            icon: ClipboardList,
          },
        ]

  const visibleSteps = nextSteps.filter((s) => roleConfig.allowedRoutes.includes(s.to))

  return (
    <>
      {/* 1. Welcome Header */}
      <div className="page-head">
        <div>
          <span className="kicker">{roleConfig.label}</span>
          <h1>Selamat datang, {displayName}</h1>
          <p className="sub">{roleConfig.heroSub}</p>
        </div>
      </div>

      {/* 2. Main CTA Panel */}
      <section className="cta-panel">
        <div>
          <h2>Langkah Utama Ruang Kerja</h2>
          <p className="sub">{roleConfig.desc}</p>
        </div>
        <div className="btns">
          <Link to={roleConfig.primaryCta.to} className="btn-primary">
            {roleConfig.primaryCta.label}
            <ArrowRight size={16} aria-hidden="true" />
          </Link>
          {roleConfig.secondaryCta && (
            <Link to={roleConfig.secondaryCta.to} className="btn-secondary">
              {roleConfig.secondaryCta.label}
            </Link>
          )}
        </div>
      </section>

      {/* 3. Meaningful Real Statistics Cards */}
      <div className="stats-grid">
        <div className="stat-card">
          <span className="stat-label">Total Bukti Tercatat</span>
          <strong className="stat-value">{loading ? '—' : items.length}</strong>
          <small className="sub">Metadata SHA-256 &amp; ECDSA</small>
        </div>
        <div className="stat-card">
          <span className="stat-label">Disegel OpenTimestamps</span>
          <strong className="stat-value">{loading ? '—' : anchored}</strong>
          <small className="sub">Memiliki berkas .ots</small>
        </div>
        <div className="stat-card">
          <span className="stat-label">Paket E2EE Aktif</span>
          <strong className="stat-value">{loading ? '—' : activePackages}</strong>
          <small className="sub">Belum dicabut / kedaluwarsa</small>
        </div>
        <div className="stat-card">
          <span className="stat-label">Catatan Pelaporan</span>
          <strong className="stat-value">{loading ? '—' : takedowns.length}</strong>
          <small className="sub">Takedown &amp; tindak lanjut</small>
        </div>
      </div>

      {/* 4. Next-Step Guidance */}
      <section style={{ marginTop: '1.75rem' }}>
        <h2>Panduan Langkah Berikutnya</h2>
        <div className="grid3">
          {visibleSteps.map((st) => {
            const Icon = st.icon
            return (
              <Link key={st.to} to={st.to} className="card action-card">
                <div className="action-card-icon">
                  <Icon size={18} aria-hidden="true" />
                </div>
                <h3>{st.title}</h3>
                <p className="sub">{st.desc}</p>
              </Link>
            )
          })}
        </div>
      </section>

      {/* 5. Recent Evidence Activity */}
      <section style={{ marginTop: '1.75rem' }}>
        <div className="section-head-row">
          <h2>Aktivitas Bukti Terbaru</h2>
          {roleConfig.allowedRoutes.includes('/app/brankas') && (
            <Link to="/app/brankas" className="ext-link">Lihat semua di Brankas →</Link>
          )}
        </div>
        {loading ? (
          <div className="empty">Memuat data aktivitas…</div>
        ) : items.length === 0 ? (
          <div className="empty">
            Belum ada bukti tersimpan.{' '}
            {roleConfig.allowedRoutes.includes('/app/brankas') ? (
              <Link to="/app/brankas">Amankan bukti pertama Anda di Brankas Bukti.</Link>
            ) : (
              <Link to="/app/verifikator">Buka Verifikator untuk memeriksa berkas bukti.</Link>
            )}
          </div>
        ) : (
          <div className="tbl-wrap">
            <table className="tbl">
              <thead>
                <tr>
                  <th>Nama Berkas</th>
                  <th>SHA-256</th>
                  <th>OpenTimestamps</th>
                  <th>Waktu Penyegelan</th>
                </tr>
              </thead>
              <tbody>
                {items.slice(0, 5).map((e) => {
                  const otsBadge = getDashboardOtsBadge(e)
                  return (
                    <tr key={e.id}>
                      <td data-label="Nama Berkas"><strong>{e.name}</strong></td>
                      <td data-label="SHA-256"><code>{e.sha256.slice(0, 18)}…</code></td>
                      <td data-label="OpenTimestamps">
                        <span className={`status-pill ${otsBadge.tone}`}>
                          {otsBadge.label}
                        </span>
                      </td>
                      <td data-label="Waktu Penyegelan">{new Date(e.captured_at).toLocaleString('id-ID')}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  )
}
