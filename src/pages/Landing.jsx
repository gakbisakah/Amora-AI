import { useCallback, useEffect, useRef, useState } from 'react'
import Logo from '../components/Logo.jsx'
import Dropzone from '../components/Dropzone.jsx'
import { sha256File } from '../lib/crypto.js'
import { AuthPanel } from './Auth.jsx'

const SLIDES = [
  { label: 'Sambutan & Uji Hash', anim: 'slide-clip-reveal' },
  { label: 'Pelayanan Publik', anim: 'slide-flip-3d' },
  { label: 'Rantai Integritas', anim: 'slide-circle-reveal' },
  { label: 'Modul & Peran', anim: 'slide-tilt-rise' },
  { label: 'Masuk & Daftar Akun', anim: 'slide-inset-reveal' },
]

export default function Landing() {
  const [active, setActive] = useState(0)
  const [authMode, setAuthMode] = useState('login')
  const [h, setH] = useState(null)
  const [copied, setCopied] = useState(false)

  const wheelLock = useRef(false)
  const touchY = useRef(null)
  const total = SLIDES.length

  const goTo = useCallback(
    (idx) => {
      setActive(Math.max(0, Math.min(total - 1, idx)))
    },
    [total]
  )

  const openAuthSlide = (mode) => {
    setAuthMode(mode)
    goTo(total - 1)
  }

  useEffect(() => {
    const onKey = (e) => {
      const tag = e.target?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return
      if (e.key === 'ArrowDown' || e.key === 'PageDown') {
        e.preventDefault()
        goTo(active + 1)
      } else if (e.key === 'ArrowUp' || e.key === 'PageUp') {
        e.preventDefault()
        goTo(active - 1)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [active, goTo])

  const onWheel = (e) => {
    if (wheelLock.current || Math.abs(e.deltaY) < 28) return
    wheelLock.current = true
    goTo(active + (e.deltaY > 0 ? 1 : -1))
    setTimeout(() => { wheelLock.current = false }, 720)
  }

  const onTouchStart = (e) => {
    touchY.current = e.touches[0]?.clientY ?? null
  }

  const onTouchEnd = (e) => {
    if (touchY.current === null) return
    const dy = touchY.current - (e.changedTouches[0]?.clientY ?? touchY.current)
    touchY.current = null
    if (Math.abs(dy) > 48) goTo(active + (dy > 0 ? 1 : -1))
  }

  const copyHash = () => {
    if (!h) return
    navigator.clipboard.writeText(h.hash)
    setCopied(true)
    setTimeout(() => setCopied(false), 1800)
  }

  return (
    <div
      className="deck-shell"
      onWheel={onWheel}
      onTouchStart={onTouchStart}
      onTouchEnd={onTouchEnd}
    >
      {/* Floating Header (disembunyikan pada slide terakhir full-bleed Auth) */}
      {active < total - 1 && (
        <header className="top deck-top">
          <div className="top-inner">
            <Logo />
            <nav>
              <button type="button" className="nav-text nav-btn" onClick={() => goTo(1)}>Layanan Publik</button>
              <button type="button" className="nav-text nav-btn" onClick={() => goTo(2)}>Arsitektur</button>
              <button type="button" className="ghost" onClick={() => openAuthSlide('login')}>Masuk</button>
              <button type="button" className="btn" onClick={() => openAuthSlide('register')}>Buat akun</button>
            </nav>
          </div>
        </header>
      )}

      {/* Active Slide Stage */}
      <div
        key={active}
        className={`deck-stage ${SLIDES[active].anim} ${active === total - 1 ? 'full-bleed' : ''}`}
      >
        {/* SLIDE 0: HERO & UJI HASH LOKAL */}
        {active === 0 && (
          <div className="container">
            <div className="hero deck-hero">
              <div>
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
                  <button type="button" onClick={() => openAuthSlide('login')} className="btn lg">
                    Masuk Akun →
                  </button>
                  <button type="button" onClick={() => openAuthSlide('register')} className="ghost lg">
                    Daftar Akun Baru
                  </button>
                </div>
                <div className="trust-strip">
                  <span>SHA-256 &amp; ECDSA P-256</span>
                  <span>Segel Waktu OpenTimestamps</span>
                  <span>Verifikator Terbuka Anti-Manipulasi</span>
                </div>
              </div>

              <div className="live-window">
                <div className="window-chrome">
                  <div className="window-dots" aria-hidden="true"><span /><span /><span /></div>
                  <span className="window-title">local-sha256-verifier · offline</span>
                </div>
                <div className="live-body">
                  <div className="live-head">
                    <h3>Uji sidik jari bukti sekarang, tanpa akun</h3>
                    <p>Seret satu berkas untuk melihat bagaimana integritasnya dikunci secara lokal.</p>
                  </div>
                  <Dropzone
                    multiple={false}
                    label="Letakkan satu berkas bukti di sini"
                    hint="Dihitung langsung di peramban. Berkas asli tidak pernah diunggah."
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
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* SLIDE 1: TANTANGAN & SOLUSI PELAYANAN PUBLIK */}
        {active === 1 && (
          <div className="container deck-centered">
            <div className="sec-head deck-head-center">
              <span className="kicker">Tantangan &amp; Solusi Layanan Publik</span>
              <h2>Mengapa <em>Amora</em> dibutuhkan warga &amp; petugas?</h2>
              <p>Menjembatani kesiapan bukti pelapor dengan kebutuhan verifikasi cepat dan transparan di institusi hukum.</p>
            </div>
            <div className="grid2 deck-compare">
              <article className="bento-card">
                <div>
                  <span className="kicker">Hambatan Pelaporan Klasik</span>
                  <h3>Bukti cepat rusak sebelum sempat diperiksa</h3>
                  <ul className="deck-list">
                    <li>Tangkapan layar terkompresi saat dikirim ulang sehingga keasliannya mudah dibantah.</li>
                    <li>Pelaku menghapus akun atau menarik pesan sebelum URL profil permanen sempat dicatat.</li>
                    <li>Tautan pelaporan platform sering usang sehingga korban bingung melapor ke mana.</li>
                  </ul>
                </div>
              </article>
              <article className="bento-card dark">
                <div>
                  <span className="kicker kicker-light">Solusi Pra-Forensik Amora</span>
                  <h3>Paket pelaporan terstandar &amp; siap triase</h3>
                  <ul className="deck-list light">
                    <li>Sidik jari SHA-256 &amp; tanda tangan ECDSA dibuat detik itu juga tanpa unggahan berkas.</li>
                    <li>Laporan PDF &amp; Manifes JSON mempercepat verifikasi petugas tanpa mengulang kronologi.</li>
                    <li>Penelusuran jalur takedown real-time terhubung ke kanal layanan publik resmi RI.</li>
                  </ul>
                </div>
                <div className="agency-chips">
                  <span className="agency-chip">UPTD PPA / SAPA 129</span>
                  <span className="agency-chip">Aduan Konten Komdigi</span>
                  <span className="agency-chip">Unit Siber Polri</span>
                  <span className="agency-chip">LBH</span>
                  <span className="agency-chip">StopNCII.org</span>
                </div>
              </article>
            </div>
          </div>
        )}

        {/* SLIDE 2: RANTAI INTEGRITAS T0 -> T2 */}
        {active === 2 && (
          <div className="container deck-centered">
            <div className="sec-head deck-head-center">
              <span className="kicker">Arsitektur Preservasi Bukti</span>
              <h2>Tiga lapis <em>akuntabilitas</em> anti-manipulasi</h2>
              <p>Setiap berkas dilindungi jejak matematis yang dapat diverifikasi silang oleh pelapor, pendamping, dan penyidik.</p>
            </div>
            <div className="chain-track deck-chain-big">
              <article className="bento-card">
                <span className="layer-num">T0 · Lokal di Perangkat</span>
                <h3>Sidik Jari SHA-256 + ECDSA P-256</h3>
                <p className="sub">Dihitung sepenuhnya di peramban melalui Web Crypto API. Berkas bukti sensitif tidak pernah meninggalkan perangkat pelapor.</p>
              </article>
              <article className="bento-card tinted">
                <span className="layer-num">T1 · Standar Lampiran Publik</span>
                <h3>Manifes JSON &amp; Laporan PDF</h3>
                <p className="sub">Menyusun dokumen pra-forensik bernomor referensi lengkap beserta panduan verifikasi independen bagi petugas penerima laporan.</p>
              </article>
              <article className="bento-card">
                <span className="layer-num">T2 · Verifikasi Independen</span>
                <h3>Segel Waktu OpenTimestamps</h3>
                <p className="sub">Hanya hash yang disegel ke jaringan Bitcoin. Keutuhan berkas tetap dapat dibuktikan bahkan tanpa server Amora.</p>
              </article>
            </div>
          </div>
        )}

        {/* SLIDE 3: MODUL PERLINDUNGAN & 3 PERAN TERPADU */}
        {active === 3 && (
          <div className="container deck-centered">
            <div className="sec-head deck-head-center">
              <span className="kicker">Ruang Kerja Adaptif 3 Peran</span>
              <h2>Fitur lengkap yang <em>menyesuaikan</em> peran Anda</h2>
              <p>Pelapor, Pendamping Hukum/LBH, dan Penyidik Siber otomatis melihat menu sidebar yang paling relevan.</p>
            </div>
            <div className="bento-grid">
              <article className="bento-card tinted bento-span-4">
                <div>
                  <span className="kicker">01 · Jalur Takedown</span>
                  <h3>Pelacak penghapusan konten real-time</h3>
                  <p className="sub">Menelusuri formulir NCII aktif &amp; kanal publik RI ke dalam checklist progres interaktif.</p>
                </div>
                <div className="mini-preview">
                  <div className="mini-check done"><span>1. Kunci hash di Brankas</span><span>Selesai</span></div>
                  <div className="mini-check"><span>2. Ajukan tiket Komdigi / SAPA 129</span><span>Siap</span></div>
                </div>
              </article>

              <article className="bento-card bento-span-4">
                <div>
                  <span className="kicker">02 · Respon Darurat</span>
                  <h3>Pendampingan saat diteror</h3>
                  <p className="sub">Memetakan taktik pemerasan, rujukan pasal UU TPKS, dan 3 draf balasan pengulur waktu.</p>
                </div>
                <div className="mini-preview">
                  <div className="mini-check"><strong>Rujukan Delik</strong><span className="tag">UU TPKS Ps. 14</span></div>
                  <div className="mini-check"><span>Deteksi jalur darurat otomatis</span></div>
                </div>
              </article>

              <article className="bento-card bento-span-4">
                <div>
                  <span className="kicker">03 · Audit &amp; Simulasi</span>
                  <h3>Merkle root &amp; uji sidang</h3>
                  <p className="sub">Audit kronologi tanpa mengirim isi berkas serta skor kesiapan pembuktian sidang.</p>
                </div>
                <div className="mini-term">
                  <span>$ merkle_audit --no-pii</span><br />
                  root: 9f4c8a...d21e [verified]<br />
                  kesiapan: 84% · 1 tambalan
                </div>
              </article>
            </div>
          </div>
        )}

        {/* SLIDE 4: FULL-BLEED SEAMLESS MASUK & DAFTAR AKUN */}
        {active === 4 && (
          <AuthPanel
            initialMode={authMode}
            embedded
            onBackToTop={() => goTo(0)}
          />
        )}
      </div>

      {/* Bottom Scroll / Next Cue */}
      {active < total - 1 && (
        <button
          type="button"
          className="deck-scroll-cue"
          onClick={() => goTo(active + 1)}
          aria-label="Lanjut ke slide berikutnya"
        >
          <span>SCROLL / LANJUT</span>
          <span className="deck-chevron" aria-hidden="true">⌄</span>
        </button>
      )}

      {/* Right-Side Vertical Chapter Dot Navigator (Konsep Terang-main) */}
      <nav className="deck-dots" aria-label="Navigasi slide presentasi">
        {SLIDES.map((s, idx) => (
          <button
            key={s.label}
            type="button"
            className={`deck-dot ${active === idx ? 'active' : ''}`}
            onClick={() => goTo(idx)}
            title={`${idx + 1}. ${s.label}`}
            aria-label={`Buka slide ${idx + 1}: ${s.label}`}
          />
        ))}
      </nav>
    </div>
  )
}
