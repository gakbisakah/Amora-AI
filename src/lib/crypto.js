// Seluruh operasi di sini berjalan lokal di browser (W3C Web Crypto API).
const enc = new TextEncoder()
export const toHex = (b) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('')
export const hexToBytes = (h) => new Uint8Array(h.match(/../g).map((x) => parseInt(x, 16)))
export const toB64 = (b) => btoa(String.fromCharCode(...new Uint8Array(b)))
export const fromB64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0))

export async function sha256File(file) {
  return toHex(await crypto.subtle.digest('SHA-256', await file.arrayBuffer()))
}

let keys
const getKeys = () =>
  (keys ??= crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign', 'verify']))

// Payload: formatVersion|hashHex|timestamp  → ECDSA P-256 / SHA-256
export async function signEvidence(hashHex, ts = new Date().toISOString()) {
  const { privateKey, publicKey } = await getKeys()
  const payload = `1|${hashHex}|${ts}`
  const sig = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, privateKey, enc.encode(payload))
  return { payload, ts, signature: toB64(sig), publicKey: await crypto.subtle.exportKey('jwk', publicKey) }
}

export async function verifySignature({ payload, value, publicKey }) {
  try {
    const key = await crypto.subtle.importKey('jwk', publicKey, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify'])
    return await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, key, fromB64(value), enc.encode(payload))
  } catch { return false }
}

// Manifes bergaya C2PA (BUKAN implementasi C2PA penuh/berlisensi)
export function buildManifest({ name, mime, size, sha256, sig }) {
  return {
    '@context': 'https://c2pa.org/specifications/ (style-only)',
    claim_generator: 'Amora AI/1.0',
    title: name, format: mime || 'application/octet-stream', size,
    assertions: [
      { label: 'amora_ai.hash', data: { alg: 'SHA-256', value: sha256 } },
      { label: 'amora_ai.timestamp', data: { iso8601: sig.ts } },
      { label: 'amora_ai.privacy', data: { fileUploaded: false, processing: 'client-side' } },
    ],
    signature: { alg: 'ES256', payload: sig.payload, value: sig.signature, publicKey: sig.publicKey },
  }
}

// Merkle root: sha256(bytes(left) || bytes(right)); simpul ganjil diduplikasi
export async function merkleRoot(hashes) {
  if (!hashes.length) return null
  let level = [...hashes]
  while (level.length > 1) {
    const next = []
    for (let i = 0; i < level.length; i += 2) {
      const a = hexToBytes(level[i]), b = hexToBytes(level[i + 1] ?? level[i])
      const buf = new Uint8Array(64); buf.set(a); buf.set(b, 32)
      next.push(toHex(await crypto.subtle.digest('SHA-256', buf)))
    }
    level = next
  }
  return level[0]
}

export const download = (data, name, type = 'application/json') => {
  const url = URL.createObjectURL(new Blob([data], { type }))
  const a = Object.assign(document.createElement('a'), { href: url, download: name })
  a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000)
}
