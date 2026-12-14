import '../landing-legacy.css'
import { useCallback, useEffect, useRef, useState } from 'react'
import {
  AlertTriangle,
  ArrowRight,
  Building2,
  ClipboardCheck,
  Clock,
  FileCheck2,
  FileImage,
  Fingerprint,
  Lock,
  Scale,
  SearchCheck,
  Shield,
  ShieldCheck,
  XCircle,
} from 'lucide-react'
import Dropzone from '../components/Dropzone.jsx'
import { sha256File } from '../lib/crypto.js'
import { AuthPanel } from './Auth.jsx'

const SLIDES = [
  { label: 'Sambutan & Uji Hash', anim: 'slide-editorial-in' },
  { label: 'Tantangan & Solusi', anim: 'slide-editorial-in' },
  { label: 'Arsitektur Preservasi', anim: 'slide-editorial-in' },
  { label: 'Ruang Kerja 4 Peran', anim: 'slide-editorial-in' },
  { label: 'Masuk & Daftar Akun', anim: 'slide-inset-reveal' },
]

const ROLE_CARDS = [
  {
    key: 'korban',
    badge: '01 · Korban',
    title: 'Pelapor / Korban',
    Icon: Shield,
    responsibility: 'Menyegel bukti lokal di perangkat, menyusun kronologi, dan membagikan paket kasus terenkripsi E2EE.',
    modules: ['Brankas Bukti', 'Kasus Saya (E2EE)', 'Takedown & Pelaporan', 'Rujukan Hukum'],
  },
  {
    key: 'pendamping',
    badge: '02 · Pendamping',
    title: 'Pendamping Hukum / LBH',
    Icon: Scale,
    responsibility: 'Menerima paket kasus masuk yang dibagikan korban, memverifikasi keutuhan berkas, dan mendampingi pelaporan.',
    modules: ['Kasus Masuk', 'Verifikator 4 Lapisan', 'Takedown & Pelaporan', 'Rujukan Hukum'],
  },
  {
    key: 'penyidik',
    badge: '03 · Penyidik',
    title: 'Petugas / Penyidik Siber',
    Icon: SearchCheck,
    responsibility: 'Menguji 4 lapisan integritas kriptografi bukti dan meninjau jejak rantai custody append-only.',
    modules: ['Kasus Masuk', 'Verifikator 4 Lapisan', 'Rantai Custody', 'Rujukan Hukum'],
  },
  {
    key: 'admin',
    badge: '04 · Admin',
    title: 'Administrator Lembaga',
    Icon: Building2,
    responsibility: 'Menerbitkan dan mencabut kode undangan sekali pakai bagi Pendamping Hukum dan Penyidik Siber resmi.',
    modules: ['Undangan Lembaga', 'Verifikator 4 Lapisan', 'Rujukan Hukum', 'Keamanan & Privasi'],
  },
]

function useTilt() {
  const raf = useRef(0)
  return {
    onMouseMove: (e) => {
      const el = e.currentTarget
      cancelAnimationFrame(raf.current)
      raf.current = requestAnimationFrame(() => {
        const r = el.getBoundingClientRect()
        const x = (e.clientX - r.left) / r.width - 0.5
        const y = (e.clientY - r.top) / r.height - 0.5
        el.style.setProperty('--rx', `${(-y * 7).toFixed(2)}deg`)
        el.style.setProperty('--ry', `${(x * 9).toFixed(2)}deg`)
      })
    },
    onMouseLeave: (e) => {
      e.currentTarget.style.setProperty('--rx', '0deg')
      e.currentTarget.style.setProperty('--ry', '0deg')
    },
  }
}

function DecodeHash({ value }) {
  const [txt, setTxt] = useState(value)
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setTxt(value)
      return
    }
    const chars = '0123456789abcdef'
    let n = 0
    const id = setInterval(() => {
      n += 2
      setTxt(
        value
          .split('')
          .map((c, i) => (i < n ? c : chars[Math.floor(Math.random() * 16)]))
          .join('')
      )
      if (n >= value.length) clearInterval(id)
    }, 22)
    return () => clearInterval(id)
  }, [value])
  return <code>{txt}</code>
}

export default function Landing() {
  const [active, setActive] = useState(0)
  const [dir, setDir] = useState(1)
  const [leaving, setLeaving] = useState(false)
  const [returningTop, setReturningTop] = useState(false)
  const [authMode, setAuthMode] = useState('login')
  const [h, setH] = useState(null)
  const [copied, setCopied] = useState(false)

  const wheelLock = useRef(false)
  const touchStart = useRef(null)
  const stageRef = useRef(null)
  const switching = useRef(false)
  const tilt = useTilt()
  const total = SLIDES.length

  const goTo = useCallback(
    (idx, fromTopBtn = false) => {
      const next = Math.max(0, Math.min(total - 1, idx))
      if (next === active || switching.current) return
      switching.current = true
      setDir(next > active ? 1 : -1)
      setReturningTop(Boolean(fromTopBtn))
      setLeaving(true)
      setTimeout(() => {
        setActive(next)
        setLeaving(false)
        switching.current = false
      }, 280)
    },
    [active, total]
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
      style={{ '--s': active }}
      onWheel={onWheel}
      onTouchStart={onTouchStart}
      onTouchEnd={onTouchEnd}
    >
      <div className="deck-aurora" aria-hidden="true">
        <i />
        <i />
        <i />
      </div>

      {/* Active Slide Stage (Animasi aktif di Desktop & Android) */}
      <div
        ref={stageRef}
        key={`${active}-${returningTop ? 'top' : 'nav'}`}
        className={`deck-stage ${leaving ? 'is-leaving' : 'is-entering'} ${dir > 0 ? 'dir-next' : 'dir-prev'} ${active === total - 1 ? 'full-bleed slide-inset-reveal' : ''}`}
      >
        {/* SLIDE 0: HERO & UJI HASH LOKAL */}
        {active === 0 && (
          <div className="container">
            <div className="hero deck-hero">
              <div>
                <div className="live-pill" data-reveal style={{ '--i': 0 }}>
                  <span className="live-dot" aria-hidden="true" />
                  <span>100% Lokal di Peramban · Nol Unggahan Berkas</span>
                </div>
                <h1 data-reveal style={{ '--i': 1 }}>
                  Jembatan bukti digital yang <em>utuh</em> antara warga dan layanan hukum.
                </h1>
                <p className="lead" data-reveal style={{ '--i': 2 }}>
                  Amora AI menyegel tangkapan layar, video, dan percakapan ancaman secara kriptografis langsung di perangkat Anda, menyusun paket kasus terenkripsi E2EE, serta menyediakan panduan pelaporan terstruktur untuk UPTD PPA, Komdigi, LBH, dan Unit Siber Polri.
                </p>
                <div className="row" data-reveal style={{ '--i': 3 }}>
                  <button type="button" onClick={() => openAuthSlide('login')} className="btn lg">
                    Masuk Akun →
                  </button>
                  <button type="button" onClick={() => openAuthSlide('register')} className="ghost lg">
                    Daftar Akun Baru
                  </button>
                </div>
                <div className="trust-strip" data-reveal style={{ '--i': 4 }}>
                  <span>SHA-256 &amp; ECDSA P-256</span>
                  <span>Segel Waktu OpenTimestamps</span>
                  <span>Verifikator Terbuka Anti-Manipulasi</span>
                </div>
              </div>

              <div className="live-window tilt" data-reveal style={{ '--i': 3 }} {...tilt}>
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
                      <DecodeHash value={h.hash} />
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
            <div className="sec-head deck-head-center" data-reveal style={{ '--i': 0 }}>
              <span className="kicker">Tantangan &amp; Solusi Layanan Publik</span>
              <h2>Mengapa <em>Amora AI</em> dibutuhkan warga &amp; petugas?</h2>
              <p>Perbandingan konkret antara alur pelaporan konvensional yang rentan rusak dengan alur preservasi pra-forensik Amora AI.</p>
            </div>
            <div className="deck-compare">
              <article className="bento-card ed-compare-card" data-reveal style={{ '--i': 1 }}>
                <div className="ed-compare-left">
                  <span className="kicker">Hambatan Pelaporan Klasik</span>
                  <h3>Bukti mudah terkompresi sebelum sempat diperiksa</h3>
                  <div className="ed-doc-flow problem" aria-label="Ilustrasi alur masalah bukti digital">
                    <div className="ed-doc-node">
                      <FileImage size={15} aria-hidden="true" />
                      <span>Tangkapan Layar</span>
                    </div>
                    <ArrowRight size={14} className="ed-doc-arrow" aria-hidden="true" />
                    <div className="ed-doc-node warn">
                      <AlertTriangle size={15} aria-hidden="true" />
                      <span>Kompresi Chat</span>
                    </div>
                    <ArrowRight size={14} className="ed-doc-arrow" aria-hidden="true" />
                    <div className="ed-doc-node fail">
                      <XCircle size={15} aria-hidden="true" />
                      <span>Sulit Dibuktikan</span>
                    </div>
                  </div>
                </div>
                <div className="ed-compare-right">
                  <ul className="deck-list">
                    <li>Tangkapan layar terkompresi saat dikirim ulang sehingga hash dan metadata aslinya hilang.</li>
                    <li>Pelaku menghapus akun atau menarik pesan sebelum URL profil permanen sempat dicatat.</li>
                    <li>Pelapor harus mengulang kronologi di banyak lembaga tanpa daftar periksa kanal resmi.</li>
                  </ul>
                </div>
              </article>

              <article className="bento-card dark ed-compare-card" data-reveal style={{ '--i': 2 }}>
                <div className="ed-compare-left">
                  <span className="kicker kicker-light">Solusi Pra-Forensik Amora AI</span>
                  <h3>Alur preservasi terstandar &amp; siap diverifikasi</h3>
                  <div className="ed-doc-flow solution" aria-label="Ilustrasi alur solusi Amora AI">
                    <div className="ed-doc-node dark-node">
                      <Fingerprint size={15} aria-hidden="true" />
                      <span>Segel Lokal</span>
                    </div>
                    <ArrowRight size={14} className="ed-doc-arrow light" aria-hidden="true" />
                    <div className="ed-doc-node dark-node">
                      <FileCheck2 size={15} aria-hidden="true" />
                      <span>Manifes &amp; PDF</span>
                    </div>
                    <ArrowRight size={14} className="ed-doc-arrow light" aria-hidden="true" />
                    <div className="ed-doc-node dark-node accent">
                      <ClipboardCheck size={15} aria-hidden="true" />
                      <span>Pelacak Kanal</span>
                    </div>
                  </div>
                </div>
                <div className="ed-compare-right">
                  <ul className="deck-list light">
                    <li>Sidik jari SHA-256 &amp; tanda tangan ECDSA P-256 dibuat langsung di perangkat tanpa unggah berkas.</li>
                    <li>Laporan PDF &amp; Manifes JSON memudahkan pendamping dan penyidik memverifikasi keutuhan bukti.</li>
                    <li>Daftar periksa &amp; pelacak status pelaporan mandiri ke kanal layanan publik resmi RI.</li>
                  </ul>
                  <div className="agency-chips">
                    <span className="agency-chip">UPTD PPA / SAPA 129</span>
                    <span className="agency-chip">Aduan Konten Komdigi</span>
                    <span className="agency-chip">Unit Siber Polri</span>
                    <span className="agency-chip">LBH</span>
                    <span className="agency-chip">StopNCII.org</span>
                  </div>
                </div>
              </article>
            </div>
          </div>
        )}

        {/* SLIDE 2: ARSITEKTUR PRESERVASI T0 -> T1 -> T2 */}
        {active === 2 && (
          <div className="container deck-centered">
            <div className="sec-head deck-head-center" data-reveal style={{ '--i': 0 }}>
              <span className="kicker">Arsitektur Preservasi Bukti</span>
              <h2>Tiga tahap <em>preservasi</em> yang saling terhubung</h2>
              <p>Dari penyegelan lokal hingga verifikasi independen, setiap tahap menghasilkan keluaran matematis yang dapat diperiksa ulang.</p>
            </div>

            <div className="ed-pipeline" role="list" aria-label="Alur tiga tahap preservasi bukti">
              <article className="bento-card ed-stage-card" role="listitem" data-reveal style={{ '--i': 1 }}>
                <div className="ed-stage-top">
                  <span className="ed-stage-pill">T0 · Lokal di Perangkat</span>
                  <Fingerprint size={18} className="ed-stage-icon" aria-hidden="true" />
                </div>
                <h3>Sidik Jari SHA-256 &amp; ECDSA P-256</h3>
                <div className="ed-schematic">
                  <span>Berkas asli</span>
                  <ArrowRight size={13} aria-hidden="true" />
                  <code>Web Crypto API</code>
                </div>
                <p className="sub">Hash dan tanda tangan kunci non-extractable dihitung sepenuhnya di peramban. Berkas sensitif tidak pernah diunggah.</p>
              </article>

              <div className="ed-pipeline-conn" aria-hidden="true">
                <span className="ed-conn-line" />
                <ArrowRight size={16} />
              </div>

              <article className="bento-card tinted ed-stage-card" role="listitem" data-reveal style={{ '--i': 2 }}>
                <div className="ed-stage-top">
                  <span className="ed-stage-pill">T1 · Paket &amp; Enkripsi E2EE</span>
                  <Lock size={18} className="ed-stage-icon" aria-hidden="true" />
                </div>
                <h3>Manifes JSON, PDF &amp; Berbagi E2EE</h3>
                <div className="ed-schematic">
                  <code>AES-256-GCM</code>
                  <ArrowRight size={13} aria-hidden="true" />
                  <span>Tautan #k=...</span>
                </div>
                <p className="sub">Menyusun dokumen pra-forensik dan paket kasus terenkripsi dengan kunci dekripsi hanya pada fragmen tautan.</p>
              </article>

              <div className="ed-pipeline-conn" aria-hidden="true">
                <span className="ed-conn-line" />
                <ArrowRight size={16} />
              </div>

              <article className="bento-card ed-stage-card" role="listitem" data-reveal style={{ '--i': 3 }}>
                <div className="ed-stage-top">
                  <span className="ed-stage-pill">T2 · Verifikasi Independen</span>
                  <Clock size={18} className="ed-stage-icon" aria-hidden="true" />
                </div>
                <h3>OpenTimestamps &amp; Uji 4 Lapisan</h3>
                <div className="ed-schematic">
                  <code>Hash saja</code>
                  <ArrowRight size={13} aria-hidden="true" />
                  <span>Bukti .ots</span>
                </div>
                <p className="sub">Hanya hash yang dicatat ke jaringan Bitcoin. Keutuhan berkas dapat diverifikasi publik tanpa perlu login.</p>
              </article>
            </div>

            <div className="ed-pipeline-foot" data-reveal style={{ '--i': 4 }}>
              <ShieldCheck size={15} aria-hidden="true" />
              <span>Jaminan arsitektur: berkas mentah tetap 100% di perangkat pelapor · hanya metadata hash &amp; paket terenkripsi yang dibagikan.</span>
            </div>
          </div>
        )}

        {/* SLIDE 3: RUANG KERJA ADAPTIF 4 PERAN */}
        {active === 3 && (
          <div className="container deck-centered">
            <div className="sec-head deck-head-center" data-reveal style={{ '--i': 0 }}>
              <span className="kicker">Ruang Kerja Adaptif 4 Peran</span>
              <h2>Empat peran dengan tanggung jawab yang <em>terpisah jelas</em></h2>
              <p>Kontrol akses berbasis peran (RBAC) memastikan setiap pihak hanya melihat menu dan data yang sesuai kewenangannya.</p>
            </div>

            <div className="ed-roles-grid">
              {ROLE_CARDS.map((r, idx) => {
                const RoleIcon = r.Icon
                return (
                  <article
                    key={r.key}
                    className={`bento-card ed-role-card tone-${r.key}`}
                    data-reveal
                    style={{ '--i': idx }}
                    onMouseMove={(e) => {
                      const rect = e.currentTarget.getBoundingClientRect()
                      e.currentTarget.style.setProperty('--mx', `${e.clientX - rect.left}px`)
                      e.currentTarget.style.setProperty('--my', `${e.clientY - rect.top}px`)
                    }}
                  >
                    <div className="ed-role-head">
                      <span className="ed-role-badge">{r.badge}</span>
                      <span className="ed-role-icon-box" aria-hidden="true">
                        <RoleIcon size={17} />
                      </span>
                    </div>
                    <div>
                      <h3>{r.title}</h3>
                      <p className="sub">{r.responsibility}</p>
                    </div>
                    <div className="ed-role-modules" aria-label={`Modul aktif ${r.title}`}>
                      {r.modules.map((m) => (
                        <span key={m} className="ed-module-chip">{m}</span>
                      ))}
                    </div>
                  </article>
                )
              })}
            </div>

            <div className="ed-pipeline-foot" data-reveal style={{ '--i': 4 }}>
              <Lock size={15} aria-hidden="true" />
              <span>Pendaftaran publik otomatis berstatus Pelapor/Korban · Peran Pendamping &amp; Penyidik memerlukan kode undangan lembaga sekali pakai.</span>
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
            data-label={s.label}
            onClick={() => goTo(idx)}
            title={`${idx + 1}. ${s.label}`}
            aria-label={`Buka slide ${idx + 1}: ${s.label}`}
          />
        ))}
      </nav>
    </div>
  )
}