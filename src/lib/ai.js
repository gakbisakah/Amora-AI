// Klien AI Case Preparation Assistant — Amora AI:
// - Hanya satu fitur AI pendukung: membantu merapikan kronologi, membuat draf laporan yang dapat diedit,
//   dan daftar periksa persiapan berdasarkan teks yang PII-nya sudah disamarkan.
// - Tidak pernah mengirim berkas bukti asli ke penyedia AI.
// - Tidak pernah mengarang rujukan hukum di luar korpus resmi (`legal_corpus`).
// - Setiap keluaran diberi label eksplisit "AI" atau "SIMULASI" bila layanan AI server tidak tersedia.

import config from '../../config.json'
import { supabase } from './supabase.js'
import { redactPII } from './security.js'

export function buildLocalSimulationCasePrep({
  chronology = '',
  platform = 'Platform Digital',
  incidentType = 'Insiden KBGO',
  verifiedReferences = [],
} = {}) {
  const redacted = redactPII(chronology)
  const sentences = redacted
    .split(/(?<=[.!?])\s+|\n+/)
    .map((s) => s.trim())
    .filter(Boolean)

  const organized =
    sentences.length > 0
      ? sentences.slice(0, 6).map((line, idx) => ({
          step: `Tahap ${idx + 1}`,
          detail: line,
        }))
      : [
          {
            step: 'Tahap 1',
            detail: 'Kronologi singkat belum diisi. Lengkapi urutan waktu kejadian secara faktual sebelum melapor.',
          },
        ]

  const refBlock =
    verifiedReferences.length > 0
      ? `\nRujukan resmi yang tersedia dari korpus terverifikasi:\n${verifiedReferences
          .map((r) => `- ${r.law_name} (${r.article_ref}): ${r.official_url}`)
          .join('\n')}`
      : '\nRujukan hukum resmi: Tidak ditemukan rujukan resmi yang sesuai pada korpus yang dimuat.'

  const draft =
    `DRAF LAPORAN AWAL (PERLU DITINJAU & DIEDIT PELAPOR)\n` +
    `Platform terkait: ${platform}\n` +
    `Kategori kejadian: ${incidentType}\n\n` +
    `Ringkasan Kronologi (PII disamarkan):\n` +
    organized.map((o) => `- ${o.step}: ${o.detail}`).join('\n') +
    `\n\nKelengkapan Pra-Forensik:\n` +
    `- Berkas bukti asli disimpan di perangkat pelapor beserta Manifes JSON dan Laporan PDF SHA-256.\n` +
    refBlock

  return {
    organized_chronology: organized,
    draft_report: draft,
    preparation_checklist: [
      'Pastikan seluruh berkas bukti asli telah disegel di Brankas Bukti dan diunduh Laporan PDF serta Manifes JSON-nya.',
      'Catat URL profil permanen akun terkait dan waktu kejadian sesuai zona waktu lokal.',
      'Tinjau dan sunting draf laporan agar akurat serta hanya memuat informasi yang ingin Anda sampaikan.',
      'Siapkan kanal aman terpisah apabila berkas bukti asli perlu diserahkan kepada Pendamping Hukum atau Penyidik.',
    ],
    verified_references: verifiedReferences,
    redacted_input: redacted,
    disclaimer:
      'Ini adalah keluaran SIMULASI lokal (layanan AI server sedang tidak aktif). Draf ini bukan nasihat hukum dan wajib ditinjau ulang sebelum digunakan.',
    ai_label: 'SIMULASI',
    pii_redacted: true,
    demo: true,
  }
}

export function sanitizeCasePrepPayload(body = {}) {
  const safeChronology = redactPII(String(body.chronology || '').slice(0, 3500))
  const safePlatform = redactPII(String(body.platform || 'Platform Digital').slice(0, 80))
  const safeIncident = redactPII(String(body.incidentType || 'Insiden KBGO').slice(0, 120))
  const verifiedRefs = Array.isArray(body.verifiedReferences) ? body.verifiedReferences : []
  const corpusContext = verifiedRefs
    .map((r) => `${r.law_name} ${r.article_ref}: ${r.summary || r.article_text} (${r.official_url})`)
    .join('\n')

  return {
    chronology: safeChronology,
    platform: safePlatform,
    incidentType: safeIncident,
    corpusContext,
  }
}

async function getEndpoints() {
  const list = []
  const supaUrl = import.meta.env.VITE_SUPABASE_URL || config.supabase.url
  const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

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

export async function runCasePrepAI(body = {}) {
  const t0 = performance.now()
  const safeBody = sanitizeCasePrepPayload(body)
  const verifiedReferences = Array.isArray(body.verifiedReferences) ? body.verifiedReferences : []
  const endpoints = await getEndpoints()

  for (const ep of endpoints) {
    try {
      const r = await fetch(ep.url, {
        method: 'POST',
        headers: ep.headers,
        body: JSON.stringify({ mode: 'case_prep', ...safeBody }),
      })
      if (!r.ok) continue
      const json = await r.json()
      return {
        ...json,
        verified_references: verifiedReferences,
        redacted_input: safeBody.chronology,
        ai_label: 'AI',
        pii_redacted: true,
        demo: false,
      }
    } catch {
      // Lanjut ke endpoint berikutnya atau fallback simulasi
    }
  }

  const sim = buildLocalSimulationCasePrep({
    chronology: body.chronology,
    platform: body.platform,
    incidentType: body.incidentType,
    verifiedReferences,
  })
  return {
    ...sim,
    latency_ms: Math.round(performance.now() - t0),
  }
}
