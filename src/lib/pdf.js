import { jsPDF } from 'jspdf'

export function buildReport(rec) {
  const d = new jsPDF({ unit: 'mm', format: 'a4' })
  const docRef = `AMR-${rec.sha256.slice(0, 8).toUpperCase()}-${new Date(rec.captured_at).getFullYear()}`
  const fp = rec.signer_fingerprint || rec.manifest?.signer?.fingerprint || '-'

  // Header Navy (#17324D)
  d.setFillColor(23, 50, 77)
  d.rect(0, 0, 210, 31, 'F')

  d.setTextColor(255, 255, 255)
  d.setFont('helvetica', 'bold')
  d.setFontSize(14.5)
  d.text('AMORA AI — LAPORAN INTEGRITAS BUKTI PRA-FORENSIK', 15, 13.5)

  d.setFont('helvetica', 'normal')
  d.setFontSize(8.8)
  d.setTextColor(230, 244, 241)
  d.text('Dokumen Preservasi Bukti Digital Independen · Referensi Pelaporan (UPTD PPA / SAPA 129 · Komdigi · LBH · Polri)', 15, 20.5)
  d.text(`No. Referensi: ${docRef}  |  Dicetak: ${new Date().toLocaleString('id-ID')}`, 15, 26.2)

  d.setTextColor(15, 23, 42)
  let y = 41

  const section = (title) => {
    d.setFillColor(230, 244, 241)
    d.rect(15, y - 4.5, 180, 7, 'F')
    d.setFont('helvetica', 'bold')
    d.setFontSize(9.5)
    d.setTextColor(15, 118, 110)
    d.text(title, 17, y)
    d.setTextColor(15, 23, 42)
    y += 7
  }

  const field = (label, val, mono = false) => {
    d.setFont('helvetica', 'bold')
    d.setFontSize(9)
    d.text(label, 15, y)
    d.setFont(mono ? 'courier' : 'helvetica', 'normal')
    d.setFontSize(mono ? 8.3 : 9)
    const lines = d.splitTextToSize(String(val || '-'), 180)
    d.text(lines, 15, y + 4.5)
    y += 6.5 + lines.length * 4.2
  }

  section('I. IDENTITAS METADATA BERKAS BUKTI')
  field('No. Referensi Bukti', docRef, true)
  field('Nama Berkas Tercatat', rec.name)
  field('Ukuran & Tipe MIME', `${rec.size} bytes (${(rec.size / 1024).toFixed(2)} KB)  ·  ${rec.mime || 'application/octet-stream'}`)
  field('Waktu Penyegelan Lokal (ISO 8601)', `${rec.captured_at}  (${new Date(rec.captured_at).toLocaleString('id-ID')})`)

  y += 2
  section('II. SIDIK JARI KRIPTOGRAFIS & PENANDATANGANAN')
  field('Digest SHA-256 (Web Crypto API — Diproses Lokal di Perangkat)', rec.sha256, true)
  field('Sidik Jari Kunci Penandatangan (ECDSA P-256 Non-Extractable)', fp, true)
  field('Tanda Tangan Digital ECDSA P-256 (Base64)', rec.signature, true)
  field(
    'Status Cap Waktu OpenTimestamps (.ots)',
    rec.ots
      ? 'BERKAS .OTS TERSEDIA (Status menunggu / terkonfirmasi dapat diperiksa di /verifikasi — cap waktu menunjukkan keberadaan berkas saat disegel, bukan waktu kejadian insiden).'
      : 'BELUM DISEGEL OPENTIMESTAMPS — Dapat dibuat secara opsional di Brankas Bukti.'
  )

  y += 2
  section('III. PANDUAN VERIFIKASI BAGI PENERIMA LAPORAN')
  d.setFont('helvetica', 'normal')
  d.setFontSize(8.8)
  const guide = d.splitTextToSize(
    '1. Berkas bukti asli diproses secara lokal di perangkat pelapor dan TIDAK diunggah ke penyimpanan Amora AI.\n' +
      '2. Penerima laporan (Pendamping Hukum, UPTD PPA, Komdigi, atau Penyidik) dapat memverifikasi keutuhan berkas secara independen tanpa login melalui halaman /verifikasi dengan menyertakan berkas asli, Manifes JSON (.manifest.json), dan berkas .ots (jika ada).\n' +
      '3. Perubahan satu byte saja pada berkas asli akan menyebabkan ketidakcocokan hash SHA-256.\n' +
      '4. Keberhasilan verifikasi membuktikan berkas tidak berubah sejak waktu penyegelan, namun tidak otomatis menetapkan keaslian peristiwa asal ataupun kekuatan pembuktian di pengadilan.',
    180
  )
  d.text(guide, 15, y)
  y += guide.length * 4.3 + 5

  d.setDrawColor(226, 232, 240)
  d.line(15, y, 195, y)
  y += 5
  d.setFontSize(7.8)
  d.setTextColor(71, 85, 105)
  const legal = d.splitTextToSize(
    'Pernyataan Batasan Pra-Forensik: Amora AI adalah platform dukungan independen untuk preservasi bukti awal dan bukan sistem pelaporan resmi kepolisian ataupun pengganti Berita Acara Pemeriksaan Laboratorium Forensik Digital resmi.',
    180
  )
  d.text(legal, 15, y)

  d.save(`laporan-praforensik-${rec.sha256.slice(0, 8)}.pdf`)
}
