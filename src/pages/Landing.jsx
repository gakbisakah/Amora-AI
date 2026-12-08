import { useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ShieldCheck,
  Lock,
  FolderLock,
  Share2,
  FileSearch,
  ClipboardList,
  Copy,
  Check,
  PhoneCall,
  ArrowRight,
  ExternalLink,
} from 'lucide-react'
import config from '../../config.json'
import Logo from '../components/Logo.jsx'
import Dropzone from '../components/Dropzone.jsx'
import { sha256File } from '../lib/crypto.js'

export default function Landing() {
  const [hashResult, setHashResult] = useState(null)
  const [copied, setCopied] = useState(false)

  const handleCopy = () => {
    if (!hashResult) return
    navigator.clipboard?.writeText(hashResult.hash)
    setCopied(true)
    setTimeout(() => setCopied(false), 1800)
  }

  return (
    <div className="landing-page">
      {/* Top Navigation */}
      <header className="public-header">
        <div className="public-header-inner">
          <Link to="/" className="public-brand" aria-label="Beranda Amora AI">
            <Logo />
          </Link>
          <nav className="public-nav" aria-label="Navigasi utama">
            <Link to="/verifikasi" className="pub-link">Verifikasi Bukti</Link>
            <Link to="/bantuan" className="pub-link">Bantuan Darurat</Link>
            <Link to="/masuk" className="btn-secondary sm">Masuk</Link>
            <Link to="/daftar" className="btn-primary sm">Daftar</Link>
          </nav>
        </div>
      </header>

      <main>
        {/* 1. HERO */}
        <section className="landing-hero">
          <div className="landing-container hero-grid">
            <div>
              <span className="hero-badge">
                <Lock size={14} aria-hidden="true" />
                Preservasi Bukti Digital Pra-Forensik · SDG 16
              </span>
              <h1>Amankan Bukti Digital. Kendalikan Akses. Perkuat Langkah Menuju Keadilan.</h1>
              <p className="hero-lead">
                Platform preservasi bukti digital pra-forensik yang membantu korban KBGO mengamankan bukti secara lokal, membagikannya secara aman, dan mengelola tindak lanjut pelaporan.
              </p>
              <div className="btns" style={{ marginTop: '1.5rem' }}>
                <Link to="/masuk" className="btn-primary lg">
                  Mulai Amankan Bukti
                  <ArrowRight size={17} aria-hidden="true" />
                </Link>
                <Link to="/verifikasi" className="btn-secondary lg">
                  Coba Verifikasi Bukti
                </Link>
              </div>
              <p className="hero-disclaimer">
                Amora AI adalah platform dukungan independen dan bukan pengganti aparat penegak hukum, sistem pelaporan resmi kepolisian, ataupun lembaga hukum resmi.
              </p>
            </div>

            {/* Widget Uji SHA-256 Lokal */}
            <div className="card hero-widget">
              <div className="card-head-row">
                <div>
                  <span className="layer-num">Uji Kriptografi Lokal · Tanpa Login</span>
                  <h2>Hitung SHA-256 di Perangkat Anda</h2>
                </div>
                <ShieldCheck size={20} className="text-teal" aria-hidden="true" />
              </div>
              <p className="sub">
                Pilih satu berkas untuk melihat bagaimana sidik jari SHA-256 dihitung langsung di peramban tanpa mengunggah berkas asli.
              </p>
              <Dropzone
                multiple={false}
                label="Pilih atau letakkan satu berkas di sini"
                hint="Berkas asli diproses di perangkat Anda dan tidak diunggah ke server."
                onFiles={async ([f]) => {
                  setCopied(false)
                  setHashResult({ name: f.name, size: f.size, hash: await sha256File(f) })
                }}
              />
              {hashResult && (
                <div className="hash-result-box" aria-live="polite">
                  <div className="hash-copy-row">
                    <strong>{hashResult.name}</strong>
                    <button type="button" className="btn-secondary sm" onClick={handleCopy}>
                      {copied ? <Check size={14} /> : <Copy size={14} />}
                      {copied ? 'Tersalin' : 'Salin'}
                    </button>
                  </div>
                  <code className="hash-mono">{hashResult.hash}</code>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* 2. PENJELASAN MASALAH */}
        <section className="landing-section alt">
          <div className="landing-container">
            <div className="section-intro">
              <span className="kicker">Mengapa Preservasi Bukti Penting</span>
              <h2>Tantangan Nyata Korban Kekerasan Berbasis Gender Online (KBGO)</h2>
              <p className="sub">
                Korban sering memiliki tangkapan layar, video, atau rekaman ancaman, namun kesulitan menjaga keutuhan berkas dan mengelola proses pelaporan secara aman.
              </p>
            </div>
            <div className="grid3">
              <article className="card">
                <h3>Bukti Mudah Rusak atau Diubah</h3>
                <p className="sub">
                  Pengiriman ulang melalui aplikasi pesan sering mengompresi gambar/video atau menghapus metadata, sementara pelaku dapat menghapus akun sewaktu-waktu.
                </p>
              </article>
              <article className="card">
                <h3>Risiko Kebocoran Privasi</h3>
                <p className="sub">
                  Mengunggah berkas bukti sensitif ke layanan penyimpanan awan biasa berisiko memperluas paparan data pribadi korban.
                </p>
              </article>
              <article className="card">
                <h3>Alur Pelaporan Terpecah</h3>
                <p className="sub">
                  Korban harus berhadapan dengan berbagai platform, nomor tiket, dan tahapan eskalasi tanpa catatan tindak lanjut yang terstruktur.
                </p>
              </article>
            </div>
          </div>
        </section>

        {/* 3. CARA KERJA AMORA */}
        <section className="landing-section">
          <div className="landing-container">
            <div className="section-intro">
              <span className="kicker">Cara Kerja Amora AI</span>
              <h2>Satu Alur Terpadu dari Penyegelan hingga Verifikasi</h2>
            </div>
            <div className="grid4">
              <article className="card">
                <span className="step-pill">01</span>
                <h3>Segel Secara Lokal</h3>
                <p className="sub">Hitung SHA-256, tanda tangani dengan ECDSA P-256, dan buat Manifes JSON serta Laporan PDF langsung di perangkat Anda.</p>
              </article>
              <article className="card">
                <span className="step-pill">02</span>
                <h3>Cap Waktu Opsional</h3>
                <p className="sub">Kirim hanya digest 32-byte SHA-256 ke OpenTimestamps (.ots) untuk mencatat bukti keberadaan berkas.</p>
              </article>
              <article className="card">
                <span className="step-pill">03</span>
                <h3>Bagikan E2EE</h3>
                <p className="sub">Enkripsi metadata kasus dengan AES-256-GCM untuk Pendamping Hukum atau Penyidik, dengan masa berlaku dan pencabutan akses.</p>
              </article>
              <article className="card">
                <span className="step-pill">04</span>
                <h3>Verifikasi &amp; Tindak Lanjut</h3>
                <p className="sub">Penerima memverifikasi 4 lapisan integritas secara lokal dan korban memantau progres pelaporan takedown.</p>
              </article>
            </div>
          </div>
        </section>

        {/* 4. PRINSIP PRIVASI & KEAMANAN */}
        <section className="landing-section alt">
          <div className="landing-container">
            <div className="section-intro">
              <span className="kicker">Prinsip Privasi &amp; Keamanan</span>
              <h2>Dirancang untuk Melindungi Korban Sejak Langkah Pertama</h2>
            </div>
            <div className="grid2">
              <div className="card">
                <h3>Berkas Asli Tidak Diunggah Saat Penyegelan</h3>
                <p className="sub">
                  Foto, video, audio, dan dokumen asli diproses secara lokal di peramban Anda. Hanya metadata kriptografis yang disinkronkan jika Anda menggunakan akun terdaftar sesuai persetujuan privasi.
                </p>
              </div>
              <div className="card">
                <h3>Otorisasi Berbasis Server &amp; E2EE</h3>
                <p className="sub">
                  Hak akses peran (`korban`, `pendamping`, `penyidik`, `admin`) ditegakkan oleh database PostgreSQL dengan Row Level Security (RLS), sementara kunci dekripsi E2EE tidak pernah dikirim ke server.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* 5. FITUR UTAMA PRODUK */}
        <section className="landing-section">
          <div className="landing-container">
            <div className="section-intro">
              <span className="kicker">Kapabilitas Inti</span>
              <h2>Fitur Terfokus untuk Preservasi &amp; Akuntabilitas</h2>
            </div>
            <div className="grid2">
              <article className="card feature-card">
                <FolderLock size={20} className="text-teal" aria-hidden="true" />
                <div>
                  <h3>Brankas Bukti Lokal</h3>
                  <p className="sub">SHA-256, tanda tangan ECDSA P-256 non-extractable di IndexedDB, Manifes JSON, Laporan PDF pra-forensik, dan OpenTimestamps (.ots).</p>
                </div>
              </article>
              <article className="card feature-card">
                <Share2 size={20} className="text-teal" aria-hidden="true" />
                <div>
                  <h3>Berbagi Kasus E2EE &amp; Chain of Custody</h3>
                  <p className="sub">Enkripsi AES-256-GCM sisi peramban, pengaturan kedaluwarsa, pencabutan akses seketika, serta riwayat aktivitas berantai SHA-256.</p>
                </div>
              </article>
              <article className="card feature-card">
                <FileSearch size={20} className="text-teal" aria-hidden="true" />
                <div>
                  <h3>Verifikator 4 Lapisan Terbuka</h3>
                  <p className="sub">Dapat digunakan siapa saja tanpa login untuk memeriksa hash SHA-256, tanda tangan ECDSA, status registri kunci, dan bukti .ots.</p>
                </div>
              </article>
              <article className="card feature-card">
                <ClipboardList size={20} className="text-teal" aria-hidden="true" />
                <div>
                  <h3>Pelacakan Takedown &amp; Rujukan Resmi</h3>
                  <p className="sub">Daftar periksa pelaporan terstruktur, pemisahan status pengguna vs konfirmasi lembaga, pencarian rujukan hukum resmi, serta AI Case Preparation Assistant opsional.</p>
                </div>
              </article>
            </div>
          </div>
        </section>

        {/* 6. INFORMASI BANTUAN RESMI */}
        <section className="landing-section alt">
          <div className="landing-container">
            <div className="emergency-banner">
              <div className="emergency-banner-head">
                <PhoneCall size={20} aria-hidden="true" />
                <h2>Informasi Bantuan &amp; Layanan Resmi</h2>
              </div>
              <p>
                Jika Anda sedang menghadapi ancaman langsung atau membutuhkan pendampingan segera, hubungi <strong>Polri 110</strong> atau <strong>SAPA 129 (KemenPPPA / UPTD PPA — WA 08111-129-129)</strong>.
              </p>
              <div className="btns" style={{ marginTop: '1rem' }}>
                <Link to="/bantuan" className="btn-primary sm">
                  Lihat Direktori Bantuan Resmi
                </Link>
                <a href={config.publicChannels.komdigi} target="_blank" rel="noopener noreferrer" className="btn-secondary sm">
                  Aduan Konten Komdigi <ExternalLink size={14} aria-hidden="true" />
                </a>
              </div>
            </div>
          </div>
        </section>

        {/* 7. FINAL CTA */}
        <section className="landing-cta">
          <div className="landing-container cta-center">
            <h2>Mulai Amankan Bukti Digital Anda Hari Ini</h2>
            <p className="sub">
              Gunakan akun terdaftar untuk sinkronisasi metadata &amp; berbagi kasus, atau mulai langsung di Mode Tamu secara lokal.
            </p>
            <div className="btns" style={{ justifyContent: 'center', marginTop: '1.25rem' }}>
              <Link to="/masuk" className="btn-primary lg">Mulai Amankan Bukti</Link>
              <Link to="/verifikasi" className="btn-secondary lg">Coba Verifikasi Bukti</Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="public-footer">
        <div className="landing-container public-footer-inner">
          <Logo />
          <p className="sub">
            Amora AI adalah platform dukungan independen untuk preservasi bukti digital pra-forensik, bukan pengganti aparat penegak hukum atau lembaga resmi.
          </p>
        </div>
      </footer>
    </div>
  )
}
