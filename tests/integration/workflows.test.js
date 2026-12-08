import { describe, it, expect, beforeEach, vi } from 'vitest'
import fs from 'node:fs'
import path from 'node:path'
import config from '../../config.json'
import { addEvidence, listEvidence } from '../../src/lib/store.js'
import {
  createSharedCasePackage,
  parseShareLink,
  openAndDecryptCasePackage,
  revokeCasePackage,
} from '../../src/lib/cases.js'
import { sha256Text, signEvidence, buildManifest } from '../../src/lib/crypto.js'
import { resetMemoryKeystoreForTests } from '../../src/lib/keystore.js'

describe('Integration Tests — RBAC Config, Zero-Raw-File Metadata Store & E2EE Revocation/Expiration', () => {
  beforeEach(() => {
    localStorage.clear()
    sessionStorage.clear()
    resetMemoryKeystoreForTests()
  })

  it('TEST 1 (Integration): addEvidence hanya menyimpan metadata yang diizinkan dan membuang rawFile/bytes', async () => {
    const hash = await sha256Text('secret-file-content')
    const sig = await signEvidence(hash)
    const manifest = buildManifest({ name: 'bukti.png', mime: 'image/png', size: 1200, sha256: hash, sig })

    const saved = await addEvidence({
      name: 'bukti.png',
      size: 1200,
      mime: 'image/png',
      sha256: hash,
      captured_at: sig.ts,
      signature: sig.signature,
      signer_fingerprint: sig.fingerprint,
      manifest,
      rawBytes: 'SHOULD_BE_STRIPPED_NEVER_SAVED',
      fileBlob: new Uint8Array([1, 2, 3]),
    })

    expect(saved.rawBytes).toBeUndefined()
    expect(saved.fileBlob).toBeUndefined()
    const stored = await listEvidence()
    expect(stored).toHaveLength(1)
    expect(JSON.stringify(stored)).not.toContain('SHOULD_BE_STRIPPED_NEVER_SAVED')
  })

  it('TEST 5 (Config RBAC): Matriks rute peran memblokir rute tak berwenang dan tidak memuat modul MVP yang dihapus', () => {
    const removedRoutes = ['/app/hud', '/app/sandbox', '/app/uji-sidang', '/transparansi']
    for (const [roleName, cfg] of Object.entries(config.roles)) {
      for (const removed of removedRoutes) {
        expect(cfg.allowedRoutes, `${roleName} must not include ${removed}`).not.toContain(removed)
      }
    }
    expect(config.roles.korban.allowedRoutes).not.toContain('/app/admin')
    expect(config.roles.korban.allowedRoutes).not.toContain('/app/kasus-masuk')
    expect(config.roles.pendamping.allowedRoutes).not.toContain('/app/brankas')
    expect(config.roles.pendamping.allowedRoutes).not.toContain('/app/admin')
    expect(config.roles.penyidik.allowedRoutes).not.toContain('/app/brankas')
    expect(config.roles.penyidik.allowedRoutes).not.toContain('/app/admin')
    expect(config.roles.admin.allowedRoutes).toContain('/app/admin')
  })

  it('TEST 6: Paket E2EE dapat dibuka penerima sah, ditolak penerima tidak sah, ditolak setelah dicabut & kedaluwarsa', async () => {
    const hash = await sha256Text('bukti-kasus-e2ee')
    const sig = await signEvidence(hash)
    const manifest = buildManifest({ name: 'bukti.jpg', mime: 'image/jpeg', size: 512, sha256: hash, sig })
    const ev = await addEvidence({
      name: 'bukti.jpg',
      size: 512,
      mime: 'image/jpeg',
      sha256: hash,
      captured_at: sig.ts,
      signature: sig.signature,
      signer_fingerprint: sig.fingerprint,
      manifest,
    })

    const created = await createSharedCasePackage({
      title: 'Kasus Integrasi E2EE',
      summary: 'Kronologi rahasia terenkripsi',
      recipientRole: 'pendamping',
      evidenceItems: [ev],
      expiresHours: 24,
    })

    const { packageId, keyFragment } = parseShareLink(created.shareUrl)

    // Penerima tidak sah (penyidik / korban) harus ditolak
    await expect(openAndDecryptCasePackage(packageId, keyFragment, 'penyidik')).rejects.toThrow()
    await expect(openAndDecryptCasePackage(packageId, keyFragment, 'korban')).rejects.toThrow()

    // Penerima sah (pendamping) berhasil membuka & mendekripsi
    const opened = await openAndDecryptCasePackage(packageId, keyFragment, 'pendamping')
    expect(opened.title).toBe('Kasus Integrasi E2EE')
    expect(opened.evidence).toHaveLength(1)

    // Setelah dicabut, pembukaan berikutnya ditolak
    await revokeCasePackage(packageId)
    await expect(openAndDecryptCasePackage(packageId, keyFragment, 'pendamping')).rejects.toThrow(/dicabut/i)

    // Paket kedaluwarsa harus ditolak
    const created2 = await createSharedCasePackage({
      title: 'Kasus Expired',
      recipientRole: 'penyidik',
      evidenceItems: [ev],
      expiresHours: 1,
    })
    const parsed2 = parseShareLink(created2.shareUrl)
    const pkgs = JSON.parse(localStorage.getItem(config.storageKeys.casePackages) || '[]')
    const expiredPkgs = pkgs.map((p) =>
      p.id === parsed2.packageId ? { ...p, expires_at: new Date(Date.now() - 60000).toISOString() } : p
    )
    localStorage.setItem(config.storageKeys.casePackages, JSON.stringify(expiredPkgs))
    await expect(openAndDecryptCasePackage(parsed2.packageId, parsed2.keyFragment, 'penyidik')).rejects.toThrow(/kedaluwarsa/i)
  })

  it('TEST 4 (Log Safety): Enkripsi dan dekripsi E2EE tidak membocorkan kunci #k= atau plaintext ke console log', async () => {
    const logSpy = vi.spyOn(console, 'log').mockImplementation(() => {})
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {})

    try {
      const hash = await sha256Text('bukti-rahasia-log')
      const sig = await signEvidence(hash)
      const manifest = buildManifest({ name: 'rahasia.png', mime: 'image/png', size: 128, sha256: hash, sig })
      const ev = await addEvidence({
        name: 'rahasia.png',
        size: 128,
        mime: 'image/png',
        sha256: hash,
        captured_at: sig.ts,
        signature: sig.signature,
        signer_fingerprint: sig.fingerprint,
        manifest,
      })

      const created = await createSharedCasePackage({
        title: 'JUDUL_SENSITIF_TIDAK_BOLEH_DI_LOG',
        summary: 'KRONOLOGI_SENSITIF_TIDAK_BOLEH_DI_LOG',
        recipientRole: 'pendamping',
        evidenceItems: [ev],
        expiresHours: 12,
      })
      const { packageId, keyFragment } = parseShareLink(created.shareUrl)
      await openAndDecryptCasePackage(packageId, keyFragment, 'pendamping')

      const allCalls = [
        ...logSpy.mock.calls,
        ...warnSpy.mock.calls,
        ...errSpy.mock.calls,
      ].map((args) => args.join(' ')).join('\n')

      expect(allCalls).not.toContain(keyFragment)
      expect(allCalls).not.toContain('JUDUL_SENSITIF_TIDAK_BOLEH_DI_LOG')
      expect(allCalls).not.toContain('KRONOLOGI_SENSITIF_TIDAK_BOLEH_DI_LOG')
    } finally {
      logSpy.mockRestore()
      warnSpy.mockRestore()
      errSpy.mockRestore()
    }
  })

  it('TEST 10 (Bundle Secret Hygiene): Kode sumber frontend tidak mengekspos GROQ_API_KEY atau token penyedia AI', () => {
    const srcDir = path.resolve(process.cwd(), 'src')
    const walk = (dir) => {
      const out = []
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name)
        if (entry.isDirectory()) out.push(...walk(full))
        else if (/\.(js|jsx|ts|tsx)$/.test(entry.name)) out.push(full)
      }
      return out
    }
    for (const file of walk(srcDir)) {
      const content = fs.readFileSync(file, 'utf8')
      expect(content, `${file} must not reference VITE_GROQ`).not.toMatch(/VITE_GROQ|GROQ_API_KEY|gsk_[A-Za-z0-9]{20,}/)
    }
  })
})
