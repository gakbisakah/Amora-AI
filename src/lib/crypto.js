// Seluruh operasi di sini berjalan 100% lokal di browser (W3C Web Crypto API).
// Dilarang membuat kripto sendiri atau menggunakan Math.random untuk keamanan.
import { computeJwkFingerprint, getOrCreateSigningKey, registerPublicKeyInSupabase } from './keystore.js'

const enc = new TextEncoder()
const dec = new TextDecoder()

export const toHex = (b) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('')
export const hexToBytes = (h) => {
  const clean = String(h || '').trim()
  if (!clean || clean.length % 2 !== 0 || !/^[0-9a-fA-F]+$/.test(clean)) {
    throw new Error('Format hex tidak valid')
  }
  return new Uint8Array(clean.match(/../g).map((x) => parseInt(x, 16)))
}

export const toB64 = (b) => {
  const bytes = new Uint8Array(b)
  let binary = ''
  const chunkSize = 0x8000
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize))
  }
  return btoa(binary)
}

export const fromB64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0))

export const toB64Url = (b) => toB64(b).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '')
export const fromB64Url = (s) => {
  const padded = String(s).replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((String(s).length + 3) % 4)
  return fromB64(padded)
}

export async function sha256Bytes(bytes) {
  return toHex(await crypto.subtle.digest('SHA-256', bytes))
}

export async function sha256Text(text) {
  return sha256Bytes(enc.encode(String(text)))
}

export async function sha256File(file) {
  return toHex(await crypto.subtle.digest('SHA-256', await file.arrayBuffer()))
}

// Payload: formatVersion|hashHex|timestamp|fingerprint → ECDSA P-256 / SHA-256
// Menggunakan kunci persisten NON-EXTRACTABLE di IndexedDB
export async function signEvidence(hashHex, ts = new Date().toISOString(), opts = {}) {
  const keyRec = await getOrCreateSigningKey()
  // Signing is a local cryptographic operation. Key-directory synchronization is
  // best-effort and must never block the user's ability to seal evidence offline.
  if (opts.supabaseClient && opts.userId) {
    void registerPublicKeyInSupabase(opts.supabaseClient, opts.userId, keyRec).catch(() => {})
  }
  const payload = `2|${hashHex}|${ts}|${keyRec.fingerprint}`
  const sig = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, keyRec.privateKey, enc.encode(payload))
  return {
    payload,
    ts,
    signature: toB64(sig),
    publicKey: keyRec.publicJwk,
    fingerprint: keyRec.fingerprint,
  }
}

export async function verifySignature({ payload, value, publicKey }) {
  try {
    const key = await crypto.subtle.importKey('jwk', publicKey, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify'])
    return await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, key, fromB64(value), enc.encode(payload))
  } catch {
    return false
  }
}

export async function verifyManifestSignerFingerprint(manifest) {
  const jwk = manifest?.signature?.publicKey
  if (!jwk) return { ok: false, computed: null, claimed: manifest?.signer?.fingerprint || null }
  const computed = await computeJwkFingerprint(jwk)
  const claimed = manifest?.signer?.fingerprint || null
  // Jika manifes v2 mencantumkan signer.fingerprint, wajib cocok persis
  const ok = claimed ? computed === claimed : true
  return { ok, computed, claimed }
}

// Manifes bergaya C2PA (BUKAN implementasi C2PA penuh/berlisensi) — memuat signer.fingerprint
export function buildManifest({ name, mime, size, sha256, sig }) {
  return {
    '@context': 'https://c2pa.org/specifications/ (style-only)',
    claim_generator: 'Amora AI/2.0',
    title: name,
    format: mime || 'application/octet-stream',
    size,
    signer: {
      fingerprint: sig.fingerprint,
      alg: 'ES256',
      keyStorage: 'non-extractable-indexeddb',
    },
    assertions: [
      { label: 'amora_ai.hash', data: { alg: 'SHA-256', value: sha256 } },
      { label: 'amora_ai.timestamp', data: { iso8601: sig.ts } },
      { label: 'amora_ai.privacy', data: { fileUploaded: false, processing: 'client-side' } },
    ],
    signature: {
      alg: 'ES256',
      payload: sig.payload,
      value: sig.signature,
      publicKey: sig.publicKey,
    },
  }
}

// Merkle root: sha256(bytes(left) || bytes(right)); simpul ganjil diduplikasi
export async function merkleRoot(hashes) {
  if (!hashes.length) return null
  let level = [...hashes]
  while (level.length > 1) {
    const next = []
    for (let i = 0; i < level.length; i += 2) {
      const a = hexToBytes(level[i])
      const b = hexToBytes(level[i + 1] ?? level[i])
      const buf = new Uint8Array(64)
      buf.set(a)
      buf.set(b, 32)
      next.push(toHex(await crypto.subtle.digest('SHA-256', buf)))
    }
    level = next
  }
  return level[0]
}

// ===== Enkripsi E2EE Paket Kasus (AES-256-GCM) =====
// Kunci 256-bit dihasilkan lokal dan HANYA ditaruh di fragmen URL (#k=...), tidak pernah dikirim ke server.
export async function encryptCasePackage(payloadObj) {
  const key = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, true, ['encrypt', 'decrypt'])
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const plaintext = enc.encode(JSON.stringify(payloadObj))
  const ciphertext = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, plaintext)
  const rawKey = await crypto.subtle.exportKey('raw', key)
  return {
    ciphertextB64: toB64(ciphertext),
    ivB64: toB64(iv),
    keyFragment: toB64Url(rawKey),
    alg: 'AES-256-GCM',
  }
}

export async function decryptCasePackage(ciphertextB64, ivB64, keyFragment) {
  const rawKey = fromB64Url(keyFragment)
  const key = await crypto.subtle.importKey('raw', rawKey, { name: 'AES-GCM' }, false, ['decrypt'])
  const iv = fromB64(ivB64)
  const ct = fromB64(ciphertextB64)
  const plainBuf = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, ct)
  return JSON.parse(dec.decode(plainBuf))
}

// ===== Cadangan Lokal Terenkripsi (PBKDF2 SHA-256 + AES-256-GCM) =====
export async function encryptBackup(dataObj, passphrase) {
  if (!passphrase || String(passphrase).length < 8) {
    throw new Error('Frasa sandi cadangan minimal 8 karakter.')
  }
  const salt = crypto.getRandomValues(new Uint8Array(16))
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const iterations = 310000
  const baseKey = await crypto.subtle.importKey('raw', enc.encode(passphrase), 'PBKDF2', false, ['deriveKey'])
  const aesKey = await crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt, iterations, hash: 'SHA-256' },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt']
  )
  const plaintext = enc.encode(JSON.stringify(dataObj))
  const ciphertext = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, aesKey, plaintext)
  return {
    format: 'amora-encrypted-backup-v1',
    kdf: { alg: 'PBKDF2', hash: 'SHA-256', iterations, salt: toB64(salt) },
    cipher: { alg: 'AES-256-GCM', iv: toB64(iv) },
    ciphertext: toB64(ciphertext),
    createdAt: new Date().toISOString(),
  }
}

export async function decryptBackup(backupEnvelope, passphrase) {
  if (!backupEnvelope || backupEnvelope.format !== 'amora-encrypted-backup-v1') {
    throw new Error('Format berkas cadangan tidak dikenali.')
  }
  const salt = fromB64(backupEnvelope.kdf.salt)
  const iv = fromB64(backupEnvelope.cipher.iv)
  const iterations = Number(backupEnvelope.kdf.iterations) || 310000
  const baseKey = await crypto.subtle.importKey('raw', enc.encode(passphrase), 'PBKDF2', false, ['deriveKey'])
  const aesKey = await crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt, iterations, hash: 'SHA-256' },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['decrypt']
  )
  const plainBuf = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv },
    aesKey,
    fromB64(backupEnvelope.ciphertext)
  )
  return JSON.parse(dec.decode(plainBuf))
}

export const download = (data, name, type = 'application/json') => {
  const url = URL.createObjectURL(new Blob([data], { type }))
  const a = Object.assign(document.createElement('a'), { href: url, download: name })
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
