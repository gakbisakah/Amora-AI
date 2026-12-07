import { Link } from 'react-router-dom'
import config from '../../config.json'
import Logo from '../components/Logo.jsx'

const SERVICES = [
  {
    name: 'SAPA 129 — KemenPPPA / UPTD PPA',
    category: 'Layanan Darurat & Pendampingan Gratis',
    contact: 'Telepon 129 · WhatsApp 08111-129-129',
    url: config.publicChannels.sapa129,
    desc: 'Layanan resmi negara untuk pelaporan, pendampingan hukum, konseling psikologis, dan rumah aman bagi korban kekerasan berbasis gender.',
  },
  {
    name: 'Kepolisian RI — Call Center 110 & Patroli Siber',
    category: 'Penegakan Hukum & Laporan Pidana',
    contact: 'Darurat 110 · Portal patrolisiber.id',
    url: config.publicChannels.patroliSiber,
    desc: 'Pelaporan tindak pidana kekerasan seksual berbasis elektronik, pemerasan, atau ancaman fisik langsung.',
  },
  {
    name: 'Aduan Konten Komdigi RI',
    category: 'Pemutusan Akses / Takedown Konten',
    contact: 'Portal aduankonten.id',
    url: config.publicChannels.komdigi,
    desc: 'Pengajuan pemblokiran tautan/situs yang menyebarkan konten intim tanpa persetujuan (NCII) di wilayah Indonesia.',
  },
  {
    name: 'LBH APIK & Komnas Perempuan',
    category: 'Bantuan Hukum & Advokasi',
    contact: 'lbhapik.or.id · komnasperempuan.go.id',
    url: config.publicChannels.lbhApik,
    desc: 'Pendampingan hukum gratis, konsultasi pelaporan, dan rujukan layanan pemulihan korban KBGO.',
  },
  {
    name: 'LPSK (Lembaga Perlindungan Saksi dan Korban)',
    category: 'Perlindungan Saksi & Korban',
    contact: 'Call Center 148 · lpsk.go.id',
    url: config.publicChannels.lpsk,
    desc: 'Permohonan perlindungan fisik, prosedural, dan bantuan medis/psikologis selama proses hukum berlangsung.',
  },
  {
    name: 'Layanan Konseling & Dukungan Psikologis',
    category: 'Kesehatan Jiwa & Pemulihan',
    contact: 'Layanan SEJIWA 119 ext. 8 · SAPA 129',
    url: config.publicChannels.sapa129,
    desc: 'Anda tidak bersalah atas kekerasan yang terjadi. Hubungi konselor profesional bila merasa cemas berat, terancam, atau kewalahan.',
  },
]

export default function Support({ isPublic = false }) {
  const content = (
    <>
      <div className="page-head">
        <span className="kicker">Dukungan Korban, Hukum &amp; Psikologis</span>
        <h1>Bantuan &amp; Dukungan Darurat</h1>
        <p className="sub">
          Jika Anda sedang terancam atau butuh teman bicara sekarang, hubungi layanan resmi dan gratis di bawah ini. Anda tidak sendirian.
        </p>
      </div>

      <section className="card" style={{ marginBottom: '1.25rem' }}>
        <h3>Langkah Singkat yang Aman (Bahasa Sederhana)</h3>
        <ol>
          <li><strong>Jangan kirim uang atau foto/video baru</strong> kepada pelaku — menuruti permintaan tidak menghentikan ancaman.</li>
          <li><strong>Simpan bukti dulu</strong> di perangkat Anda (tangkapan layar pesan, tautan profil pelaku) lalu segel di menu Brankas Bukti.</li>
          <li><strong>Jika tidak aman membuka layar ini</strong>, tekan tombol <strong>Keluar cepat</strong> atau tekan tombol <code>Esc</code> dua kali cepat.</li>
          <li><strong>Hubungi SAPA 129</strong> (telepon 129 atau WA 08111-129-129) untuk bantuan hukum dan psikologis gratis.</li>
        </ol>
      </section>

      <div className="grid2">
        {SERVICES.map((s) => (
          <article key={s.name} className="card td-channel">
            <div>
              <span className="status-pill good">{s.category}</span>
              <h3 style={{ marginTop: '0.5rem' }}>{s.name}</h3>
              <p><strong>{s.contact}</strong></p>
              <p className="sub">{s.desc}</p>
            </div>
            <a href={s.url} target="_blank" rel="noopener noreferrer" className="ghost sm td-channel-btn">
              Kunjungi Layanan Resmi →
            </a>
          </article>
        ))}
      </div>
    </>
  )

  if (!isPublic) return content

  return (
    <div className="public-shell">
      <header className="public-header">
        <Link to="/" className="public-brand">
          <Logo />
        </Link>
        <nav className="public-nav" aria-label="Navigasi publik">
          <Link to="/verifikasi" className="navlink">Verifikasi</Link>
          <Link to="/transparansi" className="navlink">Transparansi</Link>
          <Link to="/bantuan" className="navlink active">Bantuan</Link>
          <Link to="/masuk" className="btn sm">Masuk</Link>
        </nav>
      </header>
      <main className="public-main">{content}</main>
    </div>
  )
}
