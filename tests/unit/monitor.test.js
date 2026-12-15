import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  isDemoAccountEmail,
  isMonitorRoute,
  parseUserAgent,
  resolveFeatureName,
  verifyMonitorPasscode,
} from '../../src/lib/monitor.js'
import monitorApi from '../../api/monitor.js'

function createMockRes() {
  return {
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code
      return this
    },
    json(payload) {
      this.body = payload
      return this
    },
    end(msg) {
      this.body = msg
      return this
    },
  }
}

describe('monitor utilities', () => {
  it('validates passcode 0606 strictly', () => {
    expect(verifyMonitorPasscode('0606')).toBe(true)
    expect(verifyMonitorPasscode(' 0606 ')).toBe(true)
    expect(verifyMonitorPasscode('0000')).toBe(false)
    expect(verifyMonitorPasscode('1234')).toBe(false)
    expect(verifyMonitorPasscode('')).toBe(false)
  })

  it('detects demo account emails vs regular emails', () => {
    expect(isDemoAccountEmail('korban@amora.id')).toBe(true)
    expect(isDemoAccountEmail('ADMIN@AMORA.ID')).toBe(true)
    expect(isDemoAccountEmail('penyidik@amora.id')).toBe(true)
    expect(isDemoAccountEmail('pengguna.asli@gmail.com')).toBe(false)
  })

  it('resolves routes to human-readable feature names', () => {
    expect(resolveFeatureName('/')).toBe('Landing Page')
    expect(resolveFeatureName('/app/brankas')).toBe('Brankas Bukti')
    expect(resolveFeatureName('/app/hukum')).toBe('Asisten Hukum AI')
    expect(isMonitorRoute('/monitor')).toBe(true)
    expect(isMonitorRoute('/app/brankas')).toBe(false)
  })

  it('parses device name, OS, and browser from User-Agent', () => {
    const win = parseUserAgent(
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
      { platformVersion: '15.0.0' }
    )
    expect(win.deviceName).toBe('Windows 11 PC')
    expect(win.deviceType).toBe('Desktop')
    expect(win.browser).toBe('Chrome 131')

    const samsung = parseUserAgent(
      'Mozilla/5.0 (Linux; Android 14; SM-S918B Build/UP1A.231005.007) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36'
    )
    expect(samsung.deviceName).toBe('Samsung Galaxy (SM-S918B)')
    expect(samsung.deviceType).toBe('Mobile')
    expect(samsung.os).toBe('Android 14')

    const iphone = parseUserAgent(
      'Mozilla/5.0 (iPhone; CPU iPhone OS 17_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.6 Mobile/15E148 Safari/604.1'
    )
    expect(iphone.deviceName).toBe('Apple iPhone')
    expect(iphone.deviceType).toBe('Mobile')
    expect(iphone.os).toBe('iOS 17.6')
    expect(iphone.browser).toBe('Safari 17')
  })
})

describe('/api/monitor database-only endpoint', () => {
  const dbSessions = []
  const dbEvents = []
  const origUrl = process.env.SUPABASE_URL
  const origKey = process.env.SUPABASE_SERVICE_ROLE_KEY

  beforeEach(() => {
    dbSessions.length = 0
    dbEvents.length = 0
    process.env.SUPABASE_URL = 'https://mock.supabase.co'
    process.env.SUPABASE_SERVICE_ROLE_KEY = 'mock-service-key'

    vi.stubGlobal(
      'fetch',
      vi.fn(async (url, opts = {}) => {
        const u = String(url)
        const method = (opts.method || 'GET').toUpperCase()
        if (method === 'POST' && u.includes('/rest/v1/monitor_sessions')) {
          const row = JSON.parse(opts.body)
          const idx = dbSessions.findIndex((s) => s.session_id === row.session_id)
          if (idx >= 0) dbSessions[idx] = row
          else dbSessions.push(row)
          return { ok: true, status: 201, text: async () => '' }
        }
        if (method === 'POST' && u.includes('/rest/v1/monitor_events')) {
          dbEvents.push(JSON.parse(opts.body))
          return { ok: true, status: 201, text: async () => '' }
        }
        if (method === 'GET' && u.includes('/rest/v1/monitor_sessions')) {
          return { ok: true, status: 200, text: async () => JSON.stringify(dbSessions) }
        }
        if (method === 'GET' && u.includes('/rest/v1/monitor_events')) {
          return { ok: true, status: 200, text: async () => JSON.stringify(dbEvents) }
        }
        if (method === 'GET' && u.includes('/rest/v1/profiles')) {
          return { ok: true, status: 200, text: async () => JSON.stringify([]) }
        }
        if (method === 'DELETE' && u.includes('/rest/v1/monitor_events?id=eq.')) {
          const id = decodeURIComponent(u.split('id=eq.')[1])
          const idx = dbEvents.findIndex((e) => e.id === id)
          if (idx >= 0) dbEvents.splice(idx, 1)
          return { ok: true, status: 204, text: async () => '' }
        }
        if (method === 'DELETE' && u.includes('/rest/v1/monitor_events?session_id=eq.')) {
          const sid = decodeURIComponent(u.split('session_id=eq.')[1])
          for (let i = dbEvents.length - 1; i >= 0; i -= 1) {
            if (dbEvents[i].session_id === sid) dbEvents.splice(i, 1)
          }
          return { ok: true, status: 204, text: async () => '' }
        }
        if (method === 'DELETE' && u.includes('/rest/v1/monitor_sessions?session_id=eq.')) {
          const sid = decodeURIComponent(u.split('session_id=eq.')[1])
          const idx = dbSessions.findIndex((s) => s.session_id === sid)
          if (idx >= 0) dbSessions.splice(idx, 1)
          return { ok: true, status: 204, text: async () => '' }
        }
        if (method === 'DELETE' && u.includes('neq.__none__')) {
          if (u.includes('monitor_events')) dbEvents.length = 0
          if (u.includes('monitor_sessions')) dbSessions.length = 0
          return { ok: true, status: 204, text: async () => '' }
        }
        return { ok: false, status: 404, text: async () => 'Not found' }
      })
    )
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    if (origUrl === undefined) delete process.env.SUPABASE_URL
    else process.env.SUPABASE_URL = origUrl
    if (origKey === undefined) delete process.env.SUPABASE_SERVICE_ROLE_KEY
    else process.env.SUPABASE_SERVICE_ROLE_KEY = origKey
  })

  it('rejects GET and DELETE without passcode 0606', async () => {
    const getRes = createMockRes()
    await monitorApi({ method: 'GET', url: '/api/monitor', headers: {} }, getRes)
    expect(getRes.statusCode).toBe(401)

    const delRes = createMockRes()
    await monitorApi({ method: 'DELETE', url: '/api/monitor?all=1', headers: {} }, delRes)
    expect(delRes.statusCode).toBe(401)
  })

  it('ignores automated headless/preview bots on POST', async () => {
    const botRes = createMockRes()
    await monitorApi(
      {
        method: 'POST',
        url: '/api/monitor',
        headers: {
          'user-agent': 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) HeadlessChrome/130.0.0.0 Safari/537.36',
        },
        body: {
          session: {
            session_id: 'ses-bot-1',
            device: { screen: '800×600', viewport: '1280×800' },
          },
        },
      },
      botRes
    )
    expect(botRes.statusCode).toBe(200)
    expect(botRes.body.ignored).toBe('bot')
    expect(dbSessions).toHaveLength(0)
  })

  it('stores directly to database, reads back, and supports single & bulk delete', async () => {
    const postRes = createMockRes()
    await monitorApi(
      {
        method: 'POST',
        url: '/api/monitor',
        headers: {
          'x-forwarded-for': '114.122.10.20',
          'x-vercel-ip-city': 'Jakarta',
          'x-vercel-ip-country': 'ID',
        },
        body: {
          session: {
            session_id: 'ses-db-1',
            visitor_id: 'vis-db-1',
            account_type: 'demo',
            user_email: 'korban@amora.id',
            user_name: 'Pelapor Demo',
            max_scroll_percent: 75,
            features_used: ['Landing Page', 'Brankas Bukti'],
            device: { deviceName: 'Windows 11 PC', deviceType: 'Desktop', os: 'Windows 11', browser: 'Chrome 131' },
          },
          event: {
            id: 'evt-db-1',
            session_id: 'ses-db-1',
            visitor_id: 'vis-db-1',
            event_type: 'login',
            feature_name: 'Autentikasi Masuk',
            label: 'Login Akun Demo: Pelapor Demo',
            account_type: 'demo',
            user_email: 'korban@amora.id',
          },
        },
      },
      postRes
    )
    expect(postRes.statusCode).toBe(200)
    expect(postRes.body.stored).toBe('database')

    const getRes = createMockRes()
    await monitorApi(
      { method: 'GET', url: '/api/monitor', headers: { 'x-monitor-code': '0606' } },
      getRes
    )
    expect(getRes.statusCode).toBe(200)
    expect(getRes.body.dbReady).toBe(true)
    expect(getRes.body.sessions).toHaveLength(1)
    expect(getRes.body.events).toHaveLength(1)

    // Hapus satu event spesifik dari database
    const delEvtRes = createMockRes()
    await monitorApi(
      { method: 'DELETE', url: '/api/monitor?eventId=evt-db-1', headers: { 'x-monitor-code': '0606' } },
      delEvtRes
    )
    expect(delEvtRes.statusCode).toBe(200)
    expect(dbEvents).toHaveLength(0)

    // Hapus satu sesi spesifik dari database
    const delSessRes = createMockRes()
    await monitorApi(
      { method: 'DELETE', url: '/api/monitor?sessionId=ses-db-1', headers: { 'x-monitor-code': '0606' } },
      delSessRes
    )
    expect(delSessRes.statusCode).toBe(200)
    expect(dbSessions).toHaveLength(0)
  })
})
