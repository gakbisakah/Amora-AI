import { describe, it, expect, beforeEach } from 'vitest'
import {
  sha256Text,
  sha256Bytes,
  signEvidence,
  verifySignature,
  buildManifest,
  verifyManifestSignerFingerprint,
  encryptCasePackage,
  decryptCasePackage,
  hexToBytes,
} from '../../src/lib/crypto.js'
import {
  getOrCreateSigningKey,
  rotateSigningKey,
  lookupRegisteredKey,
  resetMemoryKeystoreForTests,
} from '../../src/lib/keystore.js'
import {
  OTS_MAGIC,
  buildTestConfirmedOts,
  verifyOtsProof,
} from '../../src/lib/ots.js'

function buildTestPendingOts(hashHex, calendarUrl = 'https://alice.btc.calendar.opentimestamps.org') {
  const digest = hexToBytes(hashHex)
  const uriBytes = new TextEncoder().encode(calendarUrl)
  const payload = new Uint8Array(1 + uriBytes.length)
  payload[0] = uriBytes.length
  payload.set(uriBytes, 1)

  const pendingTag = hexToBytes('83dfe30d2ef90c8e')
  const tail = new Uint8Array(1 + 8 + 1 + payload.length)
  tail[0] = 0x00
  tail.set(pendingTag, 1)
  tail[9] = payload.length
  tail.set(payload, 10)

  const out = new Uint8Array(OTS_MAGIC.length + 2 + 32 + tail.length)
  out.set(OTS_MAGIC)
  out[OTS_MAGIC.length] = 1
  out[OTS_MAGIC.length + 1] = 0x08
  out.set(digest, OTS_MAGIC.length + 2)
  out.set(tail, OTS_MAGIC.length + 34)
  return out
}

describe('TEST 2, 3, 4 & OTS — Kriptografi WebCrypto Amora AI', () => {
  beforeEach(() => {
    resetMemoryKeystoreForTests()
    localStorage.clear()
  })

  it('TEST 2: SHA-256 deterministik, mendeteksi perubahan 1 byte, dan menangani input kosong aman', async () => {
    const h1 = await sha256Text('bukti-asli-korban-2026')
    const h2 = await sha256Text('bukti-asli-korban-2026')
    expect(h1).toBe(h2)
    expect(h1).toMatch(/^[0-9a-f]{64}$/)

    // Modifikasi 1 byte harus mengubah digest
    const origBytes = new TextEncoder().encode('bukti-asli-korban-2026')
    const modifiedBytes = new Uint8Array(origBytes)
    modifiedBytes[modifiedBytes.length - 1] ^= 0x01
    expect(await sha256Bytes(origBytes)).not.toBe(await sha256Bytes(modifiedBytes))

    // Input kosong tetap aman dan menghasilkan hash standar empty string
    const emptyHash = await sha256Bytes(new Uint8Array(0))
    expect(emptyHash).toBe('e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855')
  })

  it('TEST 3: Kunci ECDSA P-256 non-extractable, verifikasi tanda tangan, deteksi tamper & rotasi kunci', async () => {
    const k1 = await getOrCreateSigningKey()
    expect(k1.privateKey.extractable).toBe(false)
    expect(k1.fingerprint).toMatch(/^[0-9a-f]{64}$/)
    await expect(crypto.subtle.exportKey('jwk', k1.privateKey)).rejects.toThrow()

    const hash = await sha256Text('bukti-asli-korban')
    const sig = await signEvidence(hash)
    const manifest = buildManifest({
      name: 'chat-ancaman.png',
      mime: 'image/png',
      size: 2048,
      sha256: hash,
      sig,
    })

    // Valid signature & fingerprint
    expect(await verifySignature(manifest.signature)).toBe(true)
    const fpOk = await verifyManifestSignerFingerprint(manifest)
    expect(fpOk.ok).toBe(true)

    // Modified signed payload fails
    const tampered = { ...manifest.signature, payload: manifest.signature.payload.replace(hash, '0'.repeat(64)) }
    expect(await verifySignature(tampered)).toBe(false)

    // Fingerprint mismatch is detected
    const badFpManifest = { ...manifest, signer: { ...manifest.signer, fingerprint: 'f'.repeat(64) } }
    expect((await verifyManifestSignerFingerprint(badFpManifest)).ok).toBe(false)

    // Rotasi kunci membedakan status active vs rotated serta gagal diverifikasi dengan kunci salah
    const k2 = await rotateSigningKey()
    expect(k2.fingerprint).not.toBe(k1.fingerprint)
    expect(await verifySignature({ ...manifest.signature, publicKey: k2.publicJwk })).toBe(false)

    const regOld = await lookupRegisteredKey(null, k1.fingerprint)
    const regNew = await lookupRegisteredKey(null, k2.fingerprint)
    expect(regOld.found).toBe(true)
    expect(regOld.status).toBe('rotated')
    expect(regNew.found).toBe(true)
    expect(regNew.status).toBe('active')
  })

  it('TEST 4: Enkripsi AES-256-GCM mendekripsi benar, menolak kunci salah & ciphertext diubah', async () => {
    const payload = { caseId: 'c-1', title: 'Kasus Rahasia', evidence: [{ sha256: 'a'.repeat(64) }] }
    const enc = await encryptCasePackage(payload)
    expect(enc.alg).toBe('AES-256-GCM')
    expect(enc.ciphertextB64).not.toContain('Kasus Rahasia')
    expect(enc.ivB64.length).toBeGreaterThanOrEqual(16)

    const dec = await decryptCasePackage(enc.ciphertextB64, enc.ivB64, enc.keyFragment)
    expect(dec).toEqual(payload)

    // Kunci salah ditolak
    const wrong = await encryptCasePackage({ dummy: 1 })
    await expect(decryptCasePackage(enc.ciphertextB64, enc.ivB64, wrong.keyFragment)).rejects.toThrow()

    // Ciphertext diubah ditolak (GCM authentication tag check)
    const alteredCt = (enc.ciphertextB64[0] === 'A' ? 'B' : 'A') + enc.ciphertextB64.slice(1)
    await expect(decryptCasePackage(alteredCt, enc.ivB64, enc.keyFragment)).rejects.toThrow()
  })

  it('TEST 7 (OTS): Membedakan status confirmed, pending (tidak dilabeli confirmed), dan mismatch', async () => {
    const hash = await sha256Text('berkas-uji-ots')
    const confirmedBytes = buildTestConfirmedOts(hash, 876543)
    const ok = verifyOtsProof(confirmedBytes, hash)
    expect(ok.valid).toBe(true)
    expect(ok.status).toBe('confirmed')
    expect(ok.blockHeight).toBe(876543)

    const pendingBytes = buildTestPendingOts(hash)
    const pend = verifyOtsProof(pendingBytes, hash)
    expect(pend.valid).toBe(true)
    expect(pend.status).toBe('pending')
    expect(pend.blockHeight).toBeNull()

    const wrongHash = await sha256Text('berkas-berbeda')
    const bad = verifyOtsProof(confirmedBytes, wrongHash)
    expect(bad.valid).toBe(false)
    expect(bad.status).toBe('mismatch')
  })
})
