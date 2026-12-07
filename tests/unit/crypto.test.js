import { describe, it, expect, beforeEach } from 'vitest'
import {
  sha256Text,
  signEvidence,
  verifySignature,
  buildManifest,
  verifyManifestSignerFingerprint,
  merkleRoot,
  encryptCasePackage,
  decryptCasePackage,
  encryptBackup,
  decryptBackup,
} from '../../src/lib/crypto.js'
import {
  getOrCreateSigningKey,
  rotateSigningKey,
  resetMemoryKeystoreForTests,
} from '../../src/lib/keystore.js'
import {
  buildTestConfirmedOts,
  verifyOtsProof,
  buildRfc3161Request,
  verifyRfc3161Token,
} from '../../src/lib/ots.js'

describe('Kriptografi WebCrypto Amora AI', () => {
  beforeEach(() => {
    resetMemoryKeystoreForTests()
    localStorage.clear()
  })

  it('menghasilkan kunci ECDSA P-256 persisten yang NON-EXTRACTABLE dan mendukung rotasi', async () => {
    const k1 = await getOrCreateSigningKey()
    expect(k1.privateKey.extractable).toBe(false)
    expect(k1.fingerprint).toMatch(/^[0-9a-f]{64}$/)

    // Pemanggilan kedua mengembalikan kunci persisten yang sama
    const k1Again = await getOrCreateSigningKey()
    expect(k1Again.fingerprint).toBe(k1.fingerprint)

    // Ekspor kunci privat harus ditolak oleh WebCrypto
    await expect(crypto.subtle.exportKey('jwk', k1.privateKey)).rejects.toThrow()

    // Rotasi menghasilkan kunci baru yang berbeda dan tetap non-extractable
    const k2 = await rotateSigningKey()
    expect(k2.fingerprint).not.toBe(k1.fingerprint)
    expect(k2.privateKey.extractable).toBe(false)
  })

  it('menandatangani bukti, memuat signer.fingerprint di manifes, dan memverifikasi tanda tangan', async () => {
    const hash = await sha256Text('bukti-asli-korban')
    const sig = await signEvidence(hash)
    const manifest = buildManifest({
      name: 'chat-ancaman.png',
      mime: 'image/png',
      size: 2048,
      sha256: hash,
      sig,
    })

    expect(manifest.signer.fingerprint).toBe(sig.fingerprint)
    expect(await verifySignature(manifest.signature)).toBe(true)

    const fp = await verifyManifestSignerFingerprint(manifest)
    expect(fp.ok).toBe(true)
    expect(fp.computed).toBe(sig.fingerprint)

    // Modifikasi payload harus menggagalkan verifikasi
    const tampered = { ...manifest.signature, payload: manifest.signature.payload.replace(hash, '0'.repeat(64)) }
    expect(await verifySignature(tampered)).toBe(false)
  })

  it('menghitung Merkle root secara deterministik', async () => {
    const h1 = await sha256Text('a')
    const h2 = await sha256Text('b')
    const h3 = await sha256Text('c')
    const r1 = await merkleRoot([h1, h2, h3])
    const r2 = await merkleRoot([h1, h2, h3])
    expect(r1).toMatch(/^[0-9a-f]{64}$/)
    expect(r1).toBe(r2)
    expect(await merkleRoot([])).toBeNull()
  })

  it('mengenkripsi & mendekripsi paket kasus E2EE (AES-256-GCM) dan menolak kunci salah', async () => {
    const payload = { caseId: 'c-1', title: 'Kasus Rahasia', evidence: [{ sha256: 'a'.repeat(64) }] }
    const enc = await encryptCasePackage(payload)
    expect(enc.alg).toBe('AES-256-GCM')
    expect(enc.ciphertextB64).not.toContain('Kasus Rahasia')

    const dec = await decryptCasePackage(enc.ciphertextB64, enc.ivB64, enc.keyFragment)
    expect(dec).toEqual(payload)

    const wrong = await encryptCasePackage({ dummy: 1 })
    await expect(decryptCasePackage(enc.ciphertextB64, enc.ivB64, wrong.keyFragment)).rejects.toThrow()
  })

  it('mengenkripsi & mendekripsi cadangan lokal dengan PBKDF2 + AES-256-GCM', async () => {
    const data = { evidence: [{ id: '1', sha256: 'b'.repeat(64) }] }
    const env = await encryptBackup(data, 'FrasaSandiKuat#2026!')
    expect(env.format).toBe('amora-encrypted-backup-v1')
    expect(env.kdf.alg).toBe('PBKDF2')
    const restored = await decryptBackup(env, 'FrasaSandiKuat#2026!')
    expect(restored).toEqual(data)
    await expect(decryptBackup(env, 'SalahSandi#2026!')).rejects.toThrow()
  })

  it('memverifikasi bukti .ots (terkonfirmasi blok #N & mismatch) serta permintaan/token RFC 3161', async () => {
    const hash = await sha256Text('berkas-uji-ots')
    const otsBytes = buildTestConfirmedOts(hash, 876543)
    const ok = verifyOtsProof(otsBytes, hash)
    expect(ok.valid).toBe(true)
    expect(ok.status).toBe('confirmed')
    expect(ok.blockHeight).toBe(876543)

    const wrongHash = await sha256Text('berkas-berbeda')
    const bad = verifyOtsProof(otsBytes, wrongHash)
    expect(bad.valid).toBe(false)
    expect(bad.status).toBe('mismatch')

    const tsq = buildRfc3161Request(hash)
    expect(tsq[0]).toBe(0x30)
    const rfcOk = verifyRfc3161Token(tsq, hash)
    expect(rfcOk.valid).toBe(true)
    const rfcBad = verifyRfc3161Token(tsq, wrongHash)
    expect(rfcBad.valid).toBe(false)
  })
})
