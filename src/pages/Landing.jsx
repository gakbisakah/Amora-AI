import '../landing-legacy.css'
import { useCallback, useEffect, useRef, useState } from 'react'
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
  const [returningTop, setReturningTop] = useState(false)
  const [authMode, setAuthMode] = useState('login')
  const [h, setH] = useState(null)
  const [copied, setCopied] = useState(false)

  const wheelLock = useRef(false)
  const touchStart = useRef(null)
  const stageRef = useRef(null)
  const total = SLIDES.length

  const goTo = useCallback(
    (idx, fromTopBtn = false) => {
      setReturningTop(Boolean(fromTopBtn))
      setActive(Math.max(0, Math.min(total - 1, idx)))
    },
    [total]
  )

  const openAuthSlide = (mode) => {
    setAuthMode(mode)
    goTo(total - 1)
  }

  useEffect(() => {
    if (stageRef.current) {
      stageRef.current.scrollTop = 0
    }
  }, [active])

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
    const el = stageRef.current
    if (el) {
      const canScrollDown = el.scrollTop + el.clientHeight < el.scrollHeight - 4
      const canScrollUp = el.scrollTop > 4
      if ((e.deltaY > 0 && canScrollDown) || (e.deltaY < 0 && canScrollUp)) return
    }
    wheelLock.current = true
    goTo(active + (e.deltaY > 0 ? 1 : -1))
    setTimeout(() => { wheelLock.current = false }, 720)
  }

  const onTouchStart = (e) => {
    const el = stageRef.current
    const atTop = !el || el.scrollTop <= 6
    const atBottom = !el || el.scrollTop + el.clientHeight >= el.scrollHeight - 6
    touchStart.current = {
      y: e.touches[0]?.clientY ?? null,
      atTop,
      atBottom,
    }
  }

  const onTouchEnd = (e) => {
    const start = touchStart.current
    touchStart.current = null
    if (!start || start.y === null) return
    const endY = e.changedTouches[0]?.clientY ?? start.y
    const dy = start.y - endY
    if (Math.abs(dy) < 60) return
    const el = stageRef.current
    const nowAtTop = !el || el.scrollTop <= 6
    const nowAtBottom = !el || el.scrollTop + el.clientHeight >= el.scrollHeight - 6
    if (dy > 0 && start.atBottom && nowAtBottom) {
      goTo(active + 1)
    } else if (dy < 0 && start.atTop && nowAtTop) {
      goTo(active - 1)
    }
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
      {/* Active Slide Stage (Animasi aktif di Desktop & Android) */}
      <div
        ref={stageRef}
        key={`${active}-${returningTop ? 'top' : 'nav'}`}
        className={`deck-stage ${returningTop && active === 0 ? 'slide-return-top' : SLIDES[active].anim} ${active === total - 1 ? 'full-bleed' : ''}`}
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
                  Amora AI menyegel tangkapan layar, video, dan percakapan ancaman secara kriptografis langsung di perangkat Anda, menelusuri kanal takedown resmi secara real-time, lalu merapikan lampiran pelaporan untuk UPTD PPA, Komdigi, LBH, dan Unit Siber Polri.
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
                    <p>Pilih atau seret satu berkas untuk melihat bagaimana integritasnya dikunci secara lokal.</p>
                  </div>
                  <Dropzone
                    multiple={false}
                    label="Pilih atau letakkan satu berkas bukti di sini"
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
              <h2>Mengapa <em>Amora AI</em> dibutuhkan warga &amp; petugas?</h2>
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
                  <span className="kicker kicker-light">Solusi Pra-Forensik Amora AI</span>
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
                <p className="sub">Hanya hash yang disegel ke jaringan Bitcoin. Keutuhan berkas tetap dapat dibuktikan bahkan tanpa server Amora AI.</p>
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
              <p>Pelapor, Pendamping Hukum/LBH, dan Penyidik Siber otomatis melihat menu navigasi yang paling relevan.</p>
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
            onBackToTop={() => goTo(0, true)}
          />
        )}
      </div>

      {/* Desktop Bottom Scroll / Next Cue */}
      {active < total - 1 ? (
        <button
          type="button"
          className="deck-scroll-cue"
          onClick={() => goTo(active + 1)}
          aria-label="SCROLL / LANJUT ke slide berikutnya"
        >
          <span>SCROLL / LANJUT</span>
          <span className="deck-chevron" aria-hidden="true">⌄</span>
        </button>
      ) : (
        <button
          type="button"
          className="deck-back-top"
          onClick={() => goTo(0, true)}
          title="Kembali ke slide pertama"
          aria-label="Kembali ke slide pertama"
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M12 19V5" />
            <path d="m5 12 7-7 7 7" />
          </svg>
        </button>
      )}

      {/* Desktop Right-Side Vertical Chapter Dot Navigator */}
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

      {/* Mobile-only Bottom Slide Controls */}
      <nav className="deck-mobile-controls" aria-label="Navigasi slide Android">
        <button
          type="button"
          className="deck-mobile-nav-btn"
          disabled={active === 0}
          onClick={() => goTo(active - 1)}
        >
          ← Sebelumnya
        </button>
        <div className="deck-mobile-dots" aria-hidden="false">
          {SLIDES.map((s, idx) => (
            <button
              key={s.label}
              type="button"
              className={`deck-mobile-dot ${active === idx ? 'active' : ''}`}
              onClick={() => goTo(idx)}
              aria-label={`Buka slide ${idx + 1}: ${s.label}`}
            />
          ))}
        </div>
        {active < total - 1 ? (
          <button
            type="button"
            className="deck-mobile-nav-btn primary"
            onClick={() => goTo(active + 1)}
          >
            Lanjut →
          </button>
        ) : (
          <button
            type="button"
            className="deck-mobile-nav-btn primary"
            onClick={() => goTo(0, true)}
          >
            ↑ Awal
          </button>
        )}
      </nav>
    </div>
  )
}