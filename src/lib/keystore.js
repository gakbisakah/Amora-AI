// Penyimpanan kunci ECDSA P-256 persisten dan NON-EXTRACTABLE di IndexedDB.
// Kunci privat TIDAK PERNAH dapat diekspor keluar dari WebCrypto/IndexedDB.
// Mendukung sidik jari (fingerprint SHA-256 JWK), pendaftaran ke tabel user_keys, dan rotasi kunci.

import config from '../../config.json'

const DB_NAME = 'amora_keystore_v1'
const DB_VERSION = 1
const STORE_NAME = 'signing_keys'
const LOCAL_REGISTRY_KEY = config.storageKeys.userKeysLocal

const enc = new TextEncoder()

function toHex(buf) {
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

/**
 * Hitung sidik jari deterministik (SHA-256 hex) dari kunci publik JWK ECDSA P-256.
 * Hanya bidang kanonik (crv, kty, x, y) yang di-hash.
 */
export async function computeJwkFingerprint(publicJwk) {
  if (!publicJwk || !publicJwk.x || !publicJwk.y) {
    throw new Error('JWK kunci publik tidak valid')
  }
  const canonical = JSON.stringify({
    crv: publicJwk.crv || 'P-256',
    kty: publicJwk.kty || 'EC',
    x: publicJwk.x,
    y: publicJwk.y,
  })
  const digest = await crypto.subtle.digest('SHA-256', enc.encode(canonical))
  return toHex(digest)
}

function openKeyDb() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB tidak tersedia di lingkungan ini'))
      return
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION)
    req.onupgradeneeded = () => {
      const db = req.result
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' })
      }
    }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error || new Error('Gagal membuka IndexedDB keystore'))
  })
}

function idbGetAll(db) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly')
    const req = tx.objectStore(STORE_NAME).getAll()
    req.onsuccess = () => resolve(req.result || [])
    req.onerror = () => reject(req.error)
  })
}

function idbPut(db, record) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite')
    const req = tx.objectStore(STORE_NAME).put(record)
    req.onsuccess = () => resolve(record)
    req.onerror = () => reject(req.error)
  })
}

// Fallback in-memory hanya untuk lingkungan unit test tanpa IndexedDB (tetap non-extractable)
let memoryRecords = []

async function loadAllKeyRecords() {
  if (typeof indexedDB === 'undefined') return [...memoryRecords]
  const db = await openKeyDb()
  try {
    return await idbGetAll(db)
  } finally {
    db.close()
  }
}

async function saveKeyRecord(record) {
  if (typeof indexedDB === 'undefined') {
    memoryRecords = [...memoryRecords.filter((r) => r.id !== record.id), record]
    return record
  }
  const db = await openKeyDb()
  try {
    return await idbPut(db, record)
  } finally {
    db.close()
  }
}

function saveLocalPublicKeyRegistry(entry) {
  if (typeof localStorage === 'undefined') return
  try {
    const list = JSON.parse(localStorage.getItem(LOCAL_REGISTRY_KEY) || '[]')
    const filtered = list.filter((k) => k.fingerprint !== entry.fingerprint)
    localStorage.setItem(LOCAL_REGISTRY_KEY, JSON.stringify([entry, ...filtered]))
  } catch {}
}

function getLocalPublicKeyRegistry() {
  if (typeof localStorage === 'undefined') return []
  try {
    return JSON.parse(localStorage.getItem(LOCAL_REGISTRY_KEY) || '[]')
  } catch {
    return []
  }
}

async function generateNewNonExtractableRecord() {
  // PENTING: extractable = false -> kunci privat tidak bisa diekspor!
  const keyPair = await crypto.subtle.generateKey(
    { name: 'ECDSA', namedCurve: 'P-256' },
    false,
    ['sign', 'verify']
  )
  const publicJwk = await crypto.subtle.exportKey('jwk', keyPair.publicKey)
  const fingerprint = await computeJwkFingerprint(publicJwk)
  const now = new Date().toISOString()

  const record = {
    id: `key-${fingerprint.slice(0, 16)}`,
    fingerprint,
    privateKey: keyPair.privateKey,
    publicKey: keyPair.publicKey,
    publicJwk,
    alg: 'ES256',
    createdAt: now,
    active: true,
    revokedAt: null,
  }
  await saveKeyRecord(record)
  saveLocalPublicKeyRegistry({
    fingerprint,
    public_jwk: publicJwk,
    alg: 'ES256',
    status: 'active',
    created_at: now,
    revoked_at: null,
    source: 'local',
  })
  return record
}

/**
 * Ambil kunci penandatangan ECDSA P-256 aktif yang persisten di IndexedDB.
 * Jika belum ada, buat pasangan kunci baru yang non-extractable.
 */
export async function getOrCreateSigningKey() {
  const all = await loadAllKeyRecords()
  const active = all.find((k) => k.active && k.privateKey && k.publicJwk)
  if (active) return active
  return generateNewNonExtractableRecord()
}

export async function listLocalSigningKeys() {
  const all = await loadAllKeyRecords()
  return all
    .map((k) => ({
      id: k.id,
      fingerprint: k.fingerprint,
      alg: k.alg || 'ES256',
      createdAt: k.createdAt,
      active: Boolean(k.active),
      revokedAt: k.revokedAt || null,
      extractable: k.privateKey ? Boolean(k.privateKey.extractable) : false,
    }))
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
}

/**
 * Rotasi kunci ECDSA P-256: menonaktifkan kunci lama dan membuat kunci non-extractable baru.
 * Jika Supabase aktif & pengguna terautentikasi, kunci baru didaftarkan ke `user_keys` dan kunci lama ditandai revoked.
 */
export async function rotateSigningKey(supabaseClient = null, userId = null) {
  const all = await loadAllKeyRecords()
  const now = new Date().toISOString()
  for (const rec of all) {
    if (rec.active) {
      rec.active = false
      rec.revokedAt = now
      await saveKeyRecord(rec)
      saveLocalPublicKeyRegistry({
        fingerprint: rec.fingerprint,
        public_jwk: rec.publicJwk,
        alg: 'ES256',
        status: 'rotated',
        created_at: rec.createdAt,
        revoked_at: now,
        source: 'local',
      })
      if (supabaseClient && userId) {
        try {
          await supabaseClient
            .from(config.supabase.tables.userKeys)
            .update({ status: 'rotated', revoked_at: now })
            .eq('user_id', userId)
            .eq('fingerprint', rec.fingerprint)
        } catch {}
      }
    }
  }
  const fresh = await generateNewNonExtractableRecord()
  if (supabaseClient && userId) {
    await registerPublicKeyInSupabase(supabaseClient, userId, fresh)
  }
  return fresh
}

export async function registerPublicKeyInSupabase(supabaseClient, userId, keyRecord) {
  if (!supabaseClient || !userId || !keyRecord?.fingerprint) return null
  const payload = {
    user_id: userId,
    fingerprint: keyRecord.fingerprint,
    public_jwk: keyRecord.publicJwk,
    alg: 'ES256',
    status: 'active',
  }
  const { data, error } = await supabaseClient
    .from(config.supabase.tables.userKeys)
    .upsert(payload, { onConflict: 'fingerprint' })
    .select()
    .single()
  if (error) {
    return null
  }
  return data
}

/**
 * Cari status pendaftaran kunci publik berdasarkan sidik jari (fingerprint).
 * Memeriksa Supabase `user_keys` terlebih dahulu (bisa diakses publik untuk verifikasi),
 * lalu fallback ke registri lokal browser.
 */
export async function lookupRegisteredKey(supabaseClient, fingerprint) {
  if (!fingerprint) return { found: false, status: 'missing', source: 'none' }

  if (supabaseClient) {
    try {
      const { data, error } = await supabaseClient
        .from(config.supabase.tables.userKeys)
        .select('fingerprint, public_jwk, alg, status, created_at, revoked_at')
        .eq('fingerprint', fingerprint)
        .maybeSingle()
      if (!error && data) {
        return {
          found: true,
          status: data.status || (data.revoked_at ? 'rotated' : 'active'),
          createdAt: data.created_at,
          revokedAt: data.revoked_at,
          publicJwk: data.public_jwk,
          source: 'supabase',
        }
      }
    } catch {}
  }

  const localEntry = getLocalPublicKeyRegistry().find((k) => k.fingerprint === fingerprint)
  if (localEntry) {
    return {
      found: true,
      status: localEntry.status || 'active',
      createdAt: localEntry.created_at,
      revokedAt: localEntry.revoked_at,
      publicJwk: localEntry.public_jwk,
      source: 'local',
    }
  }

  return { found: false, status: 'unregistered', source: 'none' }
}

export function resetMemoryKeystoreForTests() {
  memoryRecords = []
}
