// Vite Dev / Vercel Serverless Handler — AI Case Preparation Assistant
// Menerapkan redaksi PII, rate limit, validasi JSON ketat, dan TANPA log isi pesan pengguna.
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

export function redactPII(input) {
  if (input === null || input === undefined) return ''
  let text = String(input)
  text = text.replace(/\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g, '[EMAIL_DISAMARKAN]')
  text = text.replace(/\b\d{16}\b/g, '[NIK_DISAMARKAN]')
  text = text.replace(/(?:\+62|62|0)[\s-]?8\d{1,3}[\s-]?\d{3,4}[\s-]?\d{3,5}\b/g, '[TELEPON_DISAMARKAN]')
  text = text.replace(/\+\d{1,3}[\s-]?\d{2,4}[\s-]?\d{3,4}[\s-]?\d{3,5}\b/g, '[TELEPON_DISAMARKAN]')
  text = text.replace(/\b(?:\d[ -]?){13,19}\b/g, '[NOMOR_FINANSIAL_DISAMARKAN]')
  text = text.replace(/\b(?:\d{1,3}\.){3}\d{1,3}\b/g, '[IP_DISAMARKAN]')
  text = text.replace(/([?&](?:token|key|auth|sig|password|secret|k)=)[^&\s#]+/gi, '$1[DISAMARKAN]')
  text = text.replace(/\b(NIK|No\.?\s*KTP|No\.?\s*HP|No\.?\s*WA|Alamat\s*Rumah)\s*[:=]\s*[^\n,;]+/gi, '$1: [DATA_PRIBADI_DISAMARKAN]')
  return text
}

function getGroqKey() {
  return process.env.GROQ_API_KEY || ''
}

function getAllowedModels() {
  const raw =
    process.env.GROQ_MODELS ||
    [config.api.roles.casePrep, config.api.roles.fallback].filter(Boolean).join(',')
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
          json_schema: { name: 'case_prep_out', strict: true, schema },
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
  throw lastErr || new Error('Layanan AI sementara tidak tersedia.')
}

const obj = (properties) => ({
  type: 'object',
  properties,
  required: Object.keys(properties),
  additionalProperties: false,
})
const str = { type: 'string' }
const arr = (items) => ({ type: 'array', items })

const CASE_PREP_SCHEMA = obj({
  organized_chronology: arr(obj({ step: str, detail: str })),
  draft_report: str,
  preparation_checklist: arr(str),
  disclaimer: str,
})

const modes = {
  async case_prep({ chronology, platform, incidentType, corpusContext }) {
    const safeChronology = redactPII(String(chronology || '').slice(0, 3500))
    const safePlatform = redactPII(String(platform || 'Platform Digital').slice(0, 80))
    const safeIncident = redactPII(String(incidentType || 'Insiden KBGO').slice(0, 120))
    const safeCorpus = corpusContext
      ? `\nRUJUKAN RESMI TERVERIFIKASI:\n${String(corpusContext).slice(0, 2500)}`
      : '\nRUJUKAN RESMI TERVERIFIKASI: (kosong — JANGAN menyebut nomor pasal atau undang-undang tertentu).'

    const res = await chat(
      config.api.roles.casePrep,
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

export default async function handler(req, res) {
  if (req.method === 'OPTIONS') return res.status(204).end()
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' })
  const clientKey = String(req.headers?.['x-forwarded-for'] || req.socket?.remoteAddress || 'local')
  if (!checkRate(clientKey)) {
    return res.status(429).json({ error: 'Terlalu banyak permintaan AI. Silakan coba beberapa saat lagi.' })
  }
  if (!getGroqKey()) return res.status(503).json({ error: 'Layanan AI server belum dikonfigurasi.' })
  try {
    let parsedBody = req.body || {}
    if (typeof parsedBody === 'string') {
      parsedBody = parsedBody ? JSON.parse(parsedBody) : {}
    }
    const { mode, ...body } = parsedBody
    if (!modes[mode]) return res.status(400).json({ error: 'Mode AI tidak didukung.' })
    res.status(200).json(await modes[mode](body))
  } catch {
    res.status(502).json({ error: 'Gagal memproses permintaan AI.' })
  }
}
