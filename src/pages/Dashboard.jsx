import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  FolderLock,
  Share2,
  FileSearch,
  ClipboardList,
  ArrowRight,
  ShieldCheck,
  RefreshCw,
  Clock3,
  CircleAlert,
  Activity,
} from 'lucide-react'
import { listEvidence, listTakedownCases } from '../lib/store.js'
import { listMyCasePackages } from '../lib/cases.js'
import { verifyOtsProof } from '../lib/ots.js'
import { useAuth } from '../lib/auth.jsx'

function getDashboardOtsBadge(evidence) {
  if (!evidence?.ots) return { tone: 'neutral', label: 'Belum dicap waktu' }
  try {
    const check = verifyOtsProof(evidence.ots, evidence.sha256)
    if (check.status === 'confirmed') {
      return { tone: 'good', label: `Terkonfirmasi · Blok #${check.blockHeight}` }
    }
  } catch {
    return { tone: 'bad', label: 'Bukti waktu tidak valid' }
  }
  return { tone: 'warn', label: 'Menunggu konfirmasi' }
}

function displayDate(value) {
  if (!value) return '—'
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleString('id-ID', {
    day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
  })
}

function DashboardStat({ icon: Icon, label, value, helper, tone = 'teal', loading }) {
  return (
    <article className={`dashboard-stat tone-${tone}`} aria-busy={loading}>
      <div className="dashboard-stat-top">
        <span className="dashboard-stat-icon"><Icon size={18} aria-hidden="true" /></span>
        <span className="dashboard-stat-label">{label}</span>
      </div>
      <strong className="dashboard-stat-value">{loading ? '—' : value}</strong>
      <span className="dashboard-stat-helper">{helper}</span>
    </article>
  )
}

export default function Dashboard() {
  const { user, role, roleConfig } = useAuth()
  const [items, setItems] = useState([])
  const [packages, setPackages] = useState([])
  const [takedowns, setTakedowns] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [refreshKey, setRefreshKey] = useState(0)

  useEffect(() => {
    let active = true
    setLoading(true)
    setLoadError('')
    Promise.allSettled([listEvidence(), listMyCasePackages(), listTakedownCases()]).then((results) => {
      if (!active) return
      const [evidenceResult, packagesResult, takedownResult] = results
      setItems(evidenceResult.status === 'fulfilled' && Array.isArray(evidenceResult.value) ? evidenceResult.value : [])
      setPackages(packagesResult.status === 'fulfilled' && Array.isArray(packagesResult.value) ? packagesResult.value : [])
      setTakedowns(takedownResult.status === 'fulfilled' && Array.isArray(takedownResult.value) ? takedownResult.value : [])
      const failed = results.filter((result) => result.status === 'rejected').length
      if (failed) {
        setLoadError(
          failed === results.length
            ? 'Data ruang kerja belum dapat dimuat. Periksa koneksi dan konfigurasi penyimpanan, lalu coba lagi.'
            : `${failed} sumber data belum berhasil dimuat. Angka yang tampil hanya mencakup sumber data yang berhasil dibaca.`
        )
      }
      setLoading(false)
    })
    return () => { active = false }
  }, [refreshKey])

  const anchored = useMemo(() => items.filter((item) => item.ots).length, [items])
  const activePackages = useMemo(() => {
    const now = Date.now()
    return packages.filter((item) => {
      if (item.revoked_at) return false
      const expires = item.expires_at ? new Date(item.expires_at).getTime() : 0
      return Number.isFinite(expires) && expires > now
    }).length
  }, [packages])

  const displayName = user?.user_metadata?.name || user?.email?.split('@')[0] || 'Pengguna'
  const visibleSteps = useMemo(() => {
    const nextSteps = role === 'korban'
      ? [
          {
            to: '/app/brankas',
            title: 'Amankan bukti digital',
            desc: 'Hitung SHA-256, tanda tangani metadata dengan ECDSA P-256, lalu unduh manifest dan laporan.',
            icon: FolderLock,
            number: '01',
            action: 'Buka Brankas',
          },
          {
            to: '/app/kasus-saya',
            title: 'Siapkan paket berbagi',
            desc: 'Pilih metadata bukti dan bagikan paket terenkripsi kepada pendamping atau penyidik.',
            icon: Share2,
            number: '02',
            action: 'Kelola kasus',
          },
          {
            to: '/app/takedown',
            title: 'Catat tindak lanjut',
            desc: 'Susun daftar langkah, simpan nomor tiket, dan dokumentasikan perkembangan laporan.',
            icon: ClipboardList,
            number: '03',
            action: 'Buka pelacak',
          },
        ]
      : [
          {
            to: '/app/kasus-masuk',
            title: 'Tinjau paket yang masuk',
            desc: 'Buka tautan E2EE dan dekripsi metadata secara lokal pada peramban.',
            icon: Share2,
            number: '01',
            action: 'Buka kasus masuk',
          },
          {
            to: '/app/verifikator',
            title: 'Periksa integritas bukti',
            desc: 'Cocokkan berkas asli, manifest, tanda tangan, dan bukti waktu yang disertakan.',
            icon: FileSearch,
            number: '02',
            action: 'Jalankan verifikasi',
          },
          {
            to: '/app/hukum',
            title: 'Telusuri rujukan hukum',
            desc: 'Cari ketentuan yang tersedia di korpus rujukan aplikasi dan tinjau sumbernya.',
            icon: ClipboardList,
            number: '03',
            action: 'Cari rujukan',
          },
        ]
    return nextSteps.filter((step) => roleConfig.allowedRoutes.includes(step.to))
  }, [role, roleConfig.allowedRoutes])

  const refresh = () => setRefreshKey((value) => value + 1)

  return (
    <div className="dashboard-page">
      <section className="dashboard-welcome" aria-labelledby="dashboard-title">
        <div className="dashboard-welcome-copy">
          <span className="dashboard-eyebrow"><span className="dashboard-eyebrow-dot" /> RUANG KERJA AMORA</span>
          <p className="dashboard-role">{roleConfig.label}</p>
          <h1 id="dashboard-title">Selamat datang, {displayName}</h1>
          <p>{roleConfig.heroSub}</p>
        </div>
        <div className="dashboard-welcome-mark" aria-hidden="true">
          <div className="welcome-mark-orbit orbit-one" />
          <div className="welcome-mark-orbit orbit-two" />
          <div className="welcome-mark-core"><ShieldCheck size={38} strokeWidth={1.5} /></div>
        </div>
        <div className="dashboard-welcome-foot">
          <span><ShieldCheck size={15} aria-hidden="true" /> Privasi sebagai prioritas</span>
          <span><Activity size={15} aria-hidden="true" /> {loading ? 'Memperbarui data…' : 'Ringkasan ruang kerja'}</span>
        </div>
      </section>

      <section className="dashboard-primary-action" aria-label="Langkah utama">
        <div className="dashboard-primary-icon"><FolderLock size={22} aria-hidden="true" /></div>
        <div className="dashboard-primary-copy">
          <span>LANGKAH UTAMA</span>
          <p className="dashboard-primary-description">{roleConfig.desc}</p>
        </div>
        <div className="dashboard-primary-actions">
          <Link to={roleConfig.primaryCta.to} className="btn-primary">
            {roleConfig.primaryCta.label}<ArrowRight size={16} aria-hidden="true" />
          </Link>
          {roleConfig.secondaryCta && (
            <Link to={roleConfig.secondaryCta.to} className="btn-secondary">
              {roleConfig.secondaryCta.label}
            </Link>
          )}
        </div>
      </section>

      <section className="dashboard-section" aria-labelledby="dashboard-stats-title">
        <div className="dashboard-section-heading">
          <div>
            <span className="kicker">GAMBARAN DATA</span>
            <h2 id="dashboard-stats-title">Ringkasan aktivitas</h2>
            <p className="sub">Angka diambil dari data ruang kerja yang tersedia untuk akun ini.</p>
          </div>
          <button type="button" className="btn-secondary sm dashboard-refresh" onClick={refresh} disabled={loading}>
            <RefreshCw size={15} className={loading ? 'spin' : ''} aria-hidden="true" />
            {loading ? 'Memuat' : 'Perbarui'}
          </button>
        </div>

        {loadError && (
          <div className="notice-warn dashboard-data-warning" role="status">
            <CircleAlert size={18} aria-hidden="true" />
            <span>{loadError}</span>
          </div>
        )}

        <div className="dashboard-stats-grid">
          <DashboardStat icon={FolderLock} label="Bukti tercatat" value={items.length} helper="Metadata di ruang kerja" loading={loading} tone="teal" />
          <DashboardStat icon={Clock3} label="Memiliki bukti waktu" value={anchored} helper="Memiliki berkas .ots" loading={loading} tone="blue" />
          <DashboardStat icon={Share2} label="Paket berbagi aktif" value={activePackages} helper="Belum dicabut atau kedaluwarsa" loading={loading} tone="violet" />
          <DashboardStat icon={ClipboardList} label="Catatan tindak lanjut" value={takedowns.length} helper="Pelacakan yang dibuat" loading={loading} tone="amber" />
        </div>
      </section>

      <section className="dashboard-section" aria-labelledby="dashboard-steps-title">
        <div className="dashboard-section-heading">
          <div>
            <span className="kicker">ALUR KERJA</span>
            <h2 id="dashboard-steps-title">Langkah berikutnya</h2>
            <p className="sub">Pilih tindakan sesuai peran Anda. Setiap langkah membuka fitur terkait.</p>
          </div>
        </div>
        <div className="dashboard-step-grid">
          {visibleSteps.map((step) => {
            const Icon = step.icon
            return (
              <Link key={step.to} to={step.to} className="dashboard-step-card">
                <div className="dashboard-step-top">
                  <span className="dashboard-step-number">{step.number}</span>
                  <span className="dashboard-step-icon"><Icon size={19} aria-hidden="true" /></span>
                </div>
                <h3>{step.title}</h3>
                <p>{step.desc}</p>
                <span className="dashboard-step-link">{step.action}<ArrowRight size={15} aria-hidden="true" /></span>
              </Link>
            )
          })}
        </div>
      </section>

      <section className="dashboard-section" aria-labelledby="dashboard-activity-title">
        <div className="dashboard-section-heading">
          <div>
            <span className="kicker">CATATAN TERBARU</span>
            <h2 id="dashboard-activity-title">Aktivitas bukti</h2>
            <p className="sub">Lima bukti terakhir yang tercatat pada ruang kerja.</p>
          </div>
          {roleConfig.allowedRoutes.includes('/app/brankas') && (
            <Link to="/app/brankas" className="dashboard-text-link">Lihat Brankas<ArrowRight size={15} aria-hidden="true" /></Link>
          )}
        </div>

        {loading ? (
          <div className="dashboard-activity-loading" role="status"><span /><span /><span /></div>
        ) : items.length === 0 ? (
          <div className="dashboard-empty">
            <span className="dashboard-empty-icon"><FolderLock size={22} aria-hidden="true" /></span>
            <div>
              <h3>Belum ada bukti tercatat</h3>
              <p>{roleConfig.allowedRoutes.includes('/app/brankas') ? 'Mulai dengan menyegel metadata bukti pertama Anda di Brankas.' : 'Belum ada aktivitas bukti untuk ditampilkan pada ruang kerja ini.'}</p>
            </div>
            {roleConfig.allowedRoutes.includes('/app/brankas') && <Link to="/app/brankas" className="btn-primary sm">Buka Brankas<ArrowRight size={14} aria-hidden="true" /></Link>}
          </div>
        ) : (
          <div className="dashboard-activity-table-wrap">
            <table className="dashboard-activity-table">
              <thead><tr><th>Nama berkas</th><th>SHA-256</th><th>Status bukti waktu</th><th>Waktu segel</th></tr></thead>
              <tbody>
                {items.slice(0, 5).map((item) => {
                  const otsBadge = getDashboardOtsBadge(item)
                  return (
                    <tr key={item.id}>
                      <td><strong>{item.name || 'Berkas tanpa nama'}</strong><span className="dashboard-table-mobile-meta">{displayDate(item.captured_at)}</span></td>
                      <td><code>{item.sha256 ? `${item.sha256.slice(0, 18)}…` : 'Tidak tersedia'}</code></td>
                      <td><span className={`status-pill ${otsBadge.tone}`}>{otsBadge.label}</span></td>
                      <td>{displayDate(item.captured_at)}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  )
}
