// Vite Dev / Vercel Serverless Handler — Real-time Visitor & Activity Monitor API (/api/monitor)
// Penyimpanan 100% langsung ke database Supabase (tanpa penyimpanan memori sementara).
// Proteksi baca & hapus dengan kode akses monitor (default: 0606).

const MONITOR_PASSCODE = process.env.MONITOR_PASSCODE || '0606'
const FALLBACK_SUPABASE_URL = 'https://rhupmtpoumuyqcaepwti.supabase.co'
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
const BOT_UA_RE =
  /(bot|crawler|spider|slurp|headlesschrome|lighthouse|pagespeed|gtmetrix|pingdom|uptimerobot|vercel|playwright|puppeteer|selenium|phantomjs|facebookexternalhit|twitterbot|whatsapp|telegrambot|discordbot|slackbot|linkedinbot|preview|curl|wget|python-requests|go-http-client|axios|node-fetch)/i

function isAutomatedRequest(req, body) {
  const ua = getHeader(req, 'user-agent') || body?.session?.device?.userAgent || ''
  if (BOT_UA_RE.test(ua)) return true
  const screen = String(body?.session?.device?.screen || '')
  const viewport = String(body?.session?.device?.viewport || '')
  const sw = Number(screen.split('×')[0]) || 0
  const iw = Number(viewport.split('×')[0]) || 0
  if (sw > 0 && iw > sw + 50) return true
  return false
}

function toProfileUuid(val) {
  const s = String(val || '').trim()
  return UUID_RE.test(s) ? s : null
}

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

function parseServerUserAgent(ua = '') {
  const s = String(ua || '')
  let browser = 'Browser'
  if (/Edg(?:A|iOS)?\/([\d.]+)/.test(s)) browser = `Edge ${s.match(/Edg(?:A|iOS)?\/([\d.]+)/)[1].split('.')[0]}`
  else if (/(?:OPR|Opera)\/([\d.]+)/.test(s)) browser = `Opera ${s.match(/(?:OPR|Opera)\/([\d.]+)/)[1].split('.')[0]}`
  else if (/SamsungBrowser\/([\d.]+)/.test(s)) browser = `Samsung Internet ${s.match(/SamsungBrowser\/([\d.]+)/)[1].split('.')[0]}`
  else if (/(?:Chrome|CriOS)\/([\d.]+)/.test(s)) browser = `Chrome ${s.match(/(?:Chrome|CriOS)\/([\d.]+)/)[1].split('.')[0]}`
  else if (/(?:Firefox|FxiOS)\/([\d.]+)/.test(s)) browser = `Firefox ${s.match(/(?:Firefox|FxiOS)\/([\d.]+)/)[1].split('.')[0]}`
  else if (/Version\/([\d.]+).*Safari/.test(s)) browser = `Safari ${s.match(/Version\/([\d.]+)/)[1].split('.')[0]}`

  let os = 'Unknown OS'
  let deviceType = 'Desktop'
  let deviceName = 'Desktop PC'

  if (/iPhone/i.test(s)) {
    const v = s.match(/OS ([\d_]+)/)
    os = `iOS ${v ? v[1].replace(/_/g, '.') : ''}`.trim()
    deviceType = 'Mobile'
    deviceName = 'Apple iPhone'
  } else if (/iPad/i.test(s)) {
    const v = s.match(/OS ([\d_]+)/)
    os = `iPadOS ${v ? v[1].replace(/_/g, '.') : ''}`.trim()
    deviceType = 'Tablet'
    deviceName = 'Apple iPad'
  } else if (/Android/i.test(s)) {
    const v = s.match(/Android ([\d.]+)/)
    os = `Android ${v ? v[1] : ''}`.trim()
    deviceType = /Mobile/i.test(s) ? 'Mobile' : 'Tablet'
    const m = s.match(/Android [^;)]+;\s*([^;)]+?)(?:\s+Build\/|\))/)
    const model = m && m[1] && m[1].trim() !== 'K' ? m[1].trim() : ''
    deviceName = model ? `Android (${model})` : deviceType === 'Tablet' ? 'Android Tablet' : 'Android Smartphone'
  } else if (/Windows NT/i.test(s)) {
    os = 'Windows 10/11'
    deviceType = 'Desktop'
    deviceName = 'Windows PC'
  } else if (/Mac OS X|Macintosh/i.test(s)) {
    os = 'macOS'
    deviceType = 'Desktop'
    deviceName = 'Apple Mac'
  } else if (/Linux/i.test(s)) {
    os = 'Linux'
    deviceType = 'Desktop'
    deviceName = 'Linux Desktop'
  }

  return { deviceName, deviceType, os, browser }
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
  const url = (
    process.env.SUPABASE_URL ||
    process.env.VITE_SUPABASE_URL ||
    FALLBACK_SUPABASE_URL
  ).replace(/\/+$/, '')
  const apiKey =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.SUPABASE_ANON_KEY ||
    process.env.VITE_SUPABASE_ANON_KEY ||
    ''
  const isServiceRole = Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY)
  return url && apiKey ? { url, apiKey, isServiceRole } : null
}

async function supabaseRest(path, options = {}) {
  const cfg = getSupabaseConfig()
  if (!cfg) {
    return {
      ok: false,
      status: 503,
      error: 'Kunci Supabase belum dikonfigurasi di environment server.',
    }
  }
  try {
    const res = await fetch(`${cfg.url}/rest/v1/${path}`, {
      method: options.method || 'GET',
      headers: {
        apikey: cfg.apiKey,
        Authorization: `Bearer ${cfg.apiKey}`,
        'Content-Type': 'application/json',
        ...(options.prefer ? { Prefer: options.prefer } : {}),
      },
      body: options.body ? JSON.stringify(options.body) : undefined,
      signal: AbortSignal.timeout(10000),
    })
    const text = await res.text()
    if (!res.ok) {
      return { ok: false, status: res.status, error: text || `HTTP ${res.status}` }
    }
    return { ok: true, status: res.status, data: text ? JSON.parse(text) : null }
  } catch (err) {
    return { ok: false, status: 502, error: err?.message || 'network_error' }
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

function parseQuery(req) {
  try {
    const parsed = new URL(req.url || '/', 'http://localhost')
    return parsed.searchParams
  } catch {
    return new URLSearchParams()
  }
}

function isAuthorized(req, params) {
  const codeHeader = getHeader(req, 'x-monitor-code').trim()
  const codeQuery = (params.get('code') || '').trim()
  return (codeHeader || codeQuery) === MONITOR_PASSCODE
}

export default async function handler(req, res) {
  const method = (req.method || 'GET').toUpperCase()
  const params = parseQuery(req)
  const action = params.get('action') || ''

  // Endpoint publik ringan untuk deteksi IP & geo dari header server/Vercel
  if (method === 'GET' && action === 'geo') {
    const geo = extractVercelGeo(req)
    return res.status(200).json({ ok: true, geo })
  }

  // Ingest telemetri pengunjung langsung ke database Supabase
  if (method === 'POST') {
    const body = req.body && typeof req.body === 'object' ? req.body : {}
    // Abaikan bot/crawler otomatis (mis. Vercel Screenshot Bot, HeadlessChrome, Googlebot)
    if (isAutomatedRequest(req, body)) {
      return res.status(200).json({ ok: true, ignored: 'bot' })
    }
    const serverGeo = extractVercelGeo(req)
    const serverDevice = parseServerUserAgent(getHeader(req, 'user-agent'))
    const nowIso = new Date().toISOString()

    let sessionRecord = null
    if (body.session && typeof body.session === 'object' && body.session.session_id) {
      const s = body.session
      const loc = mergeLocation(s.location || {}, serverGeo)
      const clientDev = s.device && typeof s.device === 'object' ? s.device : {}
      const mergedDevice = {
        ...serverDevice,
        ...clientDev,
        deviceName: clientDev.deviceName || serverDevice.deviceName,
        deviceType: clientDev.deviceType || serverDevice.deviceType,
        os: clientDev.os || serverDevice.os,
        browser: clientDev.browser || serverDevice.browser,
      }
      const profileId = toProfileUuid(s.profile_id || s.user_id)
      sessionRecord = {
        session_id: String(s.session_id).slice(0, 80),
        visitor_id: String(s.visitor_id || s.session_id).slice(0, 80),
        status: String(s.status || 'online').slice(0, 20),
        profile_id: profileId,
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
        device: mergedDevice,
        location: loc,
        ip_address: loc.ip || serverGeo.ip || null,
        started_at: s.started_at || nowIso,
        last_seen_at: s.last_seen_at || nowIso,
        ended_at: s.ended_at || null,
      }
    }

    let eventRecord = null
    if (body.event && typeof body.event === 'object' && body.event.event_type) {
      const e = body.event
      const loc = mergeLocation(e.location || body.session?.location || {}, serverGeo)
      const profileId = toProfileUuid(e.profile_id || e.user_id || sessionRecord?.profile_id)
      eventRecord = {
        id: String(e.id || `evt-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`).slice(0, 80),
        session_id: String(e.session_id || sessionRecord?.session_id || 'unknown').slice(0, 80),
        visitor_id: String(e.visitor_id || sessionRecord?.visitor_id || 'unknown').slice(0, 80),
        profile_id: profileId,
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
        device_name: e.device_name ? String(e.device_name).slice(0, 140) : sessionRecord?.device?.deviceName || serverDevice.deviceName,
        device_type: e.device_type ? String(e.device_type).slice(0, 40) : sessionRecord?.device?.deviceType || serverDevice.deviceType,
        os: e.os ? String(e.os).slice(0, 80) : sessionRecord?.device?.os || serverDevice.os,
        browser: e.browser ? String(e.browser).slice(0, 80) : sessionRecord?.device?.browser || serverDevice.browser,
        location_label: e.location_label || loc.label,
        ip_address: e.ip_address || loc.ip || serverGeo.ip || null,
        metadata: e.metadata && typeof e.metadata === 'object' ? e.metadata : {},
        created_at: e.created_at || nowIso,
      }
    }

    // Gunakan RPC monitor_ingest (bekerja baik dengan service_role maupun anon_key di Vercel)
    const rpcRes = await supabaseRest('rpc/monitor_ingest', {
      method: 'POST',
      body: {
        p_session: sessionRecord,
        p_event: eventRecord,
      },
    })

    if (rpcRes.ok) {
      return res.status(200).json({
        ok: true,
        stored: 'database',
        ip: serverGeo.ip || null,
      })
    }

    // Fallback REST langsung jika service_role aktif dan RPC belum ada
    let savedSession = true
    let savedEvent = true
    let dbError = rpcRes.error || null
    const cfg = getSupabaseConfig()

    if (cfg?.isServiceRole) {
      if (sessionRecord) {
        const rSess = await supabaseRest('monitor_sessions?on_conflict=session_id', {
          method: 'POST',
          prefer: 'resolution=merge-duplicates,return=minimal',
          body: sessionRecord,
        })
        if (!rSess.ok) {
          savedSession = false
          dbError = rSess.error
        }
      }
      if (eventRecord && savedSession) {
        const rEvt = await supabaseRest('monitor_events', {
          method: 'POST',
          prefer: 'return=minimal',
          body: eventRecord,
        })
        if (!rEvt.ok) {
          savedEvent = false
          dbError = rEvt.error
        }
      }
      return res.status(savedSession && savedEvent ? 200 : 503).json({
        ok: Boolean(savedSession && savedEvent),
        stored: 'database',
        ip: serverGeo.ip || null,
        ...(dbError ? { error: dbError } : {}),
      })
    }

    return res.status(503).json({
      ok: false,
      stored: 'database',
      ip: serverGeo.ip || null,
      error: dbError || 'Gagal menyimpan data monitor ke database.',
    })
  }

  // Semua akses baca / hapus data monitor WAJIB pakai kode 0606
  if (!isAuthorized(req, params)) {
    return res.status(401).json({ error: 'Kode akses monitor tidak valid.' })
  }

  if (method === 'GET') {
    if (action === 'verify') {
      return res.status(200).json({ ok: true, verified: true })
    }

    // Coba RPC monitor_snapshot dulu (bekerja dengan anon_key maupun service_role)
    const rpcSnap = await supabaseRest('rpc/monitor_snapshot', {
      method: 'POST',
      body: { p_code: MONITOR_PASSCODE },
    })
    if (rpcSnap.ok && rpcSnap.data && typeof rpcSnap.data === 'object') {
      return res.status(200).json({
        ok: true,
        dbReady: true,
        source: 'database',
        dbError: null,
        sessions: Array.isArray(rpcSnap.data.sessions) ? rpcSnap.data.sessions : [],
        events: Array.isArray(rpcSnap.data.events) ? rpcSnap.data.events : [],
        profiles: Array.isArray(rpcSnap.data.profiles) ? rpcSnap.data.profiles : [],
        serverTime: rpcSnap.data.serverTime || new Date().toISOString(),
      })
    }

    // Fallback REST langsung jika service_role tersedia
    const [sessRes, evtRes, profRes] = await Promise.all([
      supabaseRest('monitor_sessions?select=*,profile:profiles(id,name,role,created_at)&order=last_seen_at.desc&limit=250'),
      supabaseRest('monitor_events?select=*,profile:profiles(id,name,role)&order=created_at.desc&limit=500'),
      supabaseRest('profiles?select=id,name,role,created_at&order=created_at.desc&limit=100'),
    ])

    const dbReady = Boolean(sessRes.ok && evtRes.ok)
    const sessions = sessRes.ok && Array.isArray(sessRes.data) ? sessRes.data : []
    const events = evtRes.ok && Array.isArray(evtRes.data) ? evtRes.data : []
    const profiles = profRes.ok && Array.isArray(profRes.data) ? profRes.data : []

    return res.status(200).json({
      ok: true,
      dbReady,
      source: 'database',
      dbError: dbReady ? null : rpcSnap.error || sessRes.error || evtRes.error || 'Database monitor belum siap.',
      sessions,
      events,
      profiles,
      serverTime: new Date().toISOString(),
    })
  }

  if (method === 'DELETE') {
    const sessionId = (params.get('sessionId') || '').trim()
    const eventId = (params.get('eventId') || '').trim()
    const scope = (params.get('scope') || '').trim().toLowerCase()

    const rpcDel = await supabaseRest('rpc/monitor_delete', {
      method: 'POST',
      body: {
        p_code: MONITOR_PASSCODE,
        p_session_id: sessionId || null,
        p_event_id: eventId || null,
        p_scope: scope || null,
      },
    })
    if (rpcDel.ok) {
      return res.status(200).json(rpcDel.data || { ok: true })
    }

    // Fallback REST langsung jika service_role tersedia
    if (eventId) {
      const delEvt = await supabaseRest(`monitor_events?id=eq.${encodeURIComponent(eventId)}`, {
        method: 'DELETE',
        prefer: 'return=minimal',
      })
      if (!delEvt.ok) {
        return res.status(503).json({ ok: false, error: delEvt.error || 'Gagal menghapus log dari database.' })
      }
      return res.status(200).json({ ok: true, deleted: 'event', eventId })
    }

    if (sessionId) {
      await supabaseRest(`monitor_events?session_id=eq.${encodeURIComponent(sessionId)}`, {
        method: 'DELETE',
        prefer: 'return=minimal',
      })
      const delSess = await supabaseRest(`monitor_sessions?session_id=eq.${encodeURIComponent(sessionId)}`, {
        method: 'DELETE',
        prefer: 'return=minimal',
      })
      if (!delSess.ok) {
        return res.status(503).json({ ok: false, error: delSess.error || 'Gagal menghapus sesi dari database.' })
      }
      return res.status(200).json({ ok: true, deleted: 'session', sessionId })
    }

    if (scope === 'logins') {
      const delLogins = await supabaseRest(
        'monitor_events?event_type=in.(login,login_failed,logout,register)',
        { method: 'DELETE', prefer: 'return=minimal' }
      )
      if (!delLogins.ok) {
        return res.status(503).json({ ok: false, error: delLogins.error || 'Gagal menghapus riwayat login.' })
      }
      return res.status(200).json({ ok: true, deleted: 'logins' })
    }

    if (scope === 'events' || scope === 'stream') {
      const delEvts = await supabaseRest('monitor_events?id=neq.__none__', {
        method: 'DELETE',
        prefer: 'return=minimal',
      })
      if (!delEvts.ok) {
        return res.status(503).json({ ok: false, error: delEvts.error || 'Gagal menghapus stream aktivitas.' })
      }
      return res.status(200).json({ ok: true, deleted: 'events' })
    }

    if (scope === 'analytics') {
      const delAnalytics = await supabaseRest(
        'monitor_events?event_type=in.(page_view,feature_use,scroll)',
        { method: 'DELETE', prefer: 'return=minimal' }
      )
      if (!delAnalytics.ok) {
        return res.status(503).json({ ok: false, error: delAnalytics.error || 'Gagal menghapus data analitik.' })
      }
      return res.status(200).json({ ok: true, deleted: 'analytics' })
    }

    const delAllEvents = await supabaseRest('monitor_events?id=neq.__none__', {
      method: 'DELETE',
      prefer: 'return=minimal',
    })
    const delAllSessions = await supabaseRest('monitor_sessions?session_id=neq.__none__', {
      method: 'DELETE',
      prefer: 'return=minimal',
    })
    if (!delAllEvents.ok || !delAllSessions.ok) {
      return res.status(503).json({
        ok: false,
        error: rpcDel.error || delAllEvents.error || delAllSessions.error || 'Gagal membersihkan data di database.',
      })
    }
    return res.status(200).json({ ok: true, deleted: scope || 'all', cleared: true })
  }

  return res.status(405).json({ error: 'Method not allowed' })
}
