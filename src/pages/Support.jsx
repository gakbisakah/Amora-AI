import { PhoneCall, ExternalLink, ShieldAlert } from 'lucide-react'
import config from '../../config.json'
import PublicLayout from '../components/PublicLayout.jsx'

const RESOURCE_GROUPS = [
  {
    group: 'Darurat',
    tone: 'bad',
    items: [
      {
        name: 'Kepolisian RI — Call Center 110',
        contact: 'Telepon Darurat 110 (24 Jam)',
        url: config.publicChannels.patroliSiber,
        desc: 'Hubungi segera apabila Anda menghadapi ancaman fisik langsung, pemerasan aktif, atau bahaya mendesak.',
      },
      {
        name: 'SAPA 129 — KemenPPPA / UPTD PPA',
        contact: 'Telepon 129 · WhatsApp 08111-129-129',
        url: config.publicChannels.sapa129,
        desc: 'Layanan resmi pemerintah untuk pengaduan cepat, rujukan rumah aman, serta pendampingan korban kekerasan berbasis gender.',
      },
    ],
  },
  {
    group: 'Pendampingan Korban',
    tone: 'good',
    items: [
      {
        name: 'LPSK (Lembaga Perlindungan Saksi dan Korban)',
        contact: 'Call Center 148 · lpsk.go.id',
        url: config.publicChannels.lpsk,
        desc: 'Permohonan perlindungan fisik, prosedural, dan bantuan rehabilitasi psikologis selama proses hukum berlangsung.',
      },
      {
        name: 'Komnas Perempuan',
        contact: 'komnasperempuan.go.id',
        url: config.publicChannels.komnasPerempuan,
        desc: 'Informasi pengaduan, rujukan lembaga layanan korban kekerasan terhadap perempuan, dan panduan pemulihan.',
      },
    ],
  },
  {
    group: 'Pelaporan Konten',
    tone: 'info',
    items: [
      {
        name: 'Aduan Konten Komdigi RI',
        contact: 'Portal aduankonten.id',
        url: config.publicChannels.komdigi,
        desc: 'Portal resmi Kementerian Komunikasi dan Digital RI untuk melaporkan tautan/situs penyebar konten intim tanpa izin.',
      },
      {
        name: 'StopNCII.org',
        contact: 'stopncii.org',
        url: config.publicChannels.stopNcii,
        desc: 'Layanan gratis berbasis hash lokal perangkat untuk membantu mencegah penyebaran ulang gambar/video intim di platform mitra.',
      },
    ],
  },
  {
    group: 'Bantuan Hukum',
    tone: 'neutral',
    items: [
      {
        name: 'LBH APIK Indonesia',
        contact: 'lbhapik.or.id',
        url: config.publicChannels.lbhApik,
        desc: 'Pendampingan dan konsultasi hukum gratis bagi korban kekerasan berbasis gender dan KBGO.',
      },
      {
        name: 'Direktorat Tindak Pidana Siber Polri (Patroli Siber)',
        contact: 'patrolisiber.id',
        url: config.publicChannels.patroliSiber,
        desc: 'Informasi resmi pelaporan tindak pidana siber ke SPKT Polres/Polda atau Bareskrim Polri.',
      },
    ],
  },
  {
    group: 'Keamanan Digital',
    tone: 'warn',
    items: [
      {
        name: 'SAFEnet (Southeast Asia Freedom of Expression Network)',
        contact: 'safenet.or.id',
        url: config.publicChannels.safenet,
        desc: 'Panduan keamanan digital, pemulihan akun, dan informasi penanganan kekerasan berbasis gender online (KBGO).',
      },
    ],
  },
]

export default function Support({ isPublic = false }) {
  const content = (
    <>
      <div className="page-head">
        <div>
          <span className="kicker">Direktori Layanan Resmi &amp; Independen</span>
          <h1>Bantuan &amp; Dukungan Darurat</h1>
          <p className="sub">
            Jika Anda berada dalam situasi terancam atau membutuhkan pendampingan segera, hubungi layanan resmi di bawah ini. Amora AI adalah platform dukungan independen dan bukan pengganti layanan darurat atau penegak hukum resmi.
          </p>
        </div>
      </div>

      {/* Panel Darurat Menonjol */}
      <section className="emergency-banner" role="region" aria-label="Bantuan darurat segera">
        <div className="emergency-banner-head">
          <PhoneCall size={20} aria-hidden="true" />
          <h2>Butuh Bantuan Darurat Sekarang?</h2>
        </div>
        <p>
          Hubungi <strong>Polri 110</strong> untuk bahaya fisik segera atau <strong>SAPA 129</strong> (telepon 129 / WhatsApp 08111-129-129) untuk pendampingan gratis KemenPPPA / UPTD PPA.
        </p>
        <div className="notice-warn" style={{ marginTop: '0.75rem' }}>
          <ShieldAlert size={16} aria-hidden="true" className="notice-icon" />
          <div>
            <strong>Langkah aman pertama:</strong> Jangan kirim uang atau konten tambahan kepada pelaku. Amankan tangkapan layar dan URL profil di Brankas Bukti. Tekan <strong>Keluar Cepat</strong> (atau <code>Esc</code> 2x) bila lingkungan sekitar tidak aman.
          </div>
        </div>
      </section>

      {/* Kelompok Layanan Resmi */}
      {RESOURCE_GROUPS.map((section) => (
        <section key={section.group} style={{ marginTop: '1.5rem' }}>
          <h2>{section.group}</h2>
          <div className="grid2">
            {section.items.map((item) => (
              <article key={item.name} className="card">
                <span className={`status-pill ${section.tone}`}>{section.group}</span>
                <h3 style={{ marginTop: '0.5rem' }}>{item.name}</h3>
                <p><strong>{item.contact}</strong></p>
                <p className="sub">{item.desc}</p>
                <a
                  href={item.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="ext-link"
                >
                  Kunjungi Situs Resmi <ExternalLink size={13} aria-hidden="true" />
                </a>
              </article>
            ))}
          </div>
        </section>
      ))}
    </>
  )

  if (!isPublic) return content
  return <PublicLayout>{content}</PublicLayout>
}
