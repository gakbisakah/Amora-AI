// Utilitas keamanan inti Amora AI:
// - Validasi kata sandi (minimal 8 karakter, tolak sandi umum, tanpa padding)
// - Redaksi PII sebelum teks dikirim ke AI
// - Token acak kriptografis (WebCrypto, tanpa Math.random)
// - Panic Wipe penuh untuk Keluar Cepat (<1 detik)

import config from '../../config.json'

const COMMON_PASSWORDS = new Set([
  '12345678',
  '123456789',
  '1234567890',
  '00000000',
  '11111111',
  '22222222',
  '87654321',
  'password',
  'password1',
  'password123',
  'qwerty123',
  'qwertyui',
  'qwertyuiop',
  'admin123',
  'admin1234',
  'administrator',
  'indonesia',
  'indonesia123',
  'rahasia1',
  'rahasia123',
  'bismillah',
  'bismillah123',
  'sayangku',
  'cintaku1',
  'amora123',
  'amora2024',
  'amora2025',
  'amora2026',
  'iloveyou',
  'letmein1',
  'welcome1',
  'abc12345',
  'abcd1234',
  '1q2w3e4r',
  'passw0rd',
  'p@ssw0rd',
  'test1234',
  'pengguna',
  'korban123',
  'pendamping',
  'penyidik',
])

export function validatePassword(password) {
  const pw = String(password ?? '')
  if (pw.length < 8) {
    return { valid: false, reason: 'Kata sandi minimal 8 karakter.' }
  }
  if (pw.length > 128) {
    return { valid: false, reason: 'Kata sandi maksimal 128 karakter.' }
  }
  const lower = pw.toLowerCase().trim()
  if (COMMON_PASSWORDS.has(lower)) {
    return { valid: false, reason: 'Kata sandi terlalu umum. Gunakan kombinasi frasa atau huruf, angka, dan simbol yang unik.' }
  }
  if (/^(.)\1+$/.test(pw)) {
    return { valid: false, reason: 'Kata sandi tidak boleh berisi satu karakter berulang saja.' }
  }
  if (/^(01234567|12345678|23456789|abcdefgh|qwertyui)/i.test(lower)) {
    return { valid: false, reason: 'Kata sandi mengandung urutan karakter yang terlalu mudah ditebak.' }
  }
  return { valid: true, reason: '' }
}

/**
 * Redaksi PII (Personally Identifiable Information) sebelum teks dikirim ke layanan AI.
 * Menyamarkan NIK (16 digit), nomor telepon Indonesia/internasional, email,
 * nomor rekening/kartu, serta token URL sensitif.
 */
export function redactPII(input) {
  if (input === null || input === undefined) return ''
  let text = String(input)

  // Email
  text = text.replace(/\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g, '[EMAIL_DISAMARKAN]')

  // NIK Indonesia (16 digit berturut-turut)
  text = text.replace(/\b\d{16}\b/g, '[NIK_DISAMARKAN]')

  // Nomor telepon Indonesia (+62 / 62 / 08) & internasional (sebelum pola nomor finansial)
  text = text.replace(/(?:\+62|62|0)[\s-]?8\d{1,3}[\s-]?\d{3,4}[\s-]?\d{3,5}\b/g, '[TELEPON_DISAMARKAN]')
  text = text.replace(/\+\d{1,3}[\s-]?\d{2,4}[\s-]?\d{3,4}[\s-]?\d{3,5}\b/g, '[TELEPON_DISAMARKAN]')

  // Nomor kartu / rekening panjang (13-19 digit dengan spasi/tanda hubung)
  text = text.replace(/\b(?:\d[ -]?){13,19}\b/g, '[NOMOR_FINANSIAL_DISAMARKAN]')

  // Alamat IP v4
  text = text.replace(/\b(?:\d{1,3}\.){3}\d{1,3}\b/g, '[IP_DISAMARKAN]')

  // Query string token/auth pada URL
  text = text.replace(/([?&](?:token|key|auth|sig|password|secret|k)=)[^&\s#]+/gi, '$1[DISAMARKAN]')

  // Label eksplisit nama/alamat KTP
  text = text.replace(/\b(NIK|No\.?\s*KTP|No\.?\s*HP|No\.?\s*WA|Alamat\s*Rumah)\s*[:=]\s*[^\n,;]+/gi, '$1: [DATA_PRIBADI_DISAMARKAN]')

  return text
}

export function generateSecureToken(byteLength = 24) {
  const bytes = new Uint8Array(byteLength)
  crypto.getRandomValues(bytes)
  let binary = ''
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i])
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '')
}

export function generateSecureHex(byteLength = 16) {
  const bytes = new Uint8Array(byteLength)
  crypto.getRandomValues(bytes)
  return [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('')
}

const KNOWN_IDB_DATABASES = ['amora_keystore_v1', 'amora_offline_v1']

function deleteIndexedDb(name) {
  return new Promise((resolve) => {
    try {
      const req = indexedDB.deleteDatabase(name)
      req.onsuccess = () => resolve(true)
      req.onerror = () => resolve(false)
      req.onblocked = () => resolve(false)
    } catch {
      resolve(false)
    }
  })
}

/**
 * Panic Wipe penuh untuk tombol Keluar Cepat / Esc 2x (< 1 detik):
 * - Menghapus localStorage & sessionStorage
 * - Menghapus seluruh IndexedDB (termasuk kunci ECDSA lokal)
 * - Menghapus Cache Storage
 * - Melepas seluruh Service Worker
 * - Memanggil supabase.auth.signOut()
 * - Mengalihkan ke situs netral dengan window.location.replace()
 */
export async function panicWipe({ supabaseClient = null, redirect = true, targetUrl = null } = {}) {
  const startedAt = Date.now()
  const neutralUrl =
    targetUrl ||
    (typeof import.meta !== 'undefined' && import.meta.env?.VITE_QUICK_EXIT_URL) ||
    config.app.quickExitUrl ||
    'https://id.wikipedia.org/wiki/Cuaca'

  // 1. Bersihkan synchronous storages seketika
  try { sessionStorage.clear() } catch {}
  try { localStorage.clear() } catch {}

  // 2. Jalankan operasi async secara paralel dengan batas waktu ketat (< 650ms agar total < 1 detik)
  const asyncTasks = []

  // Sign out Supabase (scope local + global best-effort)
  if (supabaseClient?.auth?.signOut) {
    asyncTasks.push(
      Promise.resolve()
        .then(() => supabaseClient.auth.signOut({ scope: 'local' }))
        .catch(() => {})
    )
  }

  // Hapus seluruh IndexedDB termasuk kunci lokal
  if (typeof indexedDB !== 'undefined') {
    asyncTasks.push(
      (async () => {
        const names = new Set(KNOWN_IDB_DATABASES)
        try {
          if (typeof indexedDB.databases === 'function') {
            const dbs = await indexedDB.databases()
            for (const db of dbs || []) {
              if (db?.name) names.add(db.name)
            }
          }
        } catch {}
        await Promise.all([...names].map((n) => deleteIndexedDb(n)))
      })()
    )
  }

  // Hapus Cache Storage
  if (typeof caches !== 'undefined' && typeof caches.keys === 'function') {
    asyncTasks.push(
      caches
        .keys()
        .then((keys) => Promise.all(keys.map((k) => caches.delete(k))))
        .catch(() => {})
    )
  }

  // Unregister Service Workers
  if (typeof navigator !== 'undefined' && navigator.serviceWorker?.getRegistrations) {
    asyncTasks.push(
      navigator.serviceWorker
        .getRegistrations()
        .then((regs) => Promise.all(regs.map((r) => r.unregister())))
        .catch(() => {})
    )
  }

  // Tunggu semua selesai atau maksimal 650ms agar tetap < 1 detik
  await Promise.race([
    Promise.allSettled(asyncTasks),
    new Promise((resolve) => setTimeout(resolve, 650)),
  ])

  const elapsedMs = Date.now() - startedAt

  if (redirect && typeof window !== 'undefined' && window.location) {
    window.location.replace(neutralUrl)
  }

  return { wiped: true, elapsedMs, neutralUrl }
}
