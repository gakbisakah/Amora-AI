// Vite Dev / Vercel Serverless Handler — Real-time Visitor & Activity Monitor API (/api/monitor)
// Proteksi baca & hapus dengan kode akses monitor (default: 0606).

const MONITOR_PASSCODE = process.env.MONITOR_PASSCODE || '0606'
const MAX_MEM_SESSIONS = 250
const MAX_MEM_EVENTS = 600

// In-memory store (fallback untuk Vite dev server & saat tabel Supabase belum dimigrasi)
const memSessions = new Map()
const memEvents = []

function getHeader(req, name) {
  const val = req.headers?.[name] || req.headers?.[name.toLowerCase()]
  if (Array.isArray(val)) return val[0] || ''
  return typeof val === 'string' ? val : ''
}

function decodeHeaderValue(raw) {
  if (!raw) return ''
  try {
    return decodeURIComponent(raw)
  } catch {
    return raw
  }
}

function extractClientIp(req) {
  const forwarded = getHeader(req, 'x-forwarded-for')
  if (forwarded) {
    const first = forwarded.split(',')[0]?.trim()
    if (first) return first
  }
  const realIp = getHeader(req, 'x-real-ip')
  if (realIp) return realIp.trim()
  const vercelIp = getHeader(req, 'x-vercel-forwarded-for')
  if (vercelIp) return vercelIp.split(',')[0]?.trim() || ''
  return req.socket?.remoteAddress || ''
}

function extractVercelGeo(req) {
  const city = decodeHeaderValue(getHeader(req, 'x-vercel-ip-city'))
  const region = decodeHeaderValue(getHeader(req, 'x-vercel-ip-country-region'))
  const country = decodeHeaderValue(getHeader(req, 'x-vercel-ip-country'))
  const latRaw = getHeader(req, 'x-vercel-ip-latitude')
  const lonRaw = getHeader(req, 'x-vercel-ip-longitude')
  const timezone = decodeHeaderValue(getHeader(req, 'x-vercel-ip-timezone'))
  const lat = latRaw ? Number(latRaw) : null
  const lng = lonRaw ? Number(lonRaw) : null

  return {
    ip: extractClientIp(req),
    city: city || null,
    region: region || null,
    country: country || null,
    lat: Number.isFinite(lat) ? lat : null,
    lng: Number.isFinite(lng) ? lng : null,
    timezone: timezone || null,
    source: city || country ? 'vercel-edge' : 'server-header',
  }
}

function getSupabaseConfig() {
  const url = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').replace(/\/+$/, '')
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || ''
  return url && serviceKey ? { url, serviceKey } : null
}

async function supabaseRest(path, options = {}) {
  const cfg = getSupabaseConfig()
  if (!cfg) return { ok: false, skipped: true }
  try {
    const res = await fetch(`${cfg.url}/rest/v1/${path}`, {
      method: options.method || 'GET',
      headers: {
        apikey: cfg.serviceKey,
        Authorization: `Bearer ${cfg.serviceKey}`,
        'Content-Type': 'application/json',
        ...(options.prefer ? { Prefer: options.prefer } : {}),
      },
      body: options.body ? JSON.stringify(options.body) : undefined,
      signal: AbortSignal.timeout(8000),
    })
    if (!res.ok) {
      return { ok: false, status: res.status }
    }
    const text = await res.text()
    return { ok: true, data: text ? JSON.parse(text) : null }
  } catch {
    return { ok: false, error: 'network_error' }
  }
}

function mergeLocation(clientLoc = {}, serverGeo = {}) {
  const merged = {
    ip: clientLoc.ip || serverGeo.ip || null,
    city: clientLoc.city || serverGeo.city || null,
    region: clientLoc.region || serverGeo.region || null,
    country: clientLoc.country || serverGeo.country || null,
    countryCode: clientLoc.countryCode || serverGeo.country || null,
    postal: clientLoc.postal || null,
    lat: Number.isFinite(clientLoc.lat) ? clientLoc.lat : serverGeo.lat,
    lng: Number.isFinite(clientLoc.lng) ? clientLoc.lng : serverGeo.lng,
    accuracy: clientLoc.accuracy || null,
    isp: clientLoc.isp || null,
    org: clientLoc.org || null,
    asn: clientLoc.asn || null,
    timezone: clientLoc.timezone || serverGeo.timezone || null,
    source: clientLoc.source || serverGeo.source || 'unknown',
  }
  const parts = [merged.city, merged.region, merged.country].filter(Boolean)
  merged.label = parts.length > 0 ? parts.join(', ') : merged.timezone || 'Lokasi Tidak Diketahui'
  return merged
}

function upsertMemorySession(session) {
  if (!session?.session_id) return
  const prev = memSessions.get(session.session_id)
  const mergedFeatures = Array.from(
    new Set([...(prev?.features_used || []), ...(session.features_used || [])])
  ).slice(0, 50)
  const mergedPages = Array.from(
    new Set([...(prev?.pages_visited || []), ...(session.pages_visited || [])])
  ).slice(0, 50)

  memSessions.set(session.session_id, {
    ...(prev || {}),
    ...session,
    max_scroll_percent: Math.max(prev?.max_scroll_percent || 0, session.max_scroll_percent || 0),
    scroll_count: Math.max(prev?.scroll_count || 0, session.scroll_count || 0),
    pageview_count: Math.max(prev?.pageview_count || 0, session.pageview_count || 1),
    event_count: Math.max(prev?.event_count || 0, session.event_count || 1),
    features_used: mergedFeatures,
    pages_visited: mergedPages,
  })

  if (memSessions.size > MAX_MEM_SESSIONS) {
    const oldestKey = memSessions.keys().next().value
    if (oldestKey) memSessions.delete(oldestKey)
  }
}

function pushMemoryEvent(evt) {
  if (!evt?.id) return
  if (memEvents.some((e) => e.id === evt.id)) return
  memEvents.unshift(evt)
  if (memEvents.length > MAX_MEM_EVENTS) {
    memEvents.length = MAX_MEM_EVENTS
  }
}

function isAuthorized(req) {
  const codeHeader = getHeader(req, 'x-monitor-code').trim()
  let codeQuery = ''
  try {
    const parsed = new URL(req.url || '/', 'http://localhost')
    codeQuery = (parsed.searchParams.get('code') || '').trim()
  } catch {}
  const provided = codeHeader || codeQuery
  return provided === MONITOR_PASSCODE
}

export default async function handler(req, res) {
  const method = (req.method || 'GET').toUpperCase()
  let action = ''
  try {
    const parsed = new URL(req.url || '/', 'http://localhost')
    action = parsed.searchParams.get('action') || ''
  } catch {}

  // Endpoint publik ringan untuk deteksi IP & geo dari header server/Vercel
  if (method === 'GET' && action === 'geo') {
    const geo = extractVercelGeo(req)
    return res.status(200).json({ ok: true, geo })
  }

  // Ingest telemetri pengunjung secara realtime
  if (method === 'POST') {
    const body = req.body && typeof req.body === 'object' ? req.body : {}
    const serverGeo = extractVercelGeo(req)
    const nowIso = new Date().toISOString()

    let sessionRecord = null
    if (body.session && typeof body.session === 'object' && body.session.session_id) {
      const s = body.session
      const loc = mergeLocation(s.location || {}, serverGeo)
      sessionRecord = {
        session_id: String(s.session_id).slice(0, 80),
        visitor_id: String(s.visitor_id || s.session_id).slice(0, 80),
        status: String(s.status || 'online').slice(0, 20),
        user_id: s.user_id ? String(s.user_id).slice(0, 120) : null,
        user_email: s.user_email ? String(s.user_email).slice(0, 160) : null,
        user_name: s.user_name ? String(s.user_name).slice(0, 120) : null,
        user_role: s.user_role ? String(s.user_role).slice(0, 40) : null,
        account_type: String(s.account_type || 'visitor').slice(0, 30),
        login_method: s.login_method ? String(s.login_method).slice(0, 60) : null,
        current_path: String(s.current_path || '/').slice(0, 200),
        current_feature: String(s.current_feature || 'Landing Page').slice(0, 100),
        entry_path: String(s.entry_path || '/').slice(0, 200),
        referrer: s.referrer ? String(s.referrer).slice(0, 300) : null,
        max_scroll_percent: Math.min(100, Math.max(0, Number(s.max_scroll_percent) || 0)),
        scroll_count: Math.max(0, Number(s.scroll_count) || 0),
        pageview_count: Math.max(1, Number(s.pageview_count) || 1),
        event_count: Math.max(1, Number(s.event_count) || 1),
        features_used: Array.isArray(s.features_used) ? s.features_used.slice(0, 50) : [],
        pages_visited: Array.isArray(s.pages_visited) ? s.pages_visited.slice(0, 50) : [],
        device: s.device && typeof s.device === 'object' ? s.device : {},
        location: loc,
        ip_address: loc.ip || serverGeo.ip || null,
        started_at: s.started_at || nowIso,
        last_seen_at: s.last_seen_at || nowIso,
        ended_at: s.ended_at || null,
      }
      upsertMemorySession(sessionRecord)
    }

    let eventRecord = null
    if (body.event && typeof body.event === 'object' && body.event.event_type) {
      const e = body.event
      const loc = mergeLocation(e.location || body.session?.location || {}, serverGeo)
      eventRecord = {
        id: String(e.id || `evt-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`).slice(0, 80),
        session_id: String(e.session_id || sessionRecord?.session_id || 'unknown').slice(0, 80),
        visitor_id: String(e.visitor_id || sessionRecord?.visitor_id || 'unknown').slice(0, 80),
        event_type: String(e.event_type).slice(0, 40),
        path: e.path ? String(e.path).slice(0, 200) : sessionRecord?.current_path || '/',
        feature_name: e.feature_name ? String(e.feature_name).slice(0, 120) : null,
        label: e.label ? String(e.label).slice(0, 240) : null,
        scroll_percent:
          e.scroll_percent !== undefined && e.scroll_percent !== null
            ? Math.min(100, Math.max(0, Number(e.scroll_percent) || 0))
            : null,
        user_email: e.user_email ? String(e.user_email).slice(0, 160) : null,
        user_name: e.user_name ? String(e.user_name).slice(0, 120) : null,
        user_role: e.user_role ? String(e.user_role).slice(0, 40) : null,
        account_type: String(e.account_type || sessionRecord?.account_type || 'visitor').slice(0, 30),
        device_name: e.device_name ? String(e.device_name).slice(0, 140) : null,
        device_type: e.device_type ? String(e.device_type).slice(0, 40) : null,
        os: e.os ? String(e.os).slice(0, 80) : null,
        browser: e.browser ? String(e.browser).slice(0, 80) : null,
        location_label: e.location_label || loc.label,
        ip_address: e.ip_address || loc.ip || serverGeo.ip || null,
        metadata: e.metadata && typeof e.metadata === 'object' ? e.metadata : {},
        created_at: e.created_at || nowIso,
      }
      pushMemoryEvent(eventRecord)
    }

    // Simpan ke Supabase secara non-blocking jika dikonfigurasi
    const dbTasks = []
    if (sessionRecord) {
      dbTasks.push(
        supabaseRest('monitor_sessions?on_conflict=session_id', {
          method: 'POST',
          prefer: 'resolution=merge-duplicates,return=minimal',
          body: sessionRecord,
        })
      )
    }
    if (eventRecord) {
      dbTasks.push(
        supabaseRest('monitor_events', {
          method: 'POST',
          prefer: 'return=minimal',
          body: eventRecord,
        })
      )
    }
    if (dbTasks.length > 0) {
      await Promise.allSettled(dbTasks)
    }

    return res.status(200).json({ ok: true, ip: serverGeo.ip || null })
  }

  // Semua akses baca / hapus data monitor WAJIB pakai kode 0606
  if (!isAuthorized(req)) {
    return res.status(401).json({ error: 'Kode akses monitor tidak valid.' })
  }

  if (method === 'GET') {
    if (action === 'verify') {
      return res.status(200).json({ ok: true, verified: true })
    }

    const [sessRes, evtRes] = await Promise.all([
      supabaseRest('monitor_sessions?select=*&order=last_seen_at.desc&limit=200'),
      supabaseRest('monitor_events?select=*&order=created_at.desc&limit=400'),
    ])

    const dbSessions = sessRes.ok && Array.isArray(sessRes.data) ? sessRes.data : []
    const dbEvents = evtRes.ok && Array.isArray(evtRes.data) ? evtRes.data : []

    // Gabungkan data Supabase & in-memory tanpa duplikasi
    const sessionMap = new Map()
    for (const s of dbSessions) sessionMap.set(s.session_id, s)
    for (const s of memSessions.values()) {
      const existing = sessionMap.get(s.session_id)
      if (!existing || new Date(s.last_seen_at).getTime() >= new Date(existing.last_seen_at).getTime()) {
        sessionMap.set(s.session_id, s)
      }
    }

    const eventMap = new Map()
    for (const e of dbEvents) eventMap.set(e.id, e)
    for (const e of memEvents) {
      if (!eventMap.has(e.id)) eventMap.set(e.id, e)
    }

    const sessions = Array.from(sessionMap.values()).sort(
      (a, b) => new Date(b.last_seen_at || 0).getTime() - new Date(a.last_seen_at || 0).getTime()
    )
    const events = Array.from(eventMap.values())
      .sort((a, b) => new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime())
      .slice(0, 400)

    return res.status(200).json({
      ok: true,
      source: sessRes.ok ? 'supabase+memory' : 'memory',
      sessions,
      events,
      serverTime: new Date().toISOString(),
    })
  }

  if (method === 'DELETE') {
    memSessions.clear()
    memEvents.length = 0
    await Promise.allSettled([
      supabaseRest('monitor_events?id=neq.__none__', { method: 'DELETE', prefer: 'return=minimal' }),
      supabaseRest('monitor_sessions?session_id=neq.__none__', { method: 'DELETE', prefer: 'return=minimal' }),
    ])
    return res.status(200).json({ ok: true, cleared: true })
  }

  return res.status(405).json({ error: 'Method not allowed' })
}
