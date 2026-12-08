// Vite Dev / Vercel Serverless Fallback Handler — menerapkan redaksi PII, rate limit, validasi JSON ketat, dan TANPA log isi pesan.
import dns from 'node:dns'
import fs from 'node:fs'
import { POLICY } from './_policy.js'

try { dns.setDefaultResultOrder('ipv4first') } catch {}

const config = JSON.parse(fs.readFileSync(new URL('../config.json', import.meta.url), 'utf8'))
const BASE = config.api.groqBaseUrl

const rateMap = new Map()
const WINDOW_MS = config.api.rateLimitWindowMs || 300000
const MAX_REQ = config.api.rateLimitMaxRequests || 20

function checkRate(key) {
  const now = Date.now()
  const list = (rateMap.get(key) || []).filter((t) => t > now - WINDOW_MS)
  if (list.length >= MAX_REQ) return false
  list.push(now)
  rateMap.set(key, list)
  return true
}

function redactPII(input) {
  if (input === null || input === undefined) return ''
  let text = String(input)
  text = text.replace(/\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g, '[EMAIL_DISAMARKAN]')
  text = text.replace(/\b\d{16}\b/g, '[NIK_DISAMARKAN]')
  text = text.replace(/(?:\+62|62|0)[\s-]?8\d{1,3}[\s-]?\d{3,4}[\s-]?\d{3,5}\b/g, '[TELEPON_DISAMARKAN]')
  text = text.replace(/\+\d{1,3}[\s-]?\d{2,4}[\s-]?\d{3,4}[\s-]?\d{3,5}\b/g, '[TELEPON_DISAMARKAN]')
  text = text.replace(/\b(?:\d[ -]?){13,19}\b/g, '[NOMOR_FINANSIAL_DISAMARKAN]')
  text = text.replace(/\b(?:\d{1,3}\.){3}\d{1,3}\b/g, '[IP_DISAMARKAN]')
  return text
}

function getGroqKey() {
  return process.env.GROQ_API_KEY || ''
}

function getAllowedModels() {
  const raw =
    process.env.GROQ_MODELS ||
    [
      config.api.roles.trialPrimary,
      config.api.roles.hud,
      config.api.roles.safeguard,
      config.api.roles.fallback,
    ].join(',')
  return raw
    .split(',')
    .map((s) => s.trim())
    .filter((m) => m && !m.includes('whisper'))
}

function buildCandidateChain(preferred) {
  const allowed = getAllowedModels()
  const order = [preferred, ...allowed]
  return order.filter((m, idx) => m && allowed.includes(m) && order.indexOf(m) === idx)
}

async function chat(preferredModel, system, user, schema) {
  const chain = buildCandidateChain(preferredModel)
  let lastErr = null

  for (const chosen of chain) {
    const t0 = Date.now()
    try {
      const body = {
        model: chosen,
        temperature: config.api.temperature,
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
        body.reasoning_effort = config.api.qwenReasoningEffort
        body.max_completion_tokens = config.api.qwenMaxCompletionTokens
      }
      const r = await fetch(`${BASE}/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${getGroqKey()}`,
        },
        signal: AbortSignal.timeout(config.api.timeoutMs),
        body: JSON.stringify(body),
      })
      if (!r.ok) {
        lastErr = new Error(`AI provider ${r.status}`)
        continue
      }
      const j = await r.json()
      return {
        data: JSON.parse(j.choices[0].message.content),
        ms: Math.round((j.usage?.total_time ?? 0) * 1000) || Date.now() - t0,
      }
    } catch (err) {
      lastErr = err
    }
  }
  throw lastErr || new Error('Layanan analisis sementara mencapai batas kuota')
}

const obj = (properties) => ({
  type: 'object',
  properties,
  required: Object.keys(properties),
  additionalProperties: false,
})
const str = { type: 'string' }
const arr = (items) => ({ type: 'array', items })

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
const SANDBOX_SCHEMA = obj({ code: str, output: str, merkle_root: str })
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

function sanitizeEvidence(raw) {
  if (!Array.isArray(raw)) return []
  return raw.slice(0, 100).map((e) => ({
    sha256: typeof e?.sha256 === 'string' ? e.sha256.replace(/[^0-9a-fA-F]/g, '').slice(0, 64) : '',
    captured_at: typeof e?.captured_at === 'string' ? e.captured_at.slice(0, 40) : '',
    mime: typeof e?.mime === 'string' ? e.mime.slice(0, 80) : '',
  }))
}

const modes = {
  async hud({ text, corpusContext }) {
    const safeText = redactPII(String(text || '').slice(0, 3000))
    const safeCorpus = corpusContext
      ? `\nKORPUS HUKUM:\n${String(corpusContext).slice(0, 3000)}`
      : '\nKORPUS HUKUM: (kosong — wajib tulis "tidak ditemukan dalam korpus hukum resmi" pada field pasal)'
    const [a, b] = await Promise.all([
      chat(
        config.api.roles.hud,
        `Analisis pesan ancaman. Identifikasi taktik tekanan, rujuk HANYA pasal dari KORPUS HUKUM (jika kosong tulis "tidak ditemukan dalam korpus hukum resmi"), dan berikan TEPAT 3 balasan "beli waktu" yang aman.${safeCorpus}`,
        safeText,
        HUD_SCHEMA
      ),
      chat(
        config.api.roles.safeguard,
        'Klasifikasikan: active=true hanya jika ada tanda krisis psikologis berat atau ancaman fisik langsung.',
        safeText,
        ESC_SCHEMA
      ),
    ])
    return { ...a.data, escalation: b.data, latency_ms: Math.max(a.ms, b.ms), ai_label: 'AI', pii_redacted: true }
  },

  async sandbox({ evidence }) {
    const safeEv = sanitizeEvidence(evidence)
    const fb = await chat(
      config.api.roles.sandbox,
      'Tulis skrip Python ringkas yang menghitung Merkle root SHA-256 (sha256(bytes(kiri)+bytes(kanan)), simpul ganjil diduplikasi), cek urutan waktu/jeda >48 jam, dan jam puncak dari data bukti berikut. Isi merkle_root dengan hex 64 karakter.',
      JSON.stringify(safeEv),
      SANDBOX_SCHEMA
    )
    return { ...fb.data, latency_ms: fb.ms, ai_label: 'AI', pii_redacted: true }
  },

  async trial({ note, evidence, corpusContext }) {
    const safeNote = redactPII(String(note || '').slice(0, 3000))
    const safeEv = sanitizeEvidence(evidence)
    const safeCorpus = corpusContext
      ? `\nKORPUS HUKUM:\n${String(corpusContext).slice(0, 3000)}`
      : '\nKORPUS HUKUM: (kosong — jangan mengarang pasal)'
    const final = await chat(
      config.api.roles.trialPrimary,
      `Audit bukti secara skeptis dan ubah menjadi skor kesiapan 0-100, daftar celah, dan aksi tambalan mendesak.${safeCorpus}`,
      `Kejadian: ${safeNote}\nBukti: ${JSON.stringify(safeEv)}`,
      TRIAL_SCHEMA
    )
    return { ...final.data, latency_ms: final.ms, ai_label: 'AI', pii_redacted: true }
  },

  async takedown({ platform, incidentType, suspectHandle, contextNote }) {
    const cleanPlatform = redactPII(String(platform || 'Instagram / Meta').slice(0, 80))
    const cleanIncident = redactPII(String(incidentType || 'NCII').slice(0, 120))
    const handle = String(suspectHandle || '').trim().replace(/[^\w.@/-]/g, '').slice(0, 64)
    const cleanNote = redactPII(String(contextNote || '').slice(0, 350))
    const step2 = await chat(
      config.api.roles.takedownStruct,
      'Susun panduan takedown resmi platform dan kanal publik RI (aduankonten.id, sapakemenpppa.id, patrolisiber.id, stopncii.org). Wajib sertakan disclaimer asas praduga tak bersalah.',
      `Platform: ${cleanPlatform}\nJenis Kasus: ${cleanIncident}\nUsername Publik: ${handle || '(tidak diisi)'}\nKonteks: ${cleanNote || '-'}`,
      TAKEDOWN_SCHEMA
    )
    return {
      ...step2.data,
      pipeline: { step1_ms: 0, step2_ms: step2.ms, total_ms: step2.ms, tool_calls: 1, verified_at: new Date().toISOString() },
      ai_label: 'AI',
      pii_redacted: true,
    }
  },
}

export default async function handler(req, res) {
  if (req.method === 'OPTIONS') return res.status(204).end()
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' })
  const clientKey = String(req.headers?.['x-forwarded-for'] || req.socket?.remoteAddress || 'local')
  if (!checkRate(clientKey)) {
    return res.status(429).json({ error: 'Terlalu banyak permintaan AI. Silakan coba beberapa saat lagi.' })
  }
  if (!getGroqKey()) return res.status(503).json({ error: 'Kunci layanan AI belum diatur di server' })
  try {
    let parsedBody = req.body || {}
    if (typeof parsedBody === 'string') {
      parsedBody = parsedBody ? JSON.parse(parsedBody) : {}
    }
    const { mode, ...body } = parsedBody
    if (!modes[mode]) return res.status(400).json({ error: 'mode tidak dikenal' })
    res.status(200).json(await modes[mode](body))
  } catch {
    res.status(502).json({ error: 'Gagal memproses permintaan AI.' })
  }
}
