import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import Logo from '../components/Logo.jsx'
import Dropzone from '../components/Dropzone.jsx'
import { sha256File } from '../lib/crypto.js'
import { useAuth } from '../lib/auth.jsx'

export default function Landing() {
  const [h, setH] = useState(null)
  const [copied, setCopied] = useState(false)
  const { signInAsGuest } = useAuth()
  const nav = useNavigate()

  const handleGuestLogin = () => {
    signInAsGuest()
    nav('/app')
  }

  const copyHash = () => {
    if (!h) return
    navigator.clipboard.writeText(h.hash)
    setCopied(true)
    setTimeout(() => setCopied(false), 1800)
  }

  return (
    <div className="land">
      <header className="top">
        <div className="top-inner">
          <Logo />
          <nav>
            <a href="#arsitektur" className="nav-text">Arsitektur</a>
            <a href="#layanan" className="nav-text">Layanan Publik</a>
            <button onClick={handleGuestLogin} className="btn-soft">Mode Tamu</button>
            <Link to="/masuk" className="ghost">Masuk</Link>
            <Link to="/daftar" className="btn">Buat akun</Link>
          </nav>
        </div>
      </header>

      <section className="container">
        <div className="hero">
          <div className="anim-enter">
            <div className="live-pill">
              <span className="live-dot" aria-hidden="true" />
              <span>100% Lokal di Peramban · Nol Unggahan Berkas</span>
            </div>
            <h1>
              Jembatan bukti digital yang <em>utuh</em> antara warga dan layanan hukum.
            </h1>
            <p className="lead">
              Amora menyegel tangkapan layar, video, dan percakapan ancaman secara kriptografis langsung di perangkat Anda, menelusuri kanal takedown resmi secara real-time, lalu merapikan lampiran pelaporan untuk UPTD PPA, Komdigi, LBH, dan Unit Siber Polri.
            </p>
            <div className="row">
              <button onClick={handleGuestLogin} className="btn lg">Buka Ruang Kerja</button>
              <Link to="/masuk" className="ghost lg">Masuk dengan Akun</Link>
            </div>
            <div className="trust-strip">
              <span>SHA-256 &amp; ECDSA P-256</span>
              <span>Segel Waktu OpenTimestamps</span>
              <span>Verifikator Terbuka Anti-Manipulasi</span>
            </div>
          </div>

          <div className="live-window anim-enter delay-1">
            <div className="window-chrome">
              <div className="window-dots" aria-hidden="true">
                <span /><span /><span />
              </div>
              <span className="window-title">local-sha256-verifier · offline</span>
            </div>
            <div className="live-body">
              <div className="live-head">
                <h3>Uji sidik jari bukti sekarang, tanpa akun</h3>
                <p>Seret satu berkas untuk melihat bagaimana integritasnya dikunci sebelum diserahkan ke petugas.</p>
              </div>
              <Dropzone
                multiple={false}
                label="Letakkan satu berkas bukti di sini"
                hint="Dihitung langsung di peramban. Berkas asli tidak pernah keluar dari perangkat."
                onFiles={async ([f]) => {
                  setCopied(false)
                  setH({ name: f.name, hash: await sha256File(f) })
                }}
              />
              {h && (
                <div className="hashout">
                  <div className="hashout-top">
                    <small><strong>{h.name}</strong></small>
                    <button type="button" className="ghost sm" onClick={copyHash}>
                      {copied ? 'Tersalin' : 'Salin hash'}
                    </button>
                  </div>
                  <code>{h.hash}</code>
                  <small>Satu bit saja berubah pada berkas, seluruh hash ini langsung berbeda.</small>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Bento Showcase — Arsitektur & Layanan Publik */}
      <section id="arsitektur" className="bento-sec">
        <div className="container">
          <div className="sec-head anim-enter">
            <span className="kicker">Arsitektur &amp; Akuntabilitas</span>
            <h2>Dirancang sebagai <em>standar bukti awal</em>, bukan sekadar catatan biasa.</h2>
            <p>Menyatukan preservasi kriptografis lokal dengan navigasi kanal layanan publik resmi dalam satu alur kerja yang tenang.</p>
          </div>

          <div id="layanan" className="bento-grid">
            {/* Wide Bento Card: 3-Layer Cryptographic Chain */}
            <article className="bento-card bento-span-7 anim-enter">
              <div>
                <span className="kicker">Rantai Integritas T0 → T2</span>
                <h3>Tiga lapis perlindungan yang dapat diverifikasi silang</h3>
                <p className="sub">
                  Pelapor, pendamping hukum, hingga penyidik dapat memastikan berkas tetap utuh sejak menit pertama diamankan.
                </p>
              </div>
              <div className="chain-track">
                <div className="chain-node">
                  <span className="layer-num">T0 · Lokal</span>
                  <strong>SHA-256 + ECDSA</strong>
                  <p>Sidik jari &amp; tanda tangan dibuat di peramban via Web Crypto API.</p>
                </div>
                <div className="chain-node">
                  <span className="layer-num">T1 · Berkas</span>
                  <strong>Manifes &amp; PDF</strong>
                  <p>Paket lampiran resmi siap serah ke petugas layanan publik.</p>
                </div>
                <div className="chain-node">
                  <span className="layer-num">T2 · Terbuka</span>
                  <strong>OpenTimestamps</strong>
                  <p>Bukti waktu independen pada jaringan Bitcoin tanpa server pusat.</p>
                </div>
              </div>
            </article>

            {/* Dark Bento Card: Public Service Alignment */}
            <article className="bento-card dark bento-span-5 anim-enter delay-1">
              <div>
                <span className="kicker kicker-light">Pelayanan Publik · Akses Keadilan</span>
                <h3>Memangkas hambatan birokrasi pelaporan warga</h3>
                <p>
                  Laporan siber sering tertunda karena tangkapan layar terkompresi atau URL pelaku hilang. Amora menyusun paket bukti pra-forensik yang langsung siap ditriase petugas.
                </p>
              </div>
              <div className="agency-chips">
                <span className="agency-chip">UPTD PPA / SAPA 129</span>
                <span className="agency-chip">Aduan Konten Komdigi</span>
                <span className="agency-chip">Unit Siber Polri</span>
                <span className="agency-chip">LBH &amp; Pendamping</span>
                <span className="agency-chip">StopNCII.org</span>
              </div>
            </article>

            {/* Feature Bento 1: Jalur Takedown */}
            <article className="bento-card tinted bento-span-4 anim-enter">
              <div>
                <span className="kicker">01 · Jalur Takedown</span>
                <h3>Pelacak penghapusan konten real-time</h3>
                <p className="sub">
                  Menelusuri pusat bantuan resmi platform &amp; portal layanan publik yang aktif hari ini, lalu memetakannya ke daftar periksa interaktif.
                </p>
              </div>
              <div className="mini-preview">
                <div className="mini-check done"><span>1. Kunci hash di Brankas</span><span>Selesai</span></div>
                <div className="mini-check done"><span>2. Proteksi hash StopNCII</span><span>Aktif</span></div>
                <div className="mini-check"><span>3. Ajukan tiket Aduan Konten RI</span><span>Siap</span></div>
              </div>
            </article>

            {/* Feature Bento 2: Respon Darurat */}
            <article className="bento-card bento-span-4 anim-enter delay-1">
              <div>
                <span className="kicker">02 · Respon Darurat</span>
                <h3>Tenang saat menghadapi pemerasan</h3>
                <p className="sub">
                  Memetakan taktik tekanan pelaku, rujukan pasal UU TPKS &amp; UU ITE, serta tiga balasan aman untuk mengulur waktu tanpa memprovokasi.
                </p>
              </div>
              <div className="mini-preview">
                <div className="mini-check"><strong>Indikasi Delik</strong><span className="tag">UU TPKS Ps. 14</span></div>
                <div className="mini-check"><span>3 draf balasan pengulur waktu siap salin</span></div>
              </div>
            </article>

            {/* Feature Bento 3: Audit Forensik & Simulasi Sidang */}
            <article className="bento-card bento-span-4 anim-enter delay-2">
              <div>
                <span className="kicker">03 · Audit &amp; Simulasi</span>
                <h3>Merkle root &amp; uji kesiapan sidang</h3>
                <p className="sub">
                  Menghitung Merkle root kronologi tanpa mengirim isi berkas, lalu memetakan celah bukti sebelum laporan diserahkan.
                </p>
              </div>
              <div className="mini-term">
                <span>$ merkle_audit --no-pii</span><br />
                root: 9f4c8a...d21e [verified]<br />
                kesiapan: 84% · 1 tambalan mendesak
              </div>
            </article>
          </div>
        </div>
      </section>

      <section className="container">
        <div className="safety-banner anim-enter">
          <div>
            <h2>Keselamatan Anda tetap yang utama.</h2>
            <p>
              Tombol “Keluar cepat” tersedia di setiap halaman. Tekan <kbd>Esc</kbd> dua kali kapan saja untuk menghapus data sesi dan langsung kembali ke halaman utama.
            </p>
          </div>
          <button onClick={handleGuestLogin} className="btn lg">Mulai Amankan Bukti</button>
        </div>
      </section>

      <footer className="foot">
        <div className="container">
          <p>
            Amora adalah instrumen warga (civic tech) preservasi bukti pra-forensik untuk membuktikan integritas dan waktu keberadaan berkas sebelum pelaporan resmi. Bukan pengganti pemeriksaan laboratorium forensik digital resmi Polri. Jika Anda dalam bahaya fisik, segera hubungi 112 atau SAPA 129.
          </p>
        </div>
      </footer>
    </div>
  )
}
