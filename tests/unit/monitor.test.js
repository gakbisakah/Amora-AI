import { describe, expect, it } from 'vitest'
import {
  isDemoAccountEmail,
  isMonitorRoute,
  parseUserAgent,
  resolveFeatureName,
  verifyMonitorPasscode,
} from '../../src/lib/monitor.js'
import monitorApi from '../../api/monitor.js'

function createMockRes() {
  const res = {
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
  return res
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

describe('/api/monitor endpoint', () => {
  it('rejects GET without passcode 0606', async () => {
    const res = createMockRes()
    await monitorApi({ method: 'GET', url: '/api/monitor', headers: {} }, res)
    expect(res.statusCode).toBe(401)
  })

  it('ingests telemetry POST and returns it for authorized GET 0606', async () => {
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
            session_id: 'ses-test-1',
            visitor_id: 'vis-test-1',
            account_type: 'demo',
            user_email: 'korban@amora.id',
            user_name: 'Pelapor Demo',
            max_scroll_percent: 75,
            features_used: ['Landing Page', 'Brankas Bukti'],
            device: { deviceName: 'Windows 11 PC', deviceType: 'Desktop', os: 'Windows 11', browser: 'Chrome 131' },
          },
          event: {
            id: 'evt-test-1',
            session_id: 'ses-test-1',
            visitor_id: 'vis-test-1',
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

    const getRes = createMockRes()
    await monitorApi(
      {
        method: 'GET',
        url: '/api/monitor',
        headers: { 'x-monitor-code': '0606' },
      },
      getRes
    )
    expect(getRes.statusCode).toBe(200)
    expect(getRes.body.ok).toBe(true)
    const foundSession = getRes.body.sessions.find((s) => s.session_id === 'ses-test-1')
    expect(foundSession).toBeTruthy()
    expect(foundSession.location.city).toBe('Jakarta')
    expect(foundSession.ip_address).toBe('114.122.10.20')
    expect(foundSession.max_scroll_percent).toBe(75)
    expect(getRes.body.events.some((e) => e.id === 'evt-test-1')).toBe(true)
  })
})
