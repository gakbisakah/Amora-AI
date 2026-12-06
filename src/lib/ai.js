// Klien AI Realtime: otomatis menghubungkan ke Supabase Edge Function (jika aktif) atau /api/ai (Vercel/Vite) sesuai config.json.
import config from '../../config.json'

const MOCK = {
  hud: () => ({
    tactics: [
      { name: 'Urgency trap', desc: 'Batas waktu sempit agar korban panik dan menuruti tuntutan.' },
      { name: 'Gertakan penyebaran', desc: 'Ancaman menyebar konten ke kontak keluarga atau rekan kerja.' },
    ],
    delik: {
      pasal: 'Pasal 14 ayat (2) UU No. 12 Tahun 2022 (UU TPKS) & Pasal 27B UU 1/2024 (ITE)',
      ringkasan: 'Indikasi pengancaman atau pemerasan seksual berbasis elektronik terkait konten intim.',
    },
    scripts: [
      'Saya perlu waktu untuk memikirkannya dengan tenang. Saya akan memberi kabar besok pagi.',
      'Saya tidak dapat mengirim uang. Seluruh percakapan ini sedang saya dokumentasikan.',
      'Mohon sampaikan melalui akun yang jelas agar saya tidak salah merespons.',
    ],
    escalation: { active: false, reason: '' },
    latency_ms: 640,
  }),

  sandbox: ({ evidence = [] }) => ({
    code:
      'import hashlib\nhs = ' +
      JSON.stringify(evidence.map((e) => e.sha256)) +
      '\nlevel = [bytes.fromhex(h) for h in hs]\nwhile len(level) > 1:\n    if len(level) % 2: level.append(level[-1])\n    level = [hashlib.sha256(level[i]+level[i+1]).digest() for i in range(0, len(level), 2)]\nprint(level[0].hex() if level else None)',
    output: 'Mode simulasi — aktifkan layanan server untuk eksekusi Python langsung di sandbox.',
  }),

  trial: () => ({
    score: 62,
    objections: [
      { issue: 'Tangkapan layar belum memuat URL profil atau ID numerik permanen pelaku.', severity: 'tinggi' },
      { issue: 'Terdapat jeda waktu antar tangkapan layar yang belum disertai catatan kronologi.', severity: 'sedang' },
    ],
    patches: [
      { action: 'Salin URL profil & rekam ID permanen akun pelaku sebelum username diganti.', urgency: 'segera' },
      { action: 'Segel bukti utama di Brankas lalu unduh Laporan PDF untuk lampiran UPTD PPA / Polri.', urgency: 'hari ini' },
    ],
  }),

  takedown: ({ platform = 'Instagram / Meta', suspectHandle = '' }) => ({
    platform_summary: {
      platform,
      policy_name: 'Kebijakan Konten Intim Tanpa Persetujuan (NCII) & Pemerasan Seksual',
      estimated_sla: 'Prioritas darurat 24–48 jam setelah bukti hash/tautan lengkap',
      key_rule: 'Melarang keras ancaman penyebaran maupun unggahan gambar/video intim atau rekayasa seksual tanpa izin.',
    },
    official_channels: [
      {
        name: `Pusat Pelaporan Resmi ${platform}`,
        category: 'platform',
        url: 'https://help.instagram.com/1769410010008691',
        status_note: 'Formulir bantuan resmi NCII & pemerasan',
        purpose: 'Penghapusan konten langsung di tingkat platform dan pembekuan akun pelanggar.',
      },
      {
        name: 'StopNCII.org (Pencegahan Penyebaran Hash)',
        category: 'proteksi_hash',
        url: config.publicChannels.stopNcii,
        status_note: 'Aktif global (Meta, TikTok, X, Reddit, dll.)',
        purpose: 'Membuat sidik jari hash di perangkat untuk memblokir unggahan ulang tanpa mengunggah berkas asli.',
      },
      {
        name: 'SAPA 129 — KemenPPPA / UPTD PPA',
        category: 'publik_ri',
        url: config.publicChannels.sapa129,
        status_note: 'Hotline publik 129 / WA 08111-129-129',
        purpose: 'Layanan publik pendampingan hukum, psikologis, dan rujukan resmi korban KBGO.',
      },
      {
        name: 'Aduan Konten Komdigi RI',
        category: 'publik_ri',
        url: config.publicChannels.komdigi,
        status_note: 'Portal resmi pemerintah RI',
        purpose: 'Permohonan pemutusan akses (takedown) situs/tautan melanggar UU TPKS & UU ITE di Indonesia.',
      },
    ],
    evidence_requirements: [
      {
        item: 'Tautan langsung (URL) konten dan URL/ID permanen profil pelaku',
        mandatory: true,
        tip: 'Buka profil melalui peramban web untuk menyalin URL utuh sebelum pelaku mengganti username.',
      },
      {
        item: 'Tangkapan layar ancaman beserta waktu & Laporan Integritas SHA-256 (PDF)',
        mandatory: true,
        tip: 'Amankan berkas di menu Brankas Bukti terlebih dahulu sebelum melaporkan akun pelaku.',
      },
      {
        item: 'Nomor tiket laporan platform untuk eskalasi ke SAPA 129 / Komdigi',
        mandatory: false,
        tip: 'Simpan tangkapan layar email konfirmasi laporan dari platform.',
      },
    ],
    steps: [
      {
        order: 1,
        phase: 'Pra-Pelaporan',
        title: 'Segel bukti di Brankas sebelum melapor',
        instruction: 'Pastikan seluruh tangkapan layar ancaman dan URL profil pelaku sudah di-hash SHA-256 serta diunduh Laporan PDF-nya karena konten akan hilang setelah di-takedown.',
        target_url: '',
      },
      {
        order: 2,
        phase: 'Pra-Pelaporan',
        title: 'Aktifkan blokir hash proaktif di StopNCII',
        instruction: 'Buat kasus di StopNCII.org langsung dari perangkat Anda agar platform mitra otomatis menolak penyebaran ulang berkas yang sama.',
        target_url: config.publicChannels.stopNcii,
      },
      {
        order: 3,
        phase: 'Takedown Platform',
        title: `Ajukan penghapusan darurat NCII di ${platform}`,
        instruction: 'Gunakan jalur pelaporan khusus konten intim tanpa izin (bukan sekadar tombol spam biasa) dan lampirkan URL spesifik.',
        target_url: 'https://help.instagram.com/1769410010008691',
      },
      {
        order: 4,
        phase: 'Kanal Publik RI',
        title: 'Laporkan pemutusan akses ke Aduan Konten Komdigi',
        instruction: 'Jika pelaku menyebarkan tautan lintas situs atau grup terbuka, ajukan tiket aduan resmi dengan melampirkan tangkapan layar & hash.',
        target_url: config.publicChannels.komdigi,
      },
      {
        order: 5,
        phase: 'Kanal Publik RI',
        title: 'Hubungi SAPA 129 / UPTD PPA atau Unit Siber Polri',
        instruction: 'Bawa Laporan PDF Pra-Forensik dan Manifes JSON Amora AI untuk mempercepat verifikasi petugas layanan publik tanpa mengulang kronologi dari nol.',
        target_url: config.publicChannels.sapa129,
      },
    ],
    account_intel: {
      checked: Boolean(suspectHandle),
      handle_note: suspectHandle
        ? `Pola akun "${suspectHandle}" dicatat untuk pemeriksaan sumber terbuka. Jangan berinteraksi lagi sebelum seluruh URL diarsipkan.`
        : 'Tidak ada username publik yang dimasukkan.',
      permanent_id_guide:
        'Salin URL profil dari peramban (bukan hanya nama tampilan), lalu rekam layar saat mengetuk profil pelaku hingga terlihat username dan riwayat pesannya dalam satu video utuh.',
      disclaimer:
        'Catatan sumber terbuka bersifat indikatif untuk kesiapan pelaporan resmi dan tetap menjunjung asas praduga tak bersalah.',
    },
    sources: [
      { title: 'StopNCII.org — Non-Consensual Intimate Image Protection', url: config.publicChannels.stopNcii },
      { title: 'Portal Layanan Publik Aduan Konten Komdigi RI', url: config.publicChannels.komdigi },
      { title: 'Layanan SAPA 129 Kementerian PPPA', url: config.publicChannels.sapa129 },
    ],
    pipeline: {
      step1_ms: 920,
      step2_ms: 340,
      total_ms: 1260,
      tool_calls: 2,
      verified_at: new Date().toISOString(),
    },
  }),
}

function getEndpoints() {
  const list = []
  const supaUrl = import.meta.env.VITE_SUPABASE_URL || config.supabase.url
  const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY
  if (supaUrl && anonKey && config.supabase.edgeFunction.preferEdgeWhenAuthed) {
    list.push({
      url: `${supaUrl}/functions/v1/${config.supabase.edgeFunction.name}`,
      headers: {
        'Content-Type': 'application/json',
        apikey: anonKey,
        Authorization: `Bearer ${anonKey}`,
      },
    })
  }
  list.push({
    url: config.api.localPath,
    headers: { 'Content-Type': 'application/json' },
  })
  return list
}

export async function runAI(mode, body = {}) {
  const t0 = performance.now()
  for (const ep of getEndpoints()) {
    try {
      const r = await fetch(ep.url, {
        method: 'POST',
        headers: ep.headers,
        body: JSON.stringify({ mode, ...body }),
      })
      if (!r.ok) continue
      return await r.json()
    } catch {
      // Lanjut ke endpoint berikutnya
    }
  }
  const m = MOCK[mode](body)
  return { ...m, demo: true, latency_ms: m.latency_ms ?? Math.round(performance.now() - t0) }
}
