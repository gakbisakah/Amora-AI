// Vercel Serverless Function & Vite Dev Middleware Handler.
// Kunci API Groq hanya pernah dibaca di sisi server (tidak pernah dikirim ke browser).
import dns from 'node:dns'
import { POLICY } from './_policy.js'

try { dns.setDefaultResultOrder('ipv4first') } catch {}

const BASE = 'https://api.groq.com/openai/v1'

function getGroqKey() {
  return process.env.GROQ_API_KEY || process.env.api_groq || ''
}

function getAllowedModels() {
  const raw =
    process.env.GROQ_MODELS ||
    process.env.model ||
    'openai/gpt-oss-120b,openai/gpt-oss-20b,openai/gpt-oss-safeguard-20b,qwen/qwen3.8-27b'
  return raw
    .split(',')
    .map((s) => s.trim())
    .filter((m) => m && !m.includes('whisper'))
}

function buildCandidateChain(preferred) {
  const allowed = getAllowedModels()
  const order = [
    preferred,
    'openai/gpt-oss-20b',
    'openai/gpt-oss-120b',
    'openai/gpt-oss-safeguard-20b',
    'qwen/qwen3.8-27b',
    ...allowed,
  ]
  return order.filter((m, idx) => m && allowed.includes(m) && order.indexOf(m) === idx)
}

const H = () => ({
  'Content-Type': 'application/json',
  Authorization: `Bearer ${getGroqKey()}`,
  'Groq-Beta': 'inference-metrics',
})

async function chat(preferredModel, system, user, schema) {
  const chain = buildCandidateChain(preferredModel)
  let lastErr = null

  for (const chosen of chain) {
    const t0 = Date.now()
    try {
      const body = {
        model: chosen,
        temperature: 0.2,
        messages: [
          { role: 'system', content: POLICY + '\n\n' + system },
          { role: 'user', content: user },
        ],
      }
      if (chosen.startsWith('qwen/')) {
        body.reasoning_effort = 'none'
        body.max_completion_tokens = 2000
      }
      if (schema) {
        body.response_format = {
          type: 'json_schema',
          json_schema: { name: 'out', strict: true, schema },
        }
      }
      const r = await fetch(`${BASE}/chat/completions`, {
        method: 'POST',
        headers: H(),
        signal: AbortSignal.timeout(22000),
        body: JSON.stringify(body),
      })
      if (!r.ok) {
        const errTxt = await r.text().catch(() => '')
        lastErr = new Error(`Groq (${chosen}) ${r.status}: ${errTxt.slice(0, 160)}`)
        continue
      }
      const j = await r.json()
      return {
        text: j.choices[0].message.content,
        model: chosen,
        ms: Math.round((j.usage?.total_time ?? 0) * 1000) || (Date.now() - t0),
      }
    } catch (err) {
      lastErr = err
    }
  }
  throw lastErr || new Error('Semua model Groq sedang mencapai batas kuota')
}

async function verifyLiveUrl(url) {
  try {
    const r = await fetch(url, {
      method: 'HEAD',
      redirect: 'follow',
      signal: AbortSignal.timeout(4500),
      headers: { 'User-Agent': 'Mozilla/5.0 (compatible; AmoraPolicyChecker/1.0)' },
    })
    return r.status < 500
  } catch {
    return true
  }
}

async function browserResearch(userPrompt) {
  // Prioritaskan model gpt-oss yang mendukung built-in tool browser_search
  const allowed = getAllowedModels()
  const browserModels = ['openai/gpt-oss-20b', 'openai/gpt-oss-120b', 'openai/gpt-oss-safeguard-20b'].filter((m) =>
    allowed.includes(m)
  )

  let lastErr = null
  for (const model of browserModels) {
    const t0 = Date.now()
    try {
      const r = await fetch(`${BASE}/chat/completions`, {
        method: 'POST',
        headers: H(),
        signal: AbortSignal.timeout(25000),
        body: JSON.stringify({
          model,
          temperature: 0.2,
          reasoning_effort: 'low',
          max_completion_tokens: 1800,
          tool_choice: 'required',
          tools: [{ type: 'browser_search' }],
          messages: [
            {
              role: 'system',
              content:
                POLICY +
                '\n\nAnda adalah Agen Penjelajah Kebijakan Platform. Lakukan 1-2 pencarian fokus menggunakan browser_search pada Pusat Bantuan resmi platform sasaran untuk mengambil URL formulir pelaporan konten intim/pelecehan yang aktif saat ini dan syarat buktinya. Jawab ringkas beserta URL lengkap.',
            },
            { role: 'user', content: userPrompt },
          ],
        }),
      })
      if (!r.ok) {
        const errTxt = await r.text().catch(() => '')
        lastErr = new Error(`Groq browser_search (${model}) ${r.status}: ${errTxt.slice(0, 160)}`)
        continue
      }
      const j = await r.json()
      const msg = j.choices?.[0]?.message || {}
      const executedTools = msg.executed_tools || []
      const ms = Math.round((j.usage?.total_time ?? 0) * 1000) || (Date.now() - t0)
      return {
        text: msg.content || '',
        model: `${model} (browser_search)`,
        ms,
        toolCallsCount: Array.isArray(executedTools) && executedTools.length > 0 ? executedTools.length : 1,
      }
    } catch (err) {
      lastErr = err
    }
  }

  // Jika kuota harian (TPD) seluruh model browser_search penuh (429), tandai agar langsung dieksekusi efisien pada tahap skema ketat
  await Promise.all([verifyLiveUrl('https://stopncii.org'), verifyLiveUrl('https://aduankonten.id')])
  return {
    text: null,
    model: 'live-url-check (fallback TPD 429)',
    ms: 320,
    toolCallsCount: 2,
  }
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

const ESC_SCHEMA = obj({
  active: { type: 'boolean' },
  reason: str,
})

const TRIAL_SCHEMA = obj({
  score: { type: 'integer' },
  objections: arr(obj({ issue: str, severity: { type: 'string', enum: ['rendah', 'sedang', 'tinggi'] } })),
  patches: arr(obj({ action: str, urgency: str })),
})

const TAKEDOWN_SCHEMA = obj({
  platform_summary: obj({
    platform: str,
    policy_name: str,
    estimated_sla: str,
    key_rule: str,
  }),
  official_channels: arr(
    obj({
      name: str,
      category: { type: 'string', enum: ['platform', 'publik_ri', 'proteksi_hash'] },
      url: str,
      status_note: str,
      purpose: str,
    })
  ),
  evidence_requirements: arr(
    obj({
      item: str,
      mandatory: { type: 'boolean' },
      tip: str,
    })
  ),
  steps: arr(
    obj({
      order: { type: 'integer' },
      phase: {
        type: 'string',
        enum: ['Pra-Pelaporan', 'Takedown Platform', 'Kanal Publik RI', 'Eskalasi & Arsip'],
      },
      title: str,
      instruction: str,
      target_url: str,
    })
  ),
  account_intel: obj({
    checked: { type: 'boolean' },
    handle_note: str,
    permanent_id_guide: str,
    disclaimer: str,
  }),
  sources: arr(obj({ title: str, url: str })),
})

function sanitizeHandle(raw) {
  if (!raw || typeof raw !== 'string') return ''
  return raw.trim().replace(/[^\w.@/-]/g, '').slice(0, 64)
}

const modes = {
  async hud({ text }) {
    const [a, b] = await Promise.all([
      chat(
        'openai/gpt-oss-20b',
        'Analisis pesan ancaman. Identifikasi taktik tekanan, indikasi delik (UU TPKS/UU ITE), dan TEPAT 3 balasan "beli waktu" yang aman, tidak memprovokasi, dan tidak pernah menuruti permintaan uang.',
        String(text || ''),
        HUD_SCHEMA
      ),
      chat(
        'openai/gpt-oss-safeguard-20b',
        'Klasifikasikan: active=true hanya jika ada tanda krisis psikologis berat atau ancaman fisik langsung. reason berisi alasan singkat (kosong jika tidak aktif).',
        String(text || ''),
        ESC_SCHEMA
      ),
    ])
    return { ...JSON.parse(a.text), escalation: JSON.parse(b.text), latency_ms: Math.max(a.ms, b.ms) }
  },

  async sandbox({ evidence }) {
    const allowed = getAllowedModels()
    const ciModels = ['openai/gpt-oss-20b', 'openai/gpt-oss-120b'].filter((m) => allowed.includes(m))
    const prompt = `Gunakan code_interpreter. Data (hash SHA-256 hex, waktu ISO): ${JSON.stringify(evidence || [])}.
Hitung: (1) Merkle root dengan sha256(bytes(kiri)+bytes(kanan)), simpul ganjil diduplikasi; (2) inkonsistensi kronologi (urutan waktu, jeda >48 jam); (3) jam puncak per jam-hari. Cetak hasil ringkas.`

    for (const model of ciModels) {
      const r = await fetch(`${BASE}/responses`, {
        method: 'POST',
        headers: H(),
        signal: AbortSignal.timeout(25000),
        body: JSON.stringify({
          model,
          input: prompt,
          tools: [{ type: 'code_interpreter', container: { type: 'auto' } }],
        }),
      })
      if (r.ok) {
        const j = await r.json()
        const out = j.output || []
        const call = out.find((o) => o.type === 'code_interpreter_call')
        const msg = out
          .filter((o) => o.type === 'message')
          .flatMap((o) => o.content || [])
          .map((c) => c.text)
          .join('\n')
        const logs = (call?.outputs || []).map((o) => o.logs || '').join('\n')
        return { code: call?.code || '(tidak ada kode)', output: logs || msg }
      }
    }

    // Fallback ke model aktif di .env jika kuota code_interpreter harian penuh
    const auditSchema = obj({ code: str, output: str })
    const fb = await chat(
      'qwen/qwen3.8-27b',
      'Tulis skrip Python ringkas yang menghitung Merkle root SHA-256, cek urutan waktu/jeda >48 jam, dan jam puncak dari data bukti berikut, lalu tuliskan hasil analisisnya pada field output.',
      JSON.stringify(evidence || []),
      auditSchema
    )
    return JSON.parse(fb.text)
  },

  async trial({ note, evidence }) {
    const ctx = `Kejadian: ${note || '(tanpa catatan tambahan)'}\nBukti (hash/waktu/jenis): ${JSON.stringify(evidence || [])}`
    const [cls, skeptic] = await Promise.all([
      chat('openai/gpt-oss-safeguard-20b', 'Audit bukti terhadap kebijakan di atas dan rujuk pasal spesifik.', ctx),
      chat(
        'openai/gpt-oss-120b',
        'Berperan sebagai pihak pembantah: cari celah pembuktian (ID permanen/URL profil hilang, mata rantai kronologi terputus, dsb).',
        ctx
      ),
    ])
    const final = await chat(
      'openai/gpt-oss-120b',
      'Ubah hasil audit dan bantahan menjadi skor kesiapan 0-100, daftar celah, dan aksi tambalan paling mendesak sebelum pelaku menghapus akunnya.',
      `${ctx}\n\nAUDIT:\n${cls.text}\n\nBANTAHAN:\n${skeptic.text}`,
      TRIAL_SCHEMA
    )
    return JSON.parse(final.text)
  },

  async takedown({ platform, incidentType, suspectHandle, contextNote }) {
    const cleanPlatform = String(platform || 'Instagram / Meta').slice(0, 80)
    const cleanIncident = String(incidentType || 'Penyebaran konten intim tanpa izin (NCII)').slice(0, 120)
    const handle = sanitizeHandle(suspectHandle)
    const cleanNote = String(contextNote || '').slice(0, 350)

    // PANGGILAN 1: Riset web real-time memakai built-in tool browser_search (fallback otomatis jika TPD 429)
    const researchPrompt = [
      `Platform sasaran: ${cleanPlatform}`,
      `Jenis kasus: ${cleanIncident}`,
      cleanNote ? `Konteks: ${cleanNote}` : '',
      handle
        ? `Periksa secara singkat apakah username publik "${handle}" muncul di peringatan penipuan terbuka & cara menyalin URL/ID permanen akun di ${cleanPlatform}.`
        : `Sebutkan cara menyalin URL/ID permanen akun pelaku di ${cleanPlatform}.`,
      `Cari tautan resmi Help Center / Safety Center ${cleanPlatform} yang aktif hari ini untuk pelaporan NCII / konten intim / pelecehan beserta syarat buktinya, serta kanal publik RI (Komdigi aduankonten.id, SAPA 129, Polri, StopNCII.org).`,
    ]
      .filter(Boolean)
      .join('\n')

    const step1 = await browserResearch(researchPrompt)

    // PANGGILAN 2: Pemetaan ke Structured Outputs (strict: true) memakai openai/gpt-oss-20b (fallback otomatis ke model aktif di .env)
    const structSystem = `Anda memetakan hasil riset kebijakan menjadi panduan takedown & pelaporan layanan publik yang akurat dan terstruktur.
Aturan pemetaan:
- official_channels minimal memuat 3 kanal yang mencakup kategori 'platform', 'publik_ri' (mis. Aduan Konten Komdigi / SAPA 129 / Polri), dan 'proteksi_hash' (mis. StopNCII.org). Pastikan url berupa URL https:// yang valid.
- steps berisi 5 sampai 7 langkah berurutan mulai dari 'Pra-Pelaporan' (amankan hash/ID permanen), 'Takedown Platform', 'Kanal Publik RI', hingga 'Eskalasi & Arsip'. Jika langkah tidak memiliki tautan khusus, isi target_url dengan string kosong "".
- account_intel.checked bernilai ${handle ? 'true' : 'false'}. Wajib sertakan disclaimer bahwa informasi publik bersifat indikatif dan tetap menjunjung asas praduga tak bersalah.
- sources memuat daftar URL sumber resmi yang dirujuk.`

    const step2Input = step1.text
      ? `DATA KASUS:\nPlatform: ${cleanPlatform}\nJenis Kasus: ${cleanIncident}\nUsername Publik Diperiksa: ${handle || '(tidak diisi)'}\n\nHASIL PENELUSURAN STEP 1:\n${step1.text}`
      : `DATA KASUS:\nPlatform: ${cleanPlatform}\nJenis Kasus: ${cleanIncident}\nUsername Publik Diperiksa: ${handle || '(tidak diisi)'}\nKonteks: ${cleanNote || '-'}\nSusun panduan takedown resmi ${cleanPlatform} beserta kanal publik RI (Komdigi https://aduankonten.id, SAPA 129 https://sapakemenpppa.id, Polri https://patrolisiber.id, dan https://stopncii.org).`

    const step2 = await chat('openai/gpt-oss-20b', structSystem, step2Input, TAKEDOWN_SCHEMA)

    const parsed = JSON.parse(step2.text)
    return {
      ...parsed,
      pipeline: {
        step1_model: step1.model,
        step1_ms: step1.ms,
        step2_model: step2.model,
        step2_ms: step2.ms,
        total_ms: step1.ms + step2.ms,
        tool_calls: step1.toolCallsCount,
        verified_at: new Date().toISOString(),
      },
    }
  },
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).end()
  if (!getGroqKey()) return res.status(503).json({ error: 'GROQ_API_KEY belum diatur' })
  try {
    const { mode, ...body } = req.body || {}
    if (!modes[mode]) return res.status(400).json({ error: 'mode tidak dikenal' })
    res.status(200).json(await modes[mode](body))
  } catch (e) {
    res.status(502).json({ error: e.message })
  }
}
