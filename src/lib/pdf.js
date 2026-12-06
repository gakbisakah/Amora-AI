import { jsPDF } from 'jspdf'

export function buildReport(rec) {
  const d = new jsPDF({ unit: 'mm', format: 'a4' })
  const docRef = `AMR-${rec.sha256.slice(0, 8).toUpperCase()}-${new Date(rec.captured_at).getFullYear()}`

  // Header pita atas
  d.setFillColor(15, 23, 42)
  d.rect(0, 0, 210, 31, 'F')

  d.setTextColor(248, 247, 244)
  d.setFont('helvetica', 'bold')
  d.setFontSize(15)
  d.text('AMORA AI — DOKUMEN INTEGRITAS BUKTI PRA-FORENSIK', 15, 14)

  d.setFont('helvetica', 'normal')
  d.setFontSize(9)
  d.setTextColor(153, 213, 207)
  d.text('Lampiran Kesiapan Pelaporan Layanan Publik (UPTD PPA / SAPA 129 · Komdigi · LBH · Unit Siber Polri)', 15, 21)
  d.text(`No. Referensi: ${docRef}  |  Dicetak: ${new Date().toLocaleString('id-ID')}`, 15, 26.5)

  d.setTextColor(15, 23, 42)
  let y = 41

  const section = (title) => {
    d.setFillColor(235, 244, 243)
    d.rect(15, y - 4.5, 180, 7, 'F')
    d.setFont('helvetica', 'bold')
    d.setFontSize(9.5)
    d.setTextColor(15, 92, 92)
    d.text(title, 17, y)
    d.setTextColor(15, 23, 42)
    y += 7
  }

  const field = (label, val, mono = false) => {
    d.setFont('helvetica', 'bold')
    d.setFontSize(9)
    d.text(label, 15, y)
    d.setFont(mono ? 'courier' : 'helvetica', 'normal')
    d.setFontSize(mono ? 8.5 : 9)
    const lines = d.splitTextToSize(String(val || '-'), 180)
    d.text(lines, 15, y + 4.5)
    y += 6.5 + lines.length * 4.2
  }

  section('I. IDENTITAS METADATA BERKAS BUKTI')
  field('Nama Berkas Tercatat', rec.name)
  field('Ukuran & Tipe MIME', `${rec.size} bytes (${(rec.size / 1024).toFixed(2)} KB)  ·  ${rec.mime || 'application/octet-stream'}`)
  field('Waktu Pengamanan Lokal (ISO 8601)', `${rec.captured_at}  (${new Date(rec.captured_at).toLocaleString('id-ID')})`)

  y += 2
  section('II. SIDIK JARI KRIPTOGRAFIS & AKUNTABILITAS BARANG BUKTI')
  field('Digest SHA-256 (Web Crypto API — 100% Lokal di Perangkat)', rec.sha256, true)
  field('Tanda Tangan Digital ECDSA P-256 (Base64)', rec.signature, true)
  field(
    'Status Segel Waktu Terbuka (OpenTimestamps Bitcoin)',
    rec.ots
      ? 'TERSEGEL (.ots tersedia) — Dapat diverifikasi independen tanpa bergantung pada server Amora AI.'
      : 'LOKAL — Disarankan menjalankan penyegelan OpenTimestamps di Brankas Bukti untuk penguatan ekstra.'
  )

  y += 2
  section('III. PANDUAN VERIFIKASI BAGI PETUGAS LAYANAN PUBLIK / PENYIDIK (SDG 16)')
  d.setFont('helvetica', 'normal')
  d.setFontSize(8.8)
  const guide = d.splitTextToSize(
    '1. Berkas bukti asli TIDAK PERNAH diunggah ke server Amora AI demi melindungi privasi korban sesuai prinsip pelindungan data pribadi.\n' +
      '2. Petugas penerima laporan (SPKT/Unit Siber Polri, UPTD PPA, Komdigi, atau Pendamping LBH) dapat memverifikasi keaslian dan keutuhan berkas kapan saja dengan mencocokkan berkas asli dan berkas .manifest.json pada menu Verifikator Integritas atau menggunakan perintah standar sha256sum.\n' +
      '3. Apabila satu bit saja pada berkas berubah sejak waktu pengamanan di atas, nilai SHA-256 tidak akan cocok sehingga menjamin transparansi dan mencegah manipulasi barang bukti.',
    180
  )
  d.text(guide, 15, y)
  y += guide.length * 4.3 + 5

  // Catatan hukum bawah
  d.setDrawColor(210, 214, 220)
  d.line(15, y, 195, y)
  y += 5
  d.setFontSize(7.8)
  d.setTextColor(90, 100, 115)
  const legal = d.splitTextToSize(
    'Pernyataan Batasan Pra-Forensik: Dokumen ini dihasilkan secara otomatis di perangkat pelapor melalui Amora AI sebagai instrumen kesiapan bukti awal (pre-forensic readiness) mendukung UU No. 12 Tahun 2022 tentang TPKS & UU ITE, serta efisiensi pelayanan publik (SDG 16). Dokumen ini bukan pengganti Berita Acara Pemeriksaan Laboratorium Forensik Digital resmi Kepolisian Negara Republik Indonesia.',
    180
  )
  d.text(legal, 15, y)

  d.save(`laporan-praforensik-${rec.sha256.slice(0, 8)}.pdf`)
}
