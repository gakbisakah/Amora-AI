// Supabase Edge Function (Deno) — AI Case Preparation Assistant Proxy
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

const POLICY = `KEBIJAKAN KESELAMATAN AI CASE PREPARATION ASSISTANT (AMORA AI):
- Tugas Anda HANYA merapikan kronologi kejadian, menyusun draf laporan awal yang dapat diedit, dan membuat daftar periksa persiapan pelaporan.
- DILARANG menentukan kesalahan atau membuat putusan hukum.
- DILARANG mendiagnosis kondisi kesehatan mental.
- DILARANG menjamin keberhasilan takedown atau proses hukum.
- DILARANG membuat pesan balasan untuk pelaku.
- DILARANG mengarang nomor pasal atau undang-undang di luar rujukan resmi terverifikasi yang diberikan pada prompt.
- Jawab dalam Bahasa Indonesia yang tenang, objektif, dan jelas.`

function getGroqKey(): string {
  return Deno.env.get('GROQ_API_KEY') || ''
}

function getAllowedModels(): string[] {
  const raw = Deno.env.get('GROQ_MODELS') || 'openai/gpt-oss-20b,qwen/qwen3.8-27b'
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
          json_schema: { name: 'case_prep_out', strict: true, schema },
        },
      }
      if (chosen.startsWith('qwen/')) {
        body.reasoning_effort = 'none'
        body.max_completion_tokens = 1800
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
  throw lastErr || new Error('Layanan AI sementara tidak tersedia')
}

const obj = (properties: Record<string, unknown>) => ({
  type: 'object',
  properties,
  required: Object.keys(properties),
  additionalProperties: false,
})
const str = { type: 'string' }
const arr = (items: Record<string, unknown>) => ({ type: 'array', items })

const CASE_PREP_SCHEMA = obj({
  organized_chronology: arr(obj({ step: str, detail: str })),
  draft_report: str,
  preparation_checklist: arr(str),
  disclaimer: str,
})

const modes: Record<string, (body: Record<string, unknown>) => Promise<Record<string, unknown>>> = {
  async case_prep({ chronology, platform, incidentType, corpusContext }) {
    const safeChronology = redactPII(String(chronology || '').slice(0, 3500))
    const safePlatform = redactPII(String(platform || 'Platform Digital').slice(0, 80))
    const safeIncident = redactPII(String(incidentType || 'Insiden KBGO').slice(0, 120))
    const safeCorpus = corpusContext
      ? `\nRUJUKAN RESMI TERVERIFIKASI:\n${String(corpusContext).slice(0, 2500)}`
      : '\nRUJUKAN RESMI TERVERIFIKASI: (kosong — JANGAN menyebut nomor pasal atau undang-undang tertentu).'

    const res = await chat(
      'openai/gpt-oss-20b',
      `Susun kronologi kejadian yang rapi dari cerita pelapor, buat draf laporan awal yang objektif dan dapat diedit, serta berikan 4-6 poin daftar periksa persiapan bukti & pelaporan.${safeCorpus}`,
      `Platform: ${safePlatform}\nKategori: ${safeIncident}\nKronologi (PII telah disamarkan):\n${safeChronology}`,
      CASE_PREP_SCHEMA
    )
    return {
      ...res.data,
      redacted_input: safeChronology,
      latency_ms: res.ms,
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
    return new Response(JSON.stringify({ error: 'Gagal memproses permintaan AI.' }), {
      status: 502,
      headers: { ...CORS, 'Content-Type': 'application/json' },
    })
  }
})
