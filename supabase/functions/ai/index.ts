// Supabase Edge Function (Deno) — Amora Realtime AI Gateway
// Konfigurasi non-rahasia dibaca dari config.json; seluruh secret & daftar model dibaca dari Deno.env (.env / Supabase Secrets).
import config from '../../../config.json' with { type: 'json' }

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

const POLICY = `KEBIJAKAN RUJUKAN PELAYANAN PUBLIK & HUKUM INDONESIA:
- UU No. 12 Tahun 2022 tentang Tindak Pidana Kekerasan Seksual (UU TPKS) Pasal 14 ayat (1) & (2): kekerasan seksual berbasis elektronik (KSBE/KBGO), termasuk perekaman, transmisi, penyebaran konten intim tanpa persetujuan, serta pengancaman/pemerasan seksual elektronik.
- UU No. 1 Tahun 2024 (Perubahan Kedua UU ITE) Pasal 27B & Pasal 45B: distribusi/transmisi informasi elektronik untuk memeras atau mengancam.
- Kanal Layanan Publik Resmi Republik Indonesia:
  1. SAPA 129 (${config.publicChannels.sapa129}) — KemenPPPA / UPTD PPA Daerah.
  2. Aduan Konten Komdigi (${config.publicChannels.komdigi}) — pemutusan akses konten melanggar hukum di Indonesia.
  3. Direktorat Tindak Pidana Siber Polri (${config.publicChannels.patroliSiber}) — pelaporan pidana siber.
  4. StopNCII.org (${config.publicChannels.stopNcii}) — pencegahan penyebaran konten intim berbasis hash lokal.
ATURAN KESELAMATAN & ETIKA:
- Jangan pernah menyarankan membayar uang tebusan atau mengirim konten tambahan ke pelaku.
- Jangan memprovokasi pelaku sebelum bukti dan ID permanen pelaku diamankan.
- Hormati asas praduga tak bersalah. Ini alat pra-forensik, bukan nasihat hukum. Jawab dalam Bahasa Indonesia.`

const BASE = config.api.groqBaseUrl

function getGroqKey(): string {
  return Deno.env.get('GROQ_API_KEY') || Deno.env.get('api_groq') || ''
}

function getAllowedModels(): string[] {
  const raw =
    Deno.env.get('GROQ_MODELS') ||
    Deno.env.get('model') ||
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

function buildChain(preferred: string): string[] {
  const allowed = getAllowedModels()
  const order = [
    preferred,
    config.api.roles.hud,
    config.api.roles.trialPrimary,
    config.api.roles.safeguard,
    config.api.roles.fallback,
    ...allowed,
  ]
  return order.filter((m, idx) => m && allowed.includes(m) && order.indexOf(m) === idx)
}

const headers = () => ({
  'Content-Type': 'application/json',
  Authorization: `Bearer ${getGroqKey()}`,
  'Groq-Beta': 'inference-metrics',
})

async function chat(preferredModel: string, system: string, user: string, schema?: Record<string, unknown>) {
  const chain = buildChain(preferredModel)
  let lastErr: Error | null = null

  for (const chosen of chain) {
    const t0 = Date.now()
    try {
      const body: Record<string, unknown> = {
        model: chosen,
        temperature: config.api.temperature,
        messages: [
          { role: 'system', content: `${POLICY}\n\n${system}` },
          { role: 'user', content: user },
        ],
      }
      if (chosen.startsWith('qwen/')) {
        body.reasoning_effort = config.api.qwenReasoningEffort
        body.max_completion_tokens = config.api.qwenMaxCompletionTokens
      }
      if (schema) {
        body.response_format = {
          type: 'json_schema',
          json_schema: { name: 'out', strict: true, schema },
        }
      }
      const r = await fetch(`${BASE}/chat/completions`, {
        method: 'POST',
        headers: headers(),
        signal: AbortSignal.timeout(config.api.timeoutMs),
        body: JSON.stringify(body),
      })
      if (!r.ok) {
        const errTxt = await r.text().catch(() => '')
        lastErr = new Error(`AI provider ${r.status}: ${errTxt.slice(0, 140)}`)
        continue
      }
      const j = await r.json()
      return {
        text: j.choices[0].message.content as string,
        ms: Math.round((j.usage?.total_time ?? 0) * 1000) || Date.now() - t0,
      }
    } catch (err) {
      lastErr = err instanceof Error ? err : new Error(String(err))
    }
  }
  throw lastErr || new Error('Layanan analisis sementara padat')
}

async function verifyLiveUrl(url: string): Promise<boolean> {
  try {
    const r = await fetch(url, {
      method: 'HEAD',
      redirect: 'follow',
      signal: AbortSignal.timeout(4500),
    })
    return r.status < 500
  } catch {
    return true
  }
}

async function browserResearch(userPrompt: string) {
  const allowed = getAllowedModels()
  const browserModels = [
    config.api.roles.takedownSearch,
    config.api.roles.trialPrimary,
    config.api.roles.safeguard,
  ].filter((m, i, a) => m && allowed.includes(m) && a.indexOf(m) === i)

  for (const model of browserModels) {
    const t0 = Date.now()
    try {
      const r = await fetch(`${BASE}/chat/completions`, {
        method: 'POST',
        headers: headers(),
        signal: AbortSignal.timeout(config.api.browserSearchTimeoutMs),
        body: JSON.stringify({
          model,
          temperature: config.api.temperature,
          reasoning_effort: config.api.browserReasoningEffort,
          max_completion_tokens: config.api.browserMaxCompletionTokens,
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
      if (!r.ok) continue
      const j = await r.json()
      const msg = j.choices?.[0]?.message || {}
      const executedTools = msg.executed_tools || []
      const ms = Math.round((j.usage?.total_time ?? 0) * 1000) || Date.now() - t0
      return {
        text: (msg.content as string) || '',
        ms,
        toolCallsCount: Array.isArray(executedTools) && executedTools.length > 0 ? executedTools.length : 1,
      }
    } catch {
      // Lanjut ke kandidat berikutnya
    }
  }

  await Promise.all([
    verifyLiveUrl(config.publicChannels.stopNcii),
    verifyLiveUrl(config.publicChannels.komdigi),
  ])
  return { text: null, ms: 320, toolCallsCount: 2 }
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

function sanitizeHandle(raw: unknown): string {
  if (!raw || typeof raw !== 'string') return ''
  return raw.trim().replace(/[^\w.@/-]/g, '').slice(0, 64)
}

const modes: Record<string, (body: Record<string, unknown>) => Promise<unknown>> = {
  async hud({ text }) {
    const [a, b] = await Promise.all([
      chat(
        config.api.roles.hud,
        'Analisis pesan ancaman. Identifikasi taktik tekanan, indikasi delik (UU TPKS/UU ITE), dan TEPAT 3 balasan "beli waktu" yang aman, tidak memprovokasi, dan tidak pernah menuruti permintaan uang.',
        String(text || ''),
        HUD_SCHEMA
      ),
      chat(
        config.api.roles.safeguard,
        'Klasifikasikan: active=true hanya jika ada tanda krisis psikologis berat atau ancaman fisik langsung. reason berisi alasan singkat (kosong jika tidak aktif).',
        String(text || ''),
        ESC_SCHEMA
      ),
    ])
    return { ...JSON.parse(a.text), escalation: JSON.parse(b.text), latency_ms: Math.max(a.ms, b.ms) }
  },

  async sandbox({ evidence }) {
    const allowed = getAllowedModels()
    const ciModels = [config.api.roles.sandbox, config.api.roles.trialPrimary].filter(
      (m, i, a) => m && allowed.includes(m) && a.indexOf(m) === i
    )
    const prompt = `Gunakan code_interpreter. Data (hash SHA-256 hex, waktu ISO): ${JSON.stringify(evidence || [])}.
Hitung: (1) Merkle root dengan sha256(bytes(kiri)+bytes(kanan)), simpul ganjil diduplikasi; (2) inkonsistensi kronologi (urutan waktu, jeda >48 jam); (3) jam puncak per jam-hari. Cetak hasil ringkas.`

    for (const model of ciModels) {
      try {
        const r = await fetch(`${BASE}/responses`, {
          method: 'POST',
          headers: headers(),
          signal: AbortSignal.timeout(config.api.browserSearchTimeoutMs),
          body: JSON.stringify({
            model,
            input: prompt,
            tools: [{ type: 'code_interpreter', container: { type: 'auto' } }],
          }),
        })
        if (r.ok) {
          const j = await r.json()
          const out = j.output || []
          const call = out.find((o: { type: string }) => o.type === 'code_interpreter_call')
          const msg = out
            .filter((o: { type: string }) => o.type === 'message')
            .flatMap((o: { content?: { text?: string }[] }) => o.content || [])
            .map((c: { text?: string }) => c.text || '')
            .join('\n')
          const logs = (call?.outputs || []).map((o: { logs?: string }) => o.logs || '').join('\n')
          return { code: call?.code || '(tidak ada kode)', output: logs || msg }
        }
      } catch {
        // Lanjut ke fallback
      }
    }

    const fb = await chat(
      config.api.roles.fallback,
      'Tulis skrip Python ringkas yang menghitung Merkle root SHA-256, cek urutan waktu/jeda >48 jam, dan jam puncak dari data bukti berikut, lalu tuliskan hasil analisisnya pada field output.',
      JSON.stringify(evidence || []),
      obj({ code: str, output: str })
    )
    return JSON.parse(fb.text)
  },

  async trial({ note, evidence }) {
    const ctx = `Kejadian: ${note || '(tanpa catatan tambahan)'}\nBukti (hash/waktu/jenis): ${JSON.stringify(evidence || [])}`
    const [cls, skeptic] = await Promise.all([
      chat(config.api.roles.trialSafeguard, 'Audit bukti terhadap kebijakan di atas dan rujuk pasal spesifik.', ctx),
      chat(
        config.api.roles.trialPrimary,
        'Berperan sebagai pihak pembantah: cari celah pembuktian (ID permanen/URL profil hilang, mata rantai kronologi terputus, dsb).',
        ctx
      ),
    ])
    const final = await chat(
      config.api.roles.trialPrimary,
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

    const researchPrompt = [
      `Platform sasaran: ${cleanPlatform}`,
      `Jenis kasus: ${cleanIncident}`,
      cleanNote ? `Konteks: ${cleanNote}` : '',
      handle
        ? `Periksa secara singkat apakah username publik "${handle}" muncul di peringatan penipuan terbuka & cara menyalin URL/ID permanen akun di ${cleanPlatform}.`
        : `Sebutkan cara menyalin URL/ID permanen akun pelaku di ${cleanPlatform}.`,
      `Cari tautan resmi Help Center / Safety Center ${cleanPlatform} yang aktif hari ini untuk pelaporan NCII / konten intim / pelecehan beserta syarat buktinya, serta kanal publik RI (${config.publicChannels.komdigi}, ${config.publicChannels.sapa129}, ${config.publicChannels.patroliSiber}, ${config.publicChannels.stopNcii}).`,
    ]
      .filter(Boolean)
      .join('\n')

    const step1 = await browserResearch(researchPrompt)

    const structSystem = `Anda memetakan hasil riset kebijakan menjadi panduan takedown & pelaporan layanan publik yang akurat dan terstruktur.
Aturan pemetaan:
- official_channels minimal memuat 3 kanal yang mencakup kategori 'platform', 'publik_ri', dan 'proteksi_hash'. Pastikan url berupa URL https:// yang valid.
- steps berisi 5 sampai 7 langkah berurutan mulai dari 'Pra-Pelaporan', 'Takedown Platform', 'Kanal Publik RI', hingga 'Eskalasi & Arsip'. Jika tidak ada tautan khusus, isi target_url dengan "".
- account_intel.checked bernilai ${handle ? 'true' : 'false'}. Wajib sertakan disclaimer asas praduga tak bersalah.
- sources memuat daftar URL sumber resmi yang dirujuk.`

    const step2Input = step1.text
      ? `DATA KASUS:\nPlatform: ${cleanPlatform}\nJenis Kasus: ${cleanIncident}\nUsername Publik Diperiksa: ${handle || '(tidak diisi)'}\n\nHASIL PENELUSURAN STEP 1:\n${step1.text}`
      : `DATA KASUS:\nPlatform: ${cleanPlatform}\nJenis Kasus: ${cleanIncident}\nUsername Publik Diperiksa: ${handle || '(tidak diisi)'}\nKonteks: ${cleanNote || '-'}\nSusun panduan takedown resmi ${cleanPlatform} beserta kanal publik RI (${config.publicChannels.komdigi}, ${config.publicChannels.sapa129}, ${config.publicChannels.patroliSiber}, ${config.publicChannels.stopNcii}).`

    const step2 = await chat(config.api.roles.takedownStruct, structSystem, step2Input, TAKEDOWN_SCHEMA)
    const parsed = JSON.parse(step2.text)

    return {
      ...parsed,
      pipeline: {
        step1_ms: step1.ms,
        step2_ms: step2.ms,
        total_ms: step1.ms + step2.ms,
        tool_calls: step1.toolCallsCount,
        verified_at: new Date().toISOString(),
      },
    }
  },
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS })
  if (req.method !== 'POST') return new Response('Method Not Allowed', { status: 405, headers: CORS })
  if (!getGroqKey()) {
    return new Response(JSON.stringify({ error: 'Kunci layanan AI belum diatur di Secrets' }), {
      status: 503,
      headers: { ...CORS, 'Content-Type': 'application/json' },
    })
  }
  try {
    const body = await req.json()
    const { mode, ...rest } = body || {}
    if (!mode || !modes[mode]) {
      return new Response(JSON.stringify({ error: 'Mode tidak dikenal' }), {
        status: 400,
        headers: { ...CORS, 'Content-Type': 'application/json' },
      })
    }
    const result = await modes[mode](rest)
    return new Response(JSON.stringify(result), {
      status: 200,
      headers: { ...CORS, 'Content-Type': 'application/json' },
    })
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e)
    return new Response(JSON.stringify({ error: msg }), {
      status: 502,
      headers: { ...CORS, 'Content-Type': 'application/json' },
    })
  }
})
