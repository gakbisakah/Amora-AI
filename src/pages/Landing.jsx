import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import Logo from '../components/Logo.jsx'
import Dropzone from '../components/Dropzone.jsx'
import { sha256File } from '../lib/crypto.js'
import { useAuth } from '../lib/auth.jsx'

const LAYERS = [
  [
    'T0 · Integritas di Perangkat',
    'Sidik jari kriptografis lokal',
    'SHA-256 dihitung di peramban lewat Web Crypto API, lalu ditandatangani ECDSA P-256. Berkas sensitif warga tidak pernah diunggah ke server mana pun.',
  ],
  [
    'T1 · Standarisasi Berkas Publik',
    'Manifes & laporan pra-forensik PDF',
    'Menghasilkan paket lampiran terstandar untuk mempercepat triase petugas SPKT Polri, UPTD PPA (SAPA 129), Komdigi, dan pendamping LBH.',
  ],
  [
    'T2 · Akuntabilitas Anti-Manipulasi',
    'Segel waktu terbuka & verifikator publik',
    'Hash disegel ke OpenTimestamps Bitcoin sehingga pelapor maupun penyidik dapat memverifikasi secara transparan bahwa barang bukti tidak pernah diubah.',
  ],
]

const TOOLS = [
  [
    '01',
    'Pemburu Takedown & Kanal Publik',
    'Agen penjelajah web real-time (browser_search → skema ketat) menelusuri formulir penghapusan konten intim (NCII) yang aktif hari ini serta portal layanan publik RI (Komdigi, SAPA 129, StopNCII).',
  ],
  [
    '02',
    'HUD Darurat saat Diteror',
    'Memetakan taktik pemerasan pelaku, rujukan pasal UU TPKS & UU ITE yang relevan, serta tiga draf balasan aman untuk mengulur waktu selagi bukti diamankan.',
  ],
  [
    '03',
    'Sandbox Audit Forensik',
    'Menjalankan skrip Python terverifikasi untuk menghitung Merkle root kumpulan bukti dan mendeteksi celah kronologi tanpa pernah mengirim nama atau isi berkas.',
  ],
  [
    '04',
    'Simulasi Kesiapan Uji Sidang',
    'Menguji kelengkapan paket bukti sebelum diserahkan ke layanan publik hukum, menghasilkan skor kesiapan pembuktian dan daftar tambalan paling mendesak.',
  ],
]

const GOVERNANCE_PILLARS = [
  [
    'Efisiensi Pelayanan Publik',
    'Memangkas hambatan pelaporan kasus KBGO akibat tangkapan layar terkompresi, URL pelaku hilang, atau kronologi tercecer saat warga melapor ke UPTD PPA maupun Unit Siber.',
  ],
  [
    'Transparansi & Akuntabilitas Bukti',
    'Portal Verifikator terbuka memastikan keutuhan barang bukti sejak menit pertama diamankan—mendukung tata kelola penanganan perkara yang bersih dan bebas manipulasi.',
  ],
  [
    'Akses Keadilan Inklusif (SDG 16.3)',
    'Dapat diakses langsung melalui Mode Tamu tanpa hambatan registrasi rumit, melindungi privasi korban sekaligus memperkuat kualitas laporan resmi.',
  ],
]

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
            <a href="#cara" className="nav-text">Arsitektur</a>
            <a href="#publik" className="nav-text">Layanan Publik · SDG 16</a>
            <button onClick={handleGuestLogin} className="btn-soft">Mode Tamu</button>
            <Link to="/masuk" className="ghost">Masuk</Link>
            <Link to="/daftar" className="btn">Buat akun</Link>
          </nav>
        </div>
      </header>

      <section className="container">
        <div className="hero">
          <div>
            <span className="kicker">Inovasi Layanan Publik Pra-Forensik · SDG 16 Akses Keadilan</span>
            <h1>Jembatan bukti digital yang utuh antara warga dan layanan hukum publik.</h1>
            <p className="lead">
              Amora membantu korban kekerasan berbasis gender online (KBGO) menyegel bukti secara kriptografis langsung di peramban, menelusuri kanal takedown resmi secara real-time, dan menyiapkan paket pelaporan terstandar bagi UPTD PPA, Komdigi, LBH, serta Unit Siber Polri—tanpa pernah mengunggah berkas asli.
            </p>
            <div className="row">
              <button onClick={handleGuestLogin} className="btn lg">Buka Ruang Kerja (Mode Tamu)</button>
              <Link to="/masuk" className="ghost lg">Masuk dengan Akun</Link>
            </div>
            <div className="trust-strip">
              <span>100% proses di peramban</span>
              <span>SHA-256 &amp; ECDSA P-256</span>
              <span>Siap lampir ke UPTD PPA / Komdigi / Polri</span>
            </div>
          </div>

          <div className="card live">
            <div className="live-head">
              <h3>Uji sidik jari bukti sekarang, tanpa akun</h3>
              <p>Buktikan bagaimana integritas berkas dikunci secara lokal sebelum diserahkan ke petugas layanan publik.</p>
            </div>
            <Dropzone
              multiple={false}
              label="Letakkan satu berkas bukti di sini"
              hint="Hash SHA-256 dihitung di peramban Anda. Berkas tidak pernah dikirim ke server."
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
                <small>Ubah satu bit saja pada berkas, dan seluruh hash ini berubah—menjamin akuntabilitas barang bukti.</small>
              </div>
            )}
          </div>
        </div>
      </section>

      <section id="publik" className="sec">
        <div className="container">
          <div className="sec-head">
            <span className="kicker">Smart Governance &amp; Public Service · SDG 16</span>
            <h2>Memperkuat transparansi dan efisiensi pelaporan publik</h2>
            <p>
              Banyak pengaduan siber terhambat karena bukti digital rusak saat dikirim ulang atau tautan pelaporan tidak lagi aktif. Amora menjembatani kesiapan warga dengan kebutuhan verifikasi institusi publik.
            </p>
          </div>
          <div className="grid3">
            {GOVERNANCE_PILLARS.map(([title, desc], i) => (
              <article key={title} className="card layer-card">
                <span className="layer-num">SDG 16 · 0{i + 1}</span>
                <h3>{title}</h3>
                <p>{desc}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section id="cara" className="sec">
        <div className="container">
          <div className="sec-head">
            <span className="kicker">Arsitektur preservasi</span>
            <h2>Tiga lapis akuntabilitas barang bukti</h2>
            <p>Setiap berkas dilindungi dengan jejak matematis yang dapat diverifikasi silang oleh pelapor, pendamping hukum, dan penyidik.</p>
          </div>
          <div className="grid3">
            {LAYERS.map(([code, title, desc]) => (
              <article key={code} className="card layer-card">
                <span className="layer-num">{code}</span>
                <h3>{title}</h3>
                <p>{desc}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="sec alt">
        <div className="container">
          <div className="sec-head">
            <span className="kicker kicker-light">Empat modul pendampingan terpadu</span>
            <h2>Dari penelusuran takedown real-time hingga kesiapan pelaporan resmi</h2>
            <p>Menggabungkan penjelajahan web aktif, eksekusi kode terverifikasi, dan perlindungan privasi lokal.</p>
          </div>
          <div className="grid4">
            {TOOLS.map(([num, title, desc]) => (
              <article key={num} className="plain">
                <span className="plain-num">{num}</span>
                <h3>{title}</h3>
                <p>{desc}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="sec safe">
        <div className="container">
          <div className="safe-box">
            <div>
              <h2>Dirancang dengan keselamatan korban sebagai prioritas</h2>
              <p>
                Tombol “Keluar cepat” tersedia di setiap halaman. Tekan <kbd>Esc</kbd> dua kali kapan saja untuk membersihkan data sesi dan langsung kembali ke halaman utama.
              </p>
            </div>
            <button onClick={handleGuestLogin} className="btn">Mulai amankan bukti</button>
          </div>
        </div>
      </section>

      <footer className="foot">
        <div className="container">
          <p>
            Amora adalah inovasi warga (civic tech) preservasi bukti pra-forensik yang mendukung SDG 16 (Perdamaian, Keadilan, dan Kelembagaan yang Tangguh) untuk membuktikan integritas serta waktu keberadaan berkas sebelum pelaporan resmi. Bukan pengganti pemeriksaan laboratorium forensik digital resmi Polri. Jika Anda berada dalam bahaya fisik, segera hubungi 112 / SAPA 129.
          </p>
        </div>
      </footer>
    </div>
  )
}
