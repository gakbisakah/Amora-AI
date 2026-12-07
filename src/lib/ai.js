// Klien AI Amora:
// - Memanggil Supabase Edge Function `ai-proxy` menggunakan JWT sesi pengguna (bukan anon key)
// - Melakukan redaksi PII di sisi klien sebelum data dikirim (defense-in-depth)
// - Memberi label eksplisit "AI" atau "SIMULASI" pada setiap keluaran
// - Semua alur inti aplikasi tetap bekerja penuh tanpa AI

import config from '../../config.json'
import { supabase } from './supabase.js'
import { redactPII } from './security.js'

const MOCK = {
  hud: ({ corpusMatches = [] }) => ({
    tactics: [
      { name: 'Urgency trap', desc: 'Batas waktu sempit agar korban panik dan menuruti tuntutan.' },
      { name: 'Gertakan penyebaran', desc: 'Ancaman menyebar konten ke kontak keluarga atau rekan kerja.' },
    ],
    delik: corpusMatches.length > 0
      ? {
          pasal: corpusMatches.map((m) => `${m.law_name} ${m.article_ref}`).join('; '),
          ringkasan: corpusMatches[0].summary,
        }
      : {
          pasal: 'Tidak ditemukan dalam korpus hukum resmi yang dimuat.',
          ringkasan: 'Silakan periksa menu Asisten Hukum atau muat korpus hukum resmi sebelum merujuk pasal.',
        },
    scripts: [
      'Saya perlu waktu untuk memikirkannya dengan tenang. Saya akan memberi kabar besok pagi.',
      'Saya tidak dapat mengirim uang. Seluruh percakapan ini sedang saya dokumentasikan.',
      'Mohon sampaikan melalui akun yang jelas agar saya tidak salah merespons.',
    ],
    escalation: { active: false, reason: '' },
    latency_ms: 420,
    ai_label: 'SIMULASI',
  }),

  sandbox: ({ evidence = [], localMerkle = '' }) => ({
    code:
      'import hashlib\nhs = ' +
      JSON.stringify(evidence.map((e) => e.sha256)) +
      '\nlevel = [bytes.fromhex(h) for h in hs]\nwhile len(level) > 1:\n    if len(level) % 2: level.append(level[-1])\n    level = [hashlib.sha256(level[i]+level[i+1]).digest() for i in range(0, len(level), 2)]\nprint(level[0].hex() if level else None)',
    output: 'Mode SIMULASI lokal — layanan AI server tidak aktif. Perhitungan Merkle root tetap valid melalui WebCrypto lokal.',
    merkle_root: localMerkle || '',
    ai_label: 'SIMULASI',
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
    ai_label: 'SIMULASI',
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
        purpose: 'Permohonan pemutusan akses (takedown) situs/tautan melanggar hukum di Indonesia.',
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
        instruction: 'Pastikan seluruh tangkapan layar ancaman dan URL profil pelaku sudah di-hash SHA-256 serta diunduh Laporan PDF-nya.',
        target_url: '',
      },
      {
        order: 2,
        phase: 'Pra-Pelaporan',
        title: 'Aktifkan blokir hash proaktif di StopNCII',
        instruction: 'Buat kasus di StopNCII.org langsung dari perangkat Anda tanpa mengunggah berkas asli.',
        target_url: config.publicChannels.stopNcii,
      },
      {
        order: 3,
        phase: 'Takedown Platform',
        title: `Ajukan penghapusan darurat NCII di ${platform}`,
        instruction: 'Gunakan jalur pelaporan khusus konten intim tanpa izin dan lampirkan URL spesifik.',
        target_url: 'https://help.instagram.com/1769410010008691',
      },
      {
        order: 4,
        phase: 'Kanal Publik RI',
        title: 'Laporkan pemutusan akses ke Aduan Konten Komdigi',
        instruction: 'Ajukan tiket aduan resmi dengan melampirkan tangkapan layar & hash.',
        target_url: config.publicChannels.komdigi,
      },
      {
        order: 5,
        phase: 'Kanal Publik RI',
        title: 'Hubungi SAPA 129 / UPTD PPA atau Unit Siber Polri',
        instruction: 'Bawa Laporan PDF Pra-Forensik dan Manifes JSON Amora AI.',
        target_url: config.publicChannels.sapa129,
      },
    ],
    account_intel: {
      checked: Boolean(suspectHandle),
      handle_note: suspectHandle
        ? `Pola akun "${suspectHandle}" dicatat. Jangan berinteraksi lagi sebelum seluruh URL diarsipkan.`
        : 'Tidak ada username publik yang dimasukkan.',
      permanent_id_guide:
        'Salin URL profil dari peramban (bukan hanya nama tampilan), lalu rekam layar saat mengetuk profil pelaku hingga terlihat username dan riwayat pesannya.',
      disclaimer:
        'Catatan sumber terbuka bersifat indikatif untuk kesiapan pelaporan resmi dan tetap menjunjung asas praduga tak bersalah.',
    },
    sources: [
      { title: 'StopNCII.org — Non-Consensual Intimate Image Protection', url: config.publicChannels.stopNcii },
      { title: 'Portal Layanan Publik Aduan Konten Komdigi RI', url: config.publicChannels.komdigi },
      { title: 'Layanan SAPA 129 Kementerian PPPA', url: config.publicChannels.sapa129 },
    ],
    pipeline: {
      step1_ms: 0,
      step2_ms: 280,
      total_ms: 280,
      tool_calls: 0,
      verified_at: new Date().toISOString(),
    },
    ai_label: 'SIMULASI',
  }),
}

function sanitizeBodyForAI(body = {}) {
  const out = { ...body }
  if (typeof out.text === 'string') out.text = redactPII(out.text)
  if (typeof out.note === 'string') out.note = redactPII(out.note)
  if (typeof out.contextNote === 'string') out.contextNote = redactPII(out.contextNote)
  // Jangan kirim field internal yang hanya untuk fallback lokal
  delete out.corpusMatches
  delete out.localMerkle
  return out
}

async function getEndpoints() {
  const list = []
  const supaUrl = import.meta.env.VITE_SUPABASE_URL || config.supabase.url
  const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

  // Edge Function `ai-proxy` hanya dipanggil dengan JWT sesi pengguna yang sah
  if (supabase && supaUrl && anonKey && config.supabase.edgeFunction.preferEdgeWhenAuthed) {
    try {
      const { data } = await supabase.auth.getSession()
      const accessToken = data?.session?.access_token
      if (accessToken) {
        list.push({
          url: `${supaUrl}/functions/v1/${config.supabase.edgeFunction.name}`,
          headers: {
            'Content-Type': 'application/json',
            apikey: anonKey,
            Authorization: `Bearer ${accessToken}`,
          },
        })
      }
    } catch {}
  }

  list.push({
    url: config.api.localPath,
    headers: { 'Content-Type': 'application/json' },
  })
  return list
}

export async function runAI(mode, body = {}) {
  const t0 = performance.now()
  const safeBody = sanitizeBodyForAI(body)
  const endpoints = await getEndpoints()

  for (const ep of endpoints) {
    try {
      const r = await fetch(ep.url, {
        method: 'POST',
        headers: ep.headers,
        body: JSON.stringify({ mode, ...safeBody }),
      })
      if (!r.ok) continue
      const json = await r.json()
      return { ...json, ai_label: json.ai_label || 'AI', demo: false }
    } catch {
      // Lanjut ke endpoint berikutnya
    }
  }

  const m = MOCK[mode](body)
  return {
    ...m,
    demo: true,
    ai_label: 'SIMULASI',
    latency_ms: m.latency_ms ?? Math.round(performance.now() - t0),
  }
}
