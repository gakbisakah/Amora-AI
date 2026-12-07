// Supabase Edge Function (Deno) — Amora AI Proxy (Terenkripsi & Terverifikasi JWT)
// Penegakan keamanan server:
// 1. Verifikasi JWT pengguna via Supabase Auth (401 jika tidak valid)
// 2. Rate limit per pengguna (sliding window, 429 jika melebihi batas)
// 3. Redaksi PII sebelum meneruskan ke penyedia AI (Groq)
// 4. Validasi JSON ketat untuk input dan output
// 5. TANPA log isi pesan pengguna/korban
// 6. Setiap keluaran AI diberi label ai_label: "AI"

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.45.0'

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

const GROQ_BASE_URL = 'https://api.groq.com/openai/v1'
const RATE_LIMIT_WINDOW_MS = 5 * 60 * 1000
const RATE_LIMIT_MAX_REQUESTS = 20

const rateBuckets = new Map<string, number[]>()

function checkRateLimit(userId: string): { allowed: boolean; retryAfterSec: number } {
  const now = Date.now()
  const cutoff = now - RATE_LIMIT_WINDOW_MS
  const existing = (rateBuckets.get(userId) || []).filter((ts) => ts > cutoff)
  if (existing.length >= RATE_LIMIT_MAX_REQUESTS) {
    const oldest = existing[0]
    const retryAfterSec = Math.max(1, Math.ceil((oldest + RATE_LIMIT_WINDOW_MS - now) / 1000))
    rateBuckets.set(userId, existing)
    return { allowed: false, retryAfterSec }
  }
  existing.push(now)
  rateBuckets.set(userId, existing)
  return { allowed: true, retryAfterSec: 0 }
}

function redactPII(input: unknown): string {
  if (input === null || input === undefined) return ''
  let text = String(input)
  text = text.replace(/\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g, '[EMAIL_DISAMARKAN]')
  text = text.replace(/\b\d{16}\b/g, '[NIK_DISAMARKAN]')
  text = text.replace(/(?:\+62|62|0)[\s-]?8\d{1,3}[\s-]?\d{3,4}[\s-]?\d{3,5}\b/g, '[TELEPON_DISAMARKAN]')
  text = text.replace(/\+\d{1,3}[\s-]?\d{2,4}[\s-]?\d{3,4}[\s-]?\d{3,5}\b/g, '[TELEPON_DISAMARKAN]')
  text = text.replace(/\b(?:\d[ -]?){13,19}\b/g, '[NOMOR_FINANSIAL_DISAMARKAN]')
  text = text.replace(/\b(?:\d{1,3}\.){3}\d{1,3}\b/g, '[IP_DISAMARKAN]')
  text = text.replace(/([?&](?:token|key|auth|sig|password|secret|k)=)[^&\s#]+/gi, '$1[DISAMARKAN]')
  text = text.replace(
    /\b(NIK|No\.?\s*KTP|No\.?\s*HP|No\.?\s*WA|Alamat\s*Rumah)\s*[:=]\s*[^\n,;]+/gi,
    '$1: [DATA_PRIBADI_DISAMARKAN]'
  )
  return text
}

const POLICY = `KEBIJAKAN KESELAMATAN AMORA AI:
- Jangan pernah menyarankan membayar uang tebusan atau mengirim konten tambahan ke pelaku.
- Jangan memprovokasi pelaku sebelum bukti diamankan.
- DILARANG mengarang nomor pasal hukum di luar korpus resmi yang diberikan pada prompt. Jika tidak ada pasal yang cocok dalam korpus yang diberikan, tulis "tidak ditemukan dalam korpus hukum resmi".
- Hormati asas praduga tak bersalah. Ini alat pra-forensik, bukan nasihat hukum. Jawab dalam Bahasa Indonesia.`

function getGroqKey(): string {
  return Deno.env.get('GROQ_API_KEY') || ''
}

function getAllowedModels(): string[] {
  const raw =
    Deno.env.get('GROQ_MODELS') ||
    'openai/gpt-oss-120b,openai/gpt-oss-20b,openai/gpt-oss-safeguard-20b,qwen/qwen3.8-27b'
  return raw
    .split(',')
    .map((s) => s.trim())
    .filter((m) => m && !m.includes('whisper'))
}

function buildChain(preferred: string): string[] {
  const allowed = getAllowedModels()
  const order = [preferred, ...allowed]
  return order.filter((m, idx) => m && allowed.includes(m) && order.indexOf(m) === idx)
}

async function chat(preferredModel: string, system: string, user: string, schema: Record<string, unknown>) {
  const chain = buildChain(preferredModel)
  let lastErr: Error | null = null

  for (const chosen of chain) {
    const t0 = Date.now()
    try {
      const body: Record<string, unknown> = {
        model: chosen,
        temperature: 0.2,
        messages: [
          { role: 'system', content: `${POLICY}\n\n${system}` },
          { role: 'user', content: user },
        ],
        response_format: {
          type: 'json_schema',
          json_schema: { name: 'out', strict: true, schema },
        },
      }
      if (chosen.startsWith('qwen/')) {
        body.reasoning_effort = 'none'
        body.max_completion_tokens = 2000
      }

      const r = await fetch(`${GROQ_BASE_URL}/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${getGroqKey()}`,
        },
        signal: AbortSignal.timeout(22000),
        body: JSON.stringify(body),
      })
      if (!r.ok) {
        lastErr = new Error(`AI provider error ${r.status}`)
        continue
      }
      const j = await r.json()
      const rawText = j.choices?.[0]?.message?.content
      if (typeof rawText !== 'string') {
        lastErr = new Error('Respons AI tidak valid')
        continue
      }
      const parsed = JSON.parse(rawText)
      return {
        data: parsed,
        ms: Math.round((j.usage?.total_time ?? 0) * 1000) || Date.now() - t0,
      }
    } catch (err) {
      lastErr = err instanceof Error ? err : new Error('Gagal memanggil AI')
    }
  }
  throw lastErr || new Error('Layanan analisis sementara tidak tersedia')
}

const obj = (properties: Record<string, unknown>) => ({
  type: 'object',
  properties,
  required: Object.keys(properties),
  additionalProperties: false,
})
const str = { type: 'string' }
const arr = (items: Record<string, unknown>) => ({ type: 'array', items })

const HUD_SCHEMA = obj({
  tactics: arr(obj({ name: str, desc: str })),
  delik: obj({ pasal: str, ringkasan: str }),
  scripts: arr(str),
})
const ESC_SCHEMA = obj({ active: { type: 'boolean' }, reason: str })
const TRIAL_SCHEMA = obj({
  score: { type: 'integer' },
  objections: arr(obj({ issue: str, severity: { type: 'string', enum: ['rendah', 'sedang', 'tinggi'] } })),
  patches: arr(obj({ action: str, urgency: str })),
})
const SANDBOX_SCHEMA = obj({
  code: str,
  output: str,
  merkle_root: str,
})
const TAKEDOWN_SCHEMA = obj({
  platform_summary: obj({ platform: str, policy_name: str, estimated_sla: str, key_rule: str }),
  official_channels: arr(
    obj({
      name: str,
      category: { type: 'string', enum: ['platform', 'publik_ri', 'proteksi_hash'] },
      url: str,
      status_note: str,
      purpose: str,
    })
  ),
  evidence_requirements: arr(obj({ item: str, mandatory: { type: 'boolean' }, tip: str })),
  steps: arr(
    obj({
      order: { type: 'integer' },
      phase: { type: 'string', enum: ['Pra-Pelaporan', 'Takedown Platform', 'Kanal Publik RI', 'Eskalasi & Arsip'] },
      title: str,
      instruction: str,
      target_url: str,
    })
  ),
  account_intel: obj({ checked: { type: 'boolean' }, handle_note: str, permanent_id_guide: str, disclaimer: str }),
  sources: arr(obj({ title: str, url: str })),
})

function sanitizeEvidenceList(raw: unknown) {
  if (!Array.isArray(raw)) return []
  return raw.slice(0, 100).map((e) => ({
    sha256: typeof e?.sha256 === 'string' ? e.sha256.replace(/[^0-9a-fA-F]/g, '').slice(0, 64) : '',
    captured_at: typeof e?.captured_at === 'string' ? e.captured_at.slice(0, 40) : '',
    mime: typeof e?.mime === 'string' ? e.mime.slice(0, 80) : '',
  }))
}

const modes: Record<string, (body: Record<string, unknown>) => Promise<Record<string, unknown>>> = {
  async hud({ text, corpusContext }) {
    const safeText = redactPII(String(text || '').slice(0, 3000))
    const safeCorpus = corpusContext ? `\nKORPUS HUKUM TERSEDIA:\n${String(corpusContext).slice(0, 3000)}` : '\nKORPUS HUKUM TERSEDIA: (kosong — wajib tulis "tidak ditemukan dalam korpus hukum resmi" pada field pasal)'
    const [a, b] = await Promise.all([
      chat(
        'openai/gpt-oss-20b',
        `Analisis pesan ancaman berikut. Identifikasi taktik tekanan, cocokkan HANYA dengan pasal yang ada di KORPUS HUKUM TERSEDIA (jika kosong atau tidak cocok, tulis "tidak ditemukan dalam korpus hukum resmi"), dan berikan TEPAT 3 balasan "beli waktu" yang aman.${safeCorpus}`,
        safeText,
        HUD_SCHEMA
      ),
      chat(
        'openai/gpt-oss-safeguard-20b',
        'Klasifikasikan: active=true hanya jika ada tanda krisis psikologis berat atau ancaman fisik langsung. reason berisi alasan singkat (kosong jika tidak aktif).',
        safeText,
        ESC_SCHEMA
      ),
    ])
    return {
      ...a.data,
      escalation: b.data,
      latency_ms: Math.max(a.ms, b.ms),
      ai_label: 'AI',
      pii_redacted: true,
    }
  },

  async sandbox({ evidence }) {
    const safeEv = sanitizeEvidenceList(evidence)
    const res = await chat(
      'openai/gpt-oss-20b',
      'Tulis skrip Python ringkas yang menghitung Merkle root SHA-256 (sha256(bytes(kiri)+bytes(kanan)), simpul ganjil diduplikasi), cek urutan waktu/jeda >48 jam, dan jam puncak dari data bukti berikut. Isi field merkle_root dengan hex 64 karakter hasil perhitungan.',
      JSON.stringify(safeEv),
      SANDBOX_SCHEMA
    )
    return { ...res.data, latency_ms: res.ms, ai_label: 'AI', pii_redacted: true }
  },

  async trial({ note, evidence, corpusContext }) {
    const safeNote = redactPII(String(note || '').slice(0, 3000))
    const safeEv = sanitizeEvidenceList(evidence)
    const safeCorpus = corpusContext ? `\nKORPUS HUKUM:\n${String(corpusContext).slice(0, 3000)}` : '\nKORPUS HUKUM: (kosong — jangan mengarang pasal)'
    const res = await chat(
      'openai/gpt-oss-120b',
      `Evaluasi kelengkapan pembuktian secara skeptis dan objektif. Hitung skor kesiapan 0-100, daftar celah pembuktian, dan aksi tambalan mendesak. Jangan mengarang pasal di luar korpus.${safeCorpus}`,
      `Ringkasan kejadian: ${safeNote}\nMetadata bukti: ${JSON.stringify(safeEv)}`,
      TRIAL_SCHEMA
    )
    return { ...res.data, latency_ms: res.ms, ai_label: 'AI', pii_redacted: true }
  },

  async takedown({ platform, incidentType, suspectHandle, contextNote }) {
    const cleanPlatform = redactPII(String(platform || 'Instagram / Meta').slice(0, 80))
    const cleanIncident = redactPII(String(incidentType || 'NCII').slice(0, 120))
    const handle = String(suspectHandle || '').trim().replace(/[^\w.@/-]/g, '').slice(0, 64)
    const cleanNote = redactPII(String(contextNote || '').slice(0, 350))

    const res = await chat(
      'openai/gpt-oss-20b',
      'Susun panduan takedown resmi platform sasaran beserta kanal publik RI (aduankonten.id, sapakemenpppa.id, patrolisiber.id, stopncii.org). Sertakan disclaimer asas praduga tak bersalah.',
      `Platform: ${cleanPlatform}\nJenis Kasus: ${cleanIncident}\nUsername Publik: ${handle || '(tidak diisi)'}\nKonteks: ${cleanNote || '-'}`,
      TAKEDOWN_SCHEMA
    )
    return {
      ...res.data,
      pipeline: {
        step1_ms: 0,
        step2_ms: res.ms,
        total_ms: res.ms,
        tool_calls: 1,
        verified_at: new Date().toISOString(),
      },
      ai_label: 'AI',
      pii_redacted: true,
    }
  },
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS })
  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method Not Allowed' }), {
      status: 405,
      headers: { ...CORS, 'Content-Type': 'application/json' },
    })
  }

  // 1. Verifikasi JWT pengguna secara ketat
  const authHeader = req.headers.get('Authorization') || ''
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : ''
  if (!token) {
    return new Response(JSON.stringify({ error: 'Autentikasi JWT diperlukan.' }), {
      status: 401,
      headers: { ...CORS, 'Content-Type': 'application/json' },
    })
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL') || ''
  const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY') || ''
  if (!supabaseUrl || !supabaseAnonKey) {
    return new Response(JSON.stringify({ error: 'Konfigurasi Supabase Edge belum lengkap.' }), {
      status: 503,
      headers: { ...CORS, 'Content-Type': 'application/json' },
    })
  }

  const sb = createClient(supabaseUrl, supabaseAnonKey, {
    global: { headers: { Authorization: `Bearer ${token}` } },
  })
  const { data: userData, error: userErr } = await sb.auth.getUser(token)
  if (userErr || !userData?.user?.id) {
    return new Response(JSON.stringify({ error: 'Token sesi tidak valid atau kedaluwarsa.' }), {
      status: 401,
      headers: { ...CORS, 'Content-Type': 'application/json' },
    })
  }

  // 2. Rate limit per pengguna
  const rl = checkRateLimit(userData.user.id)
  if (!rl.allowed) {
    return new Response(JSON.stringify({ error: 'Terlalu banyak permintaan AI. Silakan tunggu sebentar.' }), {
      status: 429,
      headers: {
        ...CORS,
        'Content-Type': 'application/json',
        'Retry-After': String(rl.retryAfterSec),
      },
    })
  }

  if (!getGroqKey()) {
    return new Response(JSON.stringify({ error: 'Kunci layanan AI belum diatur di Secrets.' }), {
      status: 503,
      headers: { ...CORS, 'Content-Type': 'application/json' },
    })
  }

  // 3. Validasi JSON input (tanpa log isi pesan!)
  try {
    const body = await req.json()
    if (!body || typeof body !== 'object') {
      return new Response(JSON.stringify({ error: 'Payload JSON tidak valid.' }), {
        status: 400,
        headers: { ...CORS, 'Content-Type': 'application/json' },
      })
    }
    const { mode, ...rest } = body as Record<string, unknown>
    if (typeof mode !== 'string' || !modes[mode]) {
      return new Response(JSON.stringify({ error: 'Mode AI tidak dikenal.' }), {
        status: 400,
        headers: { ...CORS, 'Content-Type': 'application/json' },
      })
    }

    const result = await modes[mode](rest)
    return new Response(JSON.stringify(result), {
      status: 200,
      headers: { ...CORS, 'Content-Type': 'application/json' },
    })
  } catch {
    // Jangan pernah melog isi payload/pesan pengguna
    return new Response(JSON.stringify({ error: 'Gagal memproses analisis AI.' }), {
      status: 502,
      headers: { ...CORS, 'Content-Type': 'application/json' },
    })
  }
})
