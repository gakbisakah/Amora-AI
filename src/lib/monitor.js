import { supabase } from './supabase.js'

export const MONITOR_PASSCODE = '0606'
export const MONITOR_UNLOCK_KEY = 'amora_monitor_unlocked_v1'

const VISITOR_ID_KEY = 'amora_monitor_visitor_id_v1'
const SESSION_ID_KEY = 'amora_monitor_session_id_v1'
const GEO_CACHE_KEY = 'amora_monitor_geo_cache_v1'
const LOCAL_SESSIONS_KEY = 'amora_monitor_sessions_v1'
const LOCAL_EVENTS_KEY = 'amora_monitor_events_v1'
const BROADCAST_NAME = 'amora_monitor_channel_v1'
const SUPABASE_CHANNEL = 'amora-monitor-live'

const MAX_LOCAL_SESSIONS = 150
const MAX_LOCAL_EVENTS = 350

export const DEMO_EMAILS = new Set([
  'korban@amora.id',
  'uji.amora.1796552414530@example.com',
  'penyidik@amora.id',
  'admin@amora.id',
])

const FEATURE_MAP = [
  { match: /^\/$/, name: 'Landing Page' },
  { match: /^\/masuk/, name: 'Halaman Masuk' },
  { match: /^\/daftar/, name: 'Halaman Daftar' },
  { match: /^\/verifikasi/, name: 'Verifikator Publik' },
  { match: /^\/bantuan/, name: 'Bantuan Darurat Publik' },
  { match: /^\/app\/?$/, name: 'Dashboard Ruang Kerja' },
  { match: /^\/app\/brankas/, name: 'Brankas Bukti' },
  { match: /^\/app\/kasus-saya/, name: 'Kasus Saya' },
  { match: /^\/app\/kasus-masuk/, name: 'Kasus Masuk' },
  { match: /^\/app\/verifikator/, name: 'Verifikator Forensik' },
  { match: /^\/app\/takedown/, name: 'Pelacak Takedown' },
  { match: /^\/app\/hukum/, name: 'Asisten Hukum AI' },
  { match: /^\/app\/admin/, name: 'Admin Lembaga' },
  { match: /^\/app\/keamanan/, name: 'Pengaturan Keamanan' },
  { match: /^\/app\/privasi/, name: 'Privasi & Data' },
  { match: /^\/app\/bantuan/, name: 'Bantuan Darurat' },
]

export function resolveFeatureName(pathname = '/') {
  const clean = String(pathname || '/').split('?')[0]
  for (const item of FEATURE_MAP) {
    if (item.match.test(clean)) return item.name
  }
  return clean === '/monitor' ? 'Monitor' : `Halaman ${clean}`
}

export function isMonitorRoute(pathname) {
  const p = pathname ?? (typeof window !== 'undefined' ? window.location.pathname : '')
  return /^\/monitor(\/|$)/.test(String(p || ''))
}

export function isDemoAccountEmail(email) {
  return DEMO_EMAILS.has(String(email || '').trim().toLowerCase())
}

function randomId(prefix) {
  const arr = new Uint8Array(6)
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(arr)
  } else {
    for (let i = 0; i < arr.length; i += 1) arr[i] = Math.floor(Math.random() * 256)
  }
  const hex = Array.from(arr, (b) => b.toString(16).padStart(2, '0')).join('')
  return `${prefix}-${Date.now().toString(36)}-${hex}`
}

function getOrCreateVisitorId() {
  try {
    let id = localStorage.getItem(VISITOR_ID_KEY)
    if (!id) {
      id = randomId('vis')
      localStorage.setItem(VISITOR_ID_KEY, id)
    }
    return id
  } catch {
    return randomId('vis')
  }
}

function getOrCreateSessionId() {
  try {
    let id = sessionStorage.getItem(SESSION_ID_KEY)
    if (!id) {
      id = randomId('ses')
      sessionStorage.setItem(SESSION_ID_KEY, id)
    }
    return id
  } catch {
    return randomId('ses')
  }
}

export function parseUserAgent(ua = '', hints = null) {
  const s = String(ua || '')

  // Browser detection
  let browser = 'Browser Tidak Dikenal'
  const edgeMatch = s.match(/Edg(?:A|iOS)?\/([\d.]+)/)
  const oprMatch = s.match(/(?:OPR|Opera)\/([\d.]+)/)
  const samsungMatch = s.match(/SamsungBrowser\/([\d.]+)/)
  const chromeMatch = s.match(/(?:Chrome|CriOS)\/([\d.]+)/)
  const firefoxMatch = s.match(/(?:Firefox|FxiOS)\/([\d.]+)/)
  const safariMatch = s.match(/Version\/([\d.]+).*Safari/)

  if (edgeMatch) browser = `Microsoft Edge ${edgeMatch[1].split('.')[0]}`
  else if (oprMatch) browser = `Opera ${oprMatch[1].split('.')[0]}`
  else if (samsungMatch) browser = `Samsung Internet ${samsungMatch[1].split('.')[0]}`
  else if (chromeMatch) browser = `Chrome ${chromeMatch[1].split('.')[0]}`
  else if (firefoxMatch) browser = `Firefox ${firefoxMatch[1].split('.')[0]}`
  else if (safariMatch) browser = `Safari ${safariMatch[1].split('.')[0]}`
  else if (/Safari/i.test(s)) browser = 'Safari'

  // OS detection
  let os = 'OS Tidak Dikenal'
  let deviceType = 'Desktop'
  let deviceName = 'Perangkat Tidak Dikenal'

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

    const modelHint = hints?.model?.trim()
    const uaModelMatch = s.match(/Android [^;)]+;\s*([^;)]+?)(?:\s+Build\/|\))/)
    const rawModel = modelHint || (uaModelMatch ? uaModelMatch[1].trim() : '')
    const cleanModel = rawModel && rawModel !== 'K' ? rawModel : ''

    if (/SM-[A-Z0-9]+/i.test(cleanModel)) deviceName = `Samsung Galaxy (${cleanModel})`
    else if (/Pixel/i.test(cleanModel)) deviceName = `Google ${cleanModel}`
    else if (/Redmi|Mi |POCO|22\d|23\d|24\d/i.test(cleanModel)) deviceName = `Xiaomi ${cleanModel}`
    else if (/CPH\d+|OPPO/i.test(cleanModel)) deviceName = `OPPO ${cleanModel}`
    else if (/V\d{4}|vivo/i.test(cleanModel)) deviceName = `vivo ${cleanModel}`
    else if (/RMX\d+|realme/i.test(cleanModel)) deviceName = `realme ${cleanModel}`
    else if (/Infinix|TECNO|ASUS|ROG/i.test(cleanModel)) deviceName = cleanModel
    else if (cleanModel) deviceName = `Android (${cleanModel})`
    else deviceName = deviceType === 'Tablet' ? 'Android Tablet' : 'Android Smartphone'
  } else if (/Windows NT/i.test(s)) {
    const v = s.match(/Windows NT ([\d.]+)/)
    const nt = v ? v[1] : ''
    const majorPlatform = hints?.platformVersion ? Number(String(hints.platformVersion).split('.')[0]) : 0
    if (nt === '10.0' && majorPlatform >= 13) os = 'Windows 11'
    else if (nt === '10.0') os = 'Windows 10/11'
    else if (nt === '6.3') os = 'Windows 8.1'
    else if (nt === '6.1') os = 'Windows 7'
    else os = 'Windows'
    deviceType = 'Desktop'
    deviceName = `${os} PC`
  } else if (/Mac OS X|Macintosh/i.test(s)) {
    const v = s.match(/Mac OS X ([\d_]+)/)
    os = `macOS ${v ? v[1].replace(/_/g, '.') : ''}`.trim()
    deviceType = 'Desktop'
    deviceName = 'Apple Mac'
  } else if (/CrOS/i.test(s)) {
    os = 'ChromeOS'
    deviceType = 'Desktop'
    deviceName = 'Chromebook'
  } else if (/Linux/i.test(s)) {
    os = 'Linux'
    deviceType = 'Desktop'
    deviceName = 'Linux Desktop'
  }

  if (hints?.model && deviceType !== 'Desktop' && !deviceName.includes(hints.model)) {
    deviceName = `${deviceName} · ${hints.model}`
  }

  return { deviceName, deviceType, os, browser }
}

export async function collectDeviceInfo() {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return {
      deviceName: 'Server / Unknown',
      deviceType: 'Desktop',
      os: 'Unknown',
      browser: 'Unknown',
    }
  }

  let hints = null
  try {
    if (navigator.userAgentData?.getHighEntropyValues) {
      hints = await navigator.userAgentData.getHighEntropyValues([
        'model',
        'platformVersion',
        'architecture',
        'bitness',
      ])
    }
  } catch {}

  const parsed = parseUserAgent(navigator.userAgent, hints)
  const conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection

  return {
    ...parsed,
    screen: `${window.screen?.width || 0}×${window.screen?.height || 0}`,
    viewport: `${window.innerWidth || 0}×${window.innerHeight || 0}`,
    dpr: Number(window.devicePixelRatio || 1),
    cores: navigator.hardwareConcurrency || null,
    memoryGb: navigator.deviceMemory || null,
    language: navigator.language || 'id-ID',
    timezone: (() => {
      try {
        return Intl.DateTimeFormat().resolvedOptions().timeZone || null
      } catch {
        return null
      }
    })(),
    connection: conn?.effectiveType
      ? `${conn.effectiveType.toUpperCase()}${conn.downlink ? ` (${conn.downlink} Mbps)` : ''}`
      : null,
    touchPoints: navigator.maxTouchPoints || 0,
    colorScheme:
      typeof window.matchMedia === 'function' && window.matchMedia('(prefers-color-scheme: dark)').matches
        ? 'Dark'
        : 'Light',
    platform: navigator.platform || null,
    architecture: hints?.architecture || null,
    userAgent: String(navigator.userAgent || '').slice(0, 260),
  }
}

export async function collectLocationInfo() {
  const tz = (() => {
    try {
      return Intl.DateTimeFormat().resolvedOptions().timeZone || null
    } catch {
      return null
    }
  })()

  try {
    const cached = JSON.parse(sessionStorage.getItem(GEO_CACHE_KEY) || 'null')
    if (cached && cached.fetchedAt && Date.now() - cached.fetchedAt < 1000 * 60 * 30) {
      return cached.data
    }
  } catch {}

  const loc = {
    ip: null,
    city: null,
    region: null,
    country: null,
    countryCode: null,
    postal: null,
    lat: null,
    lng: null,
    accuracy: null,
    isp: null,
    org: null,
    asn: null,
    timezone: tz,
    source: 'timezone',
    label: tz || 'Lokasi Tidak Diketahui',
  }

  // 1. Cek header geo server / Vercel Edge terlebih dahulu
  try {
    const r = await fetch('/api/monitor?action=geo', { signal: AbortSignal.timeout(4000) })
    if (r.ok) {
      const j = await r.json()
      if (j?.geo) {
        if (j.geo.ip) loc.ip = j.geo.ip
        if (j.geo.city) loc.city = j.geo.city
        if (j.geo.region) loc.region = j.geo.region
        if (j.geo.country) loc.country = j.geo.country
        if (Number.isFinite(j.geo.lat)) loc.lat = j.geo.lat
        if (Number.isFinite(j.geo.lng)) loc.lng = j.geo.lng
        if (j.geo.timezone) loc.timezone = j.geo.timezone
        if (j.geo.city || j.geo.country) loc.source = j.geo.source || 'vercel-edge'
      }
    }
  } catch {}

  // 2. Perkaya dengan geolokasi IP publik (kota, provinsi, negara, koordinat, ISP, ASN)
  const ipProviders = [
    async () => {
      const r = await fetch('https://ipwho.is/', { signal: AbortSignal.timeout(4500) })
      if (!r.ok) return null
      const d = await r.json()
      if (d?.success === false) return null
      return {
        ip: d.ip || null,
        city: d.city || null,
        region: d.region || null,
        country: d.country || null,
        countryCode: d.country_code || null,
        postal: d.postal || null,
        lat: Number.isFinite(Number(d.latitude)) ? Number(d.latitude) : null,
        lng: Number.isFinite(Number(d.longitude)) ? Number(d.longitude) : null,
        isp: d.connection?.isp || null,
        org: d.connection?.org || null,
        asn: d.connection?.asn ? `AS${d.connection.asn}` : null,
        timezone: d.timezone?.id || null,
        source: 'ip-geolocation',
      }
    },
    async () => {
      const r = await fetch('https://ipapi.co/json/', { signal: AbortSignal.timeout(4500) })
      if (!r.ok) return null
      const d = await r.json()
      if (d?.error) return null
      return {
        ip: d.ip || null,
        city: d.city || null,
        region: d.region || null,
        country: d.country_name || null,
        countryCode: d.country_code || null,
        postal: d.postal || null,
        lat: Number.isFinite(Number(d.latitude)) ? Number(d.latitude) : null,
        lng: Number.isFinite(Number(d.longitude)) ? Number(d.longitude) : null,
        isp: d.org || null,
        org: d.org || null,
        asn: d.asn || null,
        timezone: d.timezone || null,
        source: 'ip-geolocation',
      }
    },
  ]

  for (const provider of ipProviders) {
    try {
      const data = await provider()
      if (data && (data.city || data.country || data.ip)) {
        loc.ip = data.ip || loc.ip
        loc.city = data.city || loc.city
        loc.region = data.region || loc.region
        loc.country = data.country || loc.country
        loc.countryCode = data.countryCode || loc.countryCode
        loc.postal = data.postal || loc.postal
        loc.lat = Number.isFinite(data.lat) ? data.lat : loc.lat
        loc.lng = Number.isFinite(data.lng) ? data.lng : loc.lng
        loc.isp = data.isp || loc.isp
        loc.org = data.org || loc.org
        loc.asn = data.asn || loc.asn
        loc.timezone = data.timezone || loc.timezone
        loc.source = data.source
        break
      }
    } catch {}
  }

  // 3. Jika izin GPS browser SUDAH granted sebelumnya, ambil koordinat presisi tanpa memunculkan popup
  try {
    if (typeof navigator !== 'undefined' && navigator.permissions?.query && navigator.geolocation) {
      const perm = await navigator.permissions.query({ name: 'geolocation' })
      if (perm.state === 'granted') {
        const pos = await new Promise((resolve) => {
          navigator.geolocation.getCurrentPosition(
            (p) => resolve(p),
            () => resolve(null),
            { enableHighAccuracy: true, timeout: 4000, maximumAge: 60000 }
          )
        })
        if (pos?.coords) {
          loc.lat = Number(pos.coords.latitude.toFixed(6))
          loc.lng = Number(pos.coords.longitude.toFixed(6))
          loc.accuracy = Math.round(pos.coords.accuracy)
          loc.source = 'gps+ip'
        }
      }
    }
  } catch {}

  const parts = [loc.city, loc.region, loc.country].filter(Boolean)
  loc.label = parts.length > 0 ? parts.join(', ') : loc.timezone || 'Lokasi Tidak Diketahui'

  try {
    sessionStorage.setItem(GEO_CACHE_KEY, JSON.stringify({ fetchedAt: Date.now(), data: loc }))
  } catch {}

  return loc
}

// ---------- Local Storage & Broadcast Helpers ----------

function readLocalArray(key) {
  try {
    const raw = localStorage.getItem(key)
    const parsed = raw ? JSON.parse(raw) : []
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

function writeLocalArray(key, arr) {
  try {
    localStorage.setItem(key, JSON.stringify(arr))
  } catch {}
}

function saveLocalTelemetry(session, event) {
  if (session?.session_id) {
    const list = readLocalArray(LOCAL_SESSIONS_KEY)
    const idx = list.findIndex((s) => s.session_id === session.session_id)
    if (idx >= 0) {
      const prev = list[idx]
      list[idx] = {
        ...prev,
        ...session,
        max_scroll_percent: Math.max(prev.max_scroll_percent || 0, session.max_scroll_percent || 0),
        scroll_count: Math.max(prev.scroll_count || 0, session.scroll_count || 0),
        features_used: Array.from(new Set([...(prev.features_used || []), ...(session.features_used || [])])).slice(0, 50),
        pages_visited: Array.from(new Set([...(prev.pages_visited || []), ...(session.pages_visited || [])])).slice(0, 50),
      }
    } else {
      list.unshift(session)
    }
    list.sort((a, b) => new Date(b.last_seen_at || 0).getTime() - new Date(a.last_seen_at || 0).getTime())
    writeLocalArray(LOCAL_SESSIONS_KEY, list.slice(0, MAX_LOCAL_SESSIONS))
  }

  if (event?.id) {
    const events = readLocalArray(LOCAL_EVENTS_KEY)
    if (!events.some((e) => e.id === event.id)) {
      events.unshift(event)
      writeLocalArray(LOCAL_EVENTS_KEY, events.slice(0, MAX_LOCAL_EVENTS))
    }
  }
}

let bcInstance = null
function getBroadcastChannel() {
  if (typeof BroadcastChannel === 'undefined') return null
  if (!bcInstance) {
    try {
      bcInstance = new BroadcastChannel(BROADCAST_NAME)
    } catch {
      return null
    }
  }
  return bcInstance
}

let supabaseLiveChannel = null
let supabaseLiveSubscribed = false
function ensureSupabaseBroadcast() {
  if (!supabase) return null
  if (!supabaseLiveChannel) {
    supabaseLiveChannel = supabase.channel(SUPABASE_CHANNEL, {
      config: { broadcast: { self: true } },
    })
    supabaseLiveChannel.subscribe((status) => {
      if (status === 'SUBSCRIBED') supabaseLiveSubscribed = true
    })
  }
  return supabaseLiveChannel
}

function broadcastRealtime(payload) {
  const bc = getBroadcastChannel()
  if (bc) {
    try {
      bc.postMessage(payload)
    } catch {}
  }

  const ch = ensureSupabaseBroadcast()
  if (ch && supabaseLiveSubscribed) {
    try {
      ch.send({
        type: 'broadcast',
        event: 'telemetry',
        payload,
      })
    } catch {}
  }
}

// ---------- Active Visitor Session State ----------

let activeSession = null
let initPromise = null
const scrollMilestonesByPath = new Map()

function buildBaseSession() {
  const now = new Date().toISOString()
  const path = typeof window !== 'undefined' ? window.location.pathname : '/'
  return {
    session_id: getOrCreateSessionId(),
    visitor_id: getOrCreateVisitorId(),
    status: 'online',
    user_id: null,
    user_email: null,
    user_name: null,
    user_role: null,
    account_type: 'visitor',
    login_method: null,
    current_path: path,
    current_feature: resolveFeatureName(path),
    entry_path: path,
    referrer: typeof document !== 'undefined' && document.referrer ? document.referrer.slice(0, 260) : 'Direct',
    max_scroll_percent: 0,
    scroll_count: 0,
    pageview_count: 0,
    event_count: 0,
    features_used: [],
    pages_visited: [],
    device: parseUserAgent(typeof navigator !== 'undefined' ? navigator.userAgent : ''),
    location: {
      timezone: (() => {
        try {
          return Intl.DateTimeFormat().resolvedOptions().timeZone || null
        } catch {
          return null
        }
      })(),
      label: 'Mendeteksi lokasi…',
    },
    ip_address: null,
    started_at: now,
    last_seen_at: now,
    ended_at: null,
  }
}

export async function initMonitorSession() {
  if (typeof window === 'undefined' || isMonitorRoute()) return null
  if (!activeSession) activeSession = buildBaseSession()
  if (initPromise) return initPromise

  initPromise = (async () => {
    ensureSupabaseBroadcast()
    const [device, location] = await Promise.all([collectDeviceInfo(), collectLocationInfo()])
    activeSession = {
      ...activeSession,
      device,
      location,
      ip_address: location.ip || activeSession.ip_address,
      last_seen_at: new Date().toISOString(),
    }
    dispatchTelemetry(activeSession, null)
    return activeSession
  })()

  return initPromise
}

function dispatchTelemetry(session, event, useBeacon = false) {
  if (typeof window === 'undefined') return
  const payload = { session, event }
  saveLocalTelemetry(session, event)
  broadcastRealtime({ type: 'telemetry', ...payload })

  const body = JSON.stringify(payload)
  if (useBeacon && typeof navigator !== 'undefined' && navigator.sendBeacon) {
    try {
      const blob = new Blob([body], { type: 'application/json' })
      navigator.sendBeacon('/api/monitor', blob)
      return
    } catch {}
  }

  fetch('/api/monitor', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body,
    keepalive: true,
  }).catch(() => {})
}

function emitEvent(eventType, details = {}, options = {}) {
  if (typeof window === 'undefined') return
  if (!options.allowOnMonitor && isMonitorRoute()) return

  if (!activeSession) activeSession = buildBaseSession()
  const now = new Date().toISOString()
  const path = details.path || window.location.pathname || '/'
  const featureName = details.feature_name || resolveFeatureName(path)

  activeSession.last_seen_at = now
  activeSession.status = eventType === 'session_end' ? 'offline' : 'online'
  activeSession.ended_at = eventType === 'session_end' ? now : null
  activeSession.current_path = path
  activeSession.current_feature = featureName
  activeSession.event_count = (activeSession.event_count || 0) + 1

  if (featureName && !activeSession.features_used.includes(featureName)) {
    activeSession.features_used = [...activeSession.features_used, featureName].slice(0, 50)
  }
  if (path && !activeSession.pages_visited.includes(path)) {
    activeSession.pages_visited = [...activeSession.pages_visited, path].slice(0, 50)
  }

  const event = {
    id: randomId('evt'),
    session_id: activeSession.session_id,
    visitor_id: activeSession.visitor_id,
    event_type: eventType,
    path,
    feature_name: featureName,
    label: details.label || featureName,
    scroll_percent: details.scroll_percent ?? null,
    user_email: details.user_email ?? activeSession.user_email,
    user_name: details.user_name ?? activeSession.user_name,
    user_role: details.user_role ?? activeSession.user_role,
    account_type: details.account_type ?? activeSession.account_type,
    device_name: activeSession.device?.deviceName || null,
    device_type: activeSession.device?.deviceType || null,
    os: activeSession.device?.os || null,
    browser: activeSession.device?.browser || null,
    location_label: activeSession.location?.label || null,
    ip_address: activeSession.ip_address || activeSession.location?.ip || null,
    metadata: details.metadata || {},
    created_at: now,
  }

  dispatchTelemetry({ ...activeSession }, event, Boolean(options.useBeacon))
}

export function setMonitorUser(user, extra = {}) {
  if (typeof window === 'undefined' || isMonitorRoute()) return
  if (!activeSession) activeSession = buildBaseSession()

  if (!user) {
    activeSession.user_id = null
    activeSession.user_email = null
    activeSession.user_name = null
    activeSession.user_role = null
    activeSession.account_type = 'visitor'
    activeSession.login_method = null
    activeSession.last_seen_at = new Date().toISOString()
    dispatchTelemetry({ ...activeSession }, null)
    return
  }

  const email = String(user.email || '').trim().toLowerCase()
  const isGuest = Boolean(user.is_guest || extra.isGuest)
  const isDemo = Boolean(extra.isDemo || isDemoAccountEmail(email))
  const accountType = isDemo ? 'demo' : isGuest ? 'guest' : 'registered'

  activeSession.user_id = user.id || null
  activeSession.user_email = email || null
  activeSession.user_name =
    user.user_metadata?.name || extra.name || (email ? email.split('@')[0] : 'Pengguna')
  activeSession.user_role = extra.role || user.user_metadata?.role || 'korban'
  activeSession.account_type = accountType
  if (extra.method) activeSession.login_method = extra.method
  activeSession.last_seen_at = new Date().toISOString()

  dispatchTelemetry({ ...activeSession }, null)
}

export function trackPageView(pathname, search = '') {
  if (typeof window === 'undefined' || isMonitorRoute(pathname)) return
  if (!activeSession) activeSession = buildBaseSession()
  activeSession.pageview_count = (activeSession.pageview_count || 0) + 1
  const feature = resolveFeatureName(pathname)
  emitEvent('page_view', {
    path: `${pathname}${search || ''}`,
    feature_name: feature,
    label: `Membuka ${feature} (${pathname})`,
  })
}

export function trackLogin({ userId, email, name, role, accountType, method }) {
  if (typeof window === 'undefined') return
  if (!activeSession) activeSession = buildBaseSession()
  const cleanEmail = String(email || '').trim().toLowerCase()
  const resolvedType =
    accountType || (isDemoAccountEmail(cleanEmail) ? 'demo' : method === 'guest' ? 'guest' : 'registered')

  activeSession.user_id = userId || activeSession.user_id
  activeSession.user_email = cleanEmail || null
  activeSession.user_name = name || (cleanEmail ? cleanEmail.split('@')[0] : 'Pengguna')
  activeSession.user_role = role || 'korban'
  activeSession.account_type = resolvedType
  activeSession.login_method = method || (resolvedType === 'demo' ? 'demo_quick' : 'password')

  const typeLabel =
    resolvedType === 'demo'
      ? 'Akun Demo'
      : resolvedType === 'guest'
        ? 'Mode Tamu'
        : 'Akun Terdaftar'

  emitEvent('login', {
    feature_name: 'Autentikasi Masuk',
    label: `Login ${typeLabel}: ${activeSession.user_name} (${cleanEmail || 'tamu'}) · Peran ${activeSession.user_role}`,
    user_email: cleanEmail,
    user_name: activeSession.user_name,
    user_role: activeSession.user_role,
    account_type: resolvedType,
    metadata: { method: activeSession.login_method, role: activeSession.user_role },
  })
}

export function trackLoginFailed({ email, reason, method }) {
  if (typeof window === 'undefined') return
  const cleanEmail = String(email || '').trim().toLowerCase()
  const resolvedType = isDemoAccountEmail(cleanEmail) ? 'demo' : 'registered'
  emitEvent('login_failed', {
    feature_name: 'Autentikasi Masuk',
    label: `Login gagal (${cleanEmail || 'email kosong'}): ${reason || 'Kredensial ditolak'}`,
    user_email: cleanEmail || null,
    account_type: resolvedType,
    metadata: { method: method || 'password', reason: String(reason || '').slice(0, 140) },
  })
}

export function trackRegister({ email, name, role }) {
  if (typeof window === 'undefined') return
  const cleanEmail = String(email || '').trim().toLowerCase()
  emitEvent('register', {
    feature_name: 'Pendaftaran Akun',
    label: `Daftar akun baru: ${name || cleanEmail} (${cleanEmail}) · Peran ${role || 'korban'}`,
    user_email: cleanEmail,
    user_name: name || null,
    user_role: role || 'korban',
    account_type: 'registered',
  })
}

export function trackLogout({ email, name, role, accountType } = {}) {
  if (typeof window === 'undefined') return
  emitEvent('logout', {
    feature_name: 'Autentikasi Keluar',
    label: `Logout: ${name || email || 'Pengguna'} (${role || 'korban'})`,
    user_email: email || activeSession?.user_email || null,
    user_name: name || activeSession?.user_name || null,
    user_role: role || activeSession?.user_role || null,
    account_type: accountType || activeSession?.account_type || 'visitor',
  })
  if (activeSession) {
    activeSession.user_id = null
    activeSession.user_email = null
    activeSession.user_name = null
    activeSession.user_role = null
    activeSession.account_type = 'visitor'
    activeSession.login_method = null
  }
}

export function trackScroll(pathname, percent) {
  if (typeof window === 'undefined' || isMonitorRoute(pathname)) return
  if (!activeSession) activeSession = buildBaseSession()

  const clamped = Math.min(100, Math.max(0, Math.round(Number(percent) || 0)))
  activeSession.max_scroll_percent = Math.max(activeSession.max_scroll_percent || 0, clamped)
  activeSession.scroll_count = (activeSession.scroll_count || 0) + 1

  const milestones = [25, 50, 75, 90, 100]
  const reached = scrollMilestonesByPath.get(pathname) || new Set()
  const hit = milestones.filter((m) => clamped >= m && !reached.has(m))

  if (hit.length > 0) {
    const highest = hit[hit.length - 1]
    hit.forEach((m) => reached.add(m))
    scrollMilestonesByPath.set(pathname, reached)
    const feature = resolveFeatureName(pathname)
    emitEvent('scroll', {
      path: pathname,
      feature_name: feature,
      scroll_percent: highest,
      label: `Scroll ${highest}% di ${feature}`,
      metadata: { maxScroll: activeSession.max_scroll_percent },
    })
  } else {
    activeSession.last_seen_at = new Date().toISOString()
    dispatchTelemetry({ ...activeSession }, null)
  }
}

export function trackFeatureUse(featureName, label, metadata = {}) {
  if (typeof window === 'undefined' || isMonitorRoute()) return
  emitEvent('feature_use', {
    feature_name: featureName || resolveFeatureName(window.location.pathname),
    label: label || featureName,
    metadata,
  })
}

export function sendHeartbeat() {
  if (typeof window === 'undefined' || isMonitorRoute() || !activeSession) return
  activeSession.status = document.visibilityState === 'hidden' ? 'idle' : 'online'
  activeSession.last_seen_at = new Date().toISOString()
  dispatchTelemetry({ ...activeSession }, null)
}

export function trackSessionEnd() {
  if (typeof window === 'undefined' || isMonitorRoute() || !activeSession) return
  emitEvent(
    'session_end',
    {
      feature_name: resolveFeatureName(window.location.pathname),
      label: `Sesi ditutup di ${resolveFeatureName(window.location.pathname)}`,
    },
    { useBeacon: true }
  )
}

// ---------- Monitor Dashboard Data & Realtime API ----------

export function verifyMonitorPasscode(code) {
  return String(code || '').trim() === MONITOR_PASSCODE
}

export async function fetchMonitorSnapshot(code) {
  const localSessions = readLocalArray(LOCAL_SESSIONS_KEY)
  const localEvents = readLocalArray(LOCAL_EVENTS_KEY)

  let serverSessions = []
  let serverEvents = []
  let source = 'local'

  try {
    const res = await fetch('/api/monitor', {
      headers: { 'x-monitor-code': String(code || '') },
      signal: AbortSignal.timeout(8000),
    })
    if (res.status === 401) {
      throw new Error('UNAUTHORIZED')
    }
    if (res.ok) {
      const json = await res.json()
      serverSessions = Array.isArray(json.sessions) ? json.sessions : []
      serverEvents = Array.isArray(json.events) ? json.events : []
      source = json.source || 'server'
    }
  } catch (err) {
    if (err.message === 'UNAUTHORIZED') throw err
  }

  const sessionMap = new Map()
  for (const s of localSessions) sessionMap.set(s.session_id, s)
  for (const s of serverSessions) {
    const prev = sessionMap.get(s.session_id)
    if (!prev || new Date(s.last_seen_at || 0).getTime() >= new Date(prev.last_seen_at || 0).getTime()) {
      sessionMap.set(s.session_id, s)
    }
  }

  const eventMap = new Map()
  for (const e of localEvents) eventMap.set(e.id, e)
  for (const e of serverEvents) {
    if (!eventMap.has(e.id)) eventMap.set(e.id, e)
  }

  const sessions = Array.from(sessionMap.values()).sort(
    (a, b) => new Date(b.last_seen_at || 0).getTime() - new Date(a.last_seen_at || 0).getTime()
  )
  const events = Array.from(eventMap.values())
    .sort((a, b) => new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime())
    .slice(0, 400)

  return { sessions, events, source }
}

export async function clearMonitorLogs(code) {
  writeLocalArray(LOCAL_SESSIONS_KEY, [])
  writeLocalArray(LOCAL_EVENTS_KEY, [])
  broadcastRealtime({ type: 'clear' })
  try {
    await fetch('/api/monitor', {
      method: 'DELETE',
      headers: { 'x-monitor-code': String(code || '') },
    })
  } catch {}
}

export function subscribeMonitorRealtime(onMessage) {
  const cleanups = []

  // 1. Cross-tab BroadcastChannel
  if (typeof BroadcastChannel !== 'undefined') {
    try {
      const bc = new BroadcastChannel(BROADCAST_NAME)
      bc.onmessage = (ev) => {
        if (ev?.data) onMessage(ev.data)
      }
      cleanups.push(() => bc.close())
    } catch {}
  }

  // 2. LocalStorage cross-tab sync
  if (typeof window !== 'undefined') {
    const onStorage = (ev) => {
      if (ev.key === LOCAL_SESSIONS_KEY || ev.key === LOCAL_EVENTS_KEY) {
        onMessage({ type: 'storage_sync' })
      }
    }
    window.addEventListener('storage', onStorage)
    cleanups.push(() => window.removeEventListener('storage', onStorage))
  }

  // 3. Supabase Realtime Broadcast (cross-device realtime!)
  if (supabase) {
    try {
      const ch = supabase
        .channel(`${SUPABASE_CHANNEL}-listener-${Math.random().toString(36).slice(2, 7)}`)
        .on('broadcast', { event: 'telemetry' }, ({ payload }) => {
          if (payload) onMessage(payload)
        })
        .subscribe()
      cleanups.push(() => {
        supabase.removeChannel(ch).catch?.(() => {})
      })
    } catch {}
  }

  return () => {
    cleanups.forEach((fn) => {
      try {
        fn()
      } catch {}
    })
  }
}
