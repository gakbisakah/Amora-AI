import { describe, it, expect } from 'vitest'
import {
  validatePassword,
  redactPII,
  generateSecureToken,
  panicWipe,
} from '../../src/lib/security.js'

describe('Keamanan Autentikasi, Redaksi PII & Panic Wipe', () => {
  it('menolak kata sandi < 8 karakter dan sandi umum, serta menerima sandi kuat', () => {
    expect(validatePassword('12345').valid).toBe(false)
    expect(validatePassword('1234567').valid).toBe(false)
    expect(validatePassword('12345678').valid).toBe(false)
    expect(validatePassword('password').valid).toBe(false)
    expect(validatePassword('indonesia123').valid).toBe(false)
    expect(validatePassword('aaaaaaaa').valid).toBe(false)

    expect(validatePassword('Kopi-Sore-Bandung!92').valid).toBe(true)
  })

  it('menyaring/meredaksi PII (NIK, telepon, email, IP, kartu, token URL) sebelum ke AI', () => {
    const raw =
      'Hubungi saya di budi.santoso@example.com atau WA +62 812-3456-7890, NIK 3273011205980001, IP 192.168.1.44, link https://site.test/?token=secret123'
    const clean = redactPII(raw)
    expect(clean).not.toContain('budi.santoso@example.com')
    expect(clean).not.toContain('812-3456-7890')
    expect(clean).not.toContain('3273011205980001')
    expect(clean).not.toContain('192.168.1.44')
    expect(clean).not.toContain('secret123')
    expect(clean).toContain('[EMAIL_DISAMARKAN]')
    expect(clean).toContain('[NIK_DISAMARKAN]')
    expect(clean).toContain('[TELEPON_DISAMARKAN]')
  })

  it('menghasilkan token aman dengan panjang unik menggunakan WebCrypto', () => {
    const t1 = generateSecureToken(24)
    const t2 = generateSecureToken(24)
    expect(t1.length).toBeGreaterThanOrEqual(32)
    expect(t1).not.toBe(t2)
  })

  it('menjalankan panicWipe penuh (< 1 detik) dan membersihkan localStorage & sessionStorage', async () => {
    localStorage.setItem('amora_ai_evidence', '[{"sha256":"abc"}]')
    sessionStorage.setItem('amora_ai_active_incoming_case', '{"title":"rahasia"}')

    let signedOut = false
    const fakeSupabase = {
      auth: {
        signOut: async () => {
          signedOut = true
        },
      },
    }

    const res = await panicWipe({ supabaseClient: fakeSupabase, redirect: false })
    expect(res.wiped).toBe(true)
    expect(res.elapsedMs).toBeLessThan(1000)
    expect(signedOut).toBe(true)
    expect(localStorage.length).toBe(0)
    expect(sessionStorage.length).toBe(0)
  })
})
