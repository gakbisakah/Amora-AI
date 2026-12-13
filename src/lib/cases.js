// Manajemen Paket Kasus E2EE (AES-256-GCM) antar peran: Korban -> Pendamping / Penyidik.
// - Server HANYA menyimpan ciphertext_b64 + iv_b64 (zero-knowledge).
// - Kunci dekripsi HANYA berada di fragmen URL (#k=...) dan tidak pernah dikirim dalam HTTP request.
// - Tidak pernah mencatat kunci atau isi plaintext kasus ke console/log.
// - Mendukung kedaluwarsa & pencabutan akses seketika (revoked_at).
// - Batas buka internal (DEFAULT_INTERNAL_MAX_OPENS) dipertahankan demi kompatibilitas RPC database.

import config from '../../config.json'
import { supabase } from './supabase.js'
import { encryptCasePackage, decryptCasePackage } from './crypto.js'
import { appendCustodyEvent, listCustodyEvents } from './custody.js'

const PKG_KEY = config.storageKeys.casePackages
const ACTIVE_CASE_KEY = config.storageKeys.activeIncomingCase
const DEFAULT_INTERNAL_MAX_OPENS = 25

function readLocal(key) {
  try {
    return JSON.parse(localStorage.getItem(key) || '[]')
  } catch {
    return []
  }
}

function writeLocal(key, val) {
  try {
    localStorage.setItem(key, JSON.stringify(val))
  } catch {}
}

async function getCloudUser() {
  if (!supabase || localStorage.getItem(config.storageKeys.guestUser)) return null
  const { data, error } = await supabase.auth.getSession()
  if (error) throw error
  return data?.session?.user || null
}

export async function createSharedCasePackage({
  title,
  summary = '',
  recipientRole = 'pendamping',
  evidenceItems = [],
  expiresHours = 72,
}) {
  if (!evidenceItems.length) {
    throw new Error('Pilih minimal satu metadata bukti dari Brankas untuk dibagikan.')
  }
  if (!['pendamping', 'penyidik', 'all'].includes(recipientRole)) {
    throw new Error('Peran penerima harus Pendamping Hukum, Penyidik Siber, atau keduanya.')
  }

  const caseId = crypto.randomUUID()
  const nowIso = new Date().toISOString()
  const custodyEntries = await listCustodyEvents()
  const relevantCustody = custodyEntries.filter(
    (c) =>
      evidenceItems.some(
        (e) => e.id === c.case_ref || (e.sha256 && c.metadata?.sha256 === e.sha256)
      )
  )

  const sharedCustodySnapshot = [
    ...relevantCustody,
    ...(relevantCustody.length === 0
      ? evidenceItems.map((e) => ({
          id: `seal-${e.id || e.sha256?.slice(0, 12)}`,
          case_ref: e.id || caseId,
          action: 'EVIDENCE_SEALED',
          actor_role: 'korban',
          metadata: { name: e.name, sha256: e.sha256 },
          created_at: e.captured_at || nowIso,
        }))
      : []),
    {
      id: `share-${caseId}`,
      case_ref: caseId,
      action: 'PACKAGE_SHARED_E2EE',
      actor_role: 'korban',
      metadata: { recipient_role: recipientRole, evidence_count: evidenceItems.length },
      created_at: nowIso,
    },
  ]

  // Payload E2EE: HANYA metadata, hash, manifes, tanda tangan, & rantai custody — TIDAK PERNAH berkas asli.
  const payloadObj = {
    version: 2,
    caseId,
    title: String(title || 'Paket Kasus KBGO').trim(),
    summary: String(summary || '').trim(),
    recipientRole,
    originalFileHandoverNote:
      'Paket terenkripsi ini hanya memuat metadata, hash SHA-256, tanda tangan, dan manifes. Berkas bukti asli harus dikirim terpisah melalui kanal yang disepakati untuk diverifikasi lokal.',
    createdAt: nowIso,
    evidence: evidenceItems.map((e) => ({
      id: e.id,
      name: e.name,
      size: e.size,
      mime: e.mime,
      sha256: e.sha256,
      captured_at: e.captured_at,
      signature: e.signature,
      signer_fingerprint: e.signer_fingerprint || e.manifest?.signer?.fingerprint || null,
      ots: e.ots || null,
      manifest: e.manifest || null,
    })),
    custodyLog: relevantCustody,
    custodyTimeline: sharedCustodySnapshot,
  }

  const encrypted = await encryptCasePackage(payloadObj)
  const clampedHours = Math.min(720, Math.max(1, Number(expiresHours) || 72))
  const expiresAt = new Date(Date.now() + clampedHours * 3600 * 1000).toISOString()

  const recordBase = {
    id: caseId,
    title_hint: 'Paket Terenkripsi E2EE',
    recipient_role: recipientRole,
    ciphertext_b64: encrypted.ciphertextB64,
    iv_b64: encrypted.ivB64,
    alg: encrypted.alg,
    expires_at: expiresAt,
    max_opens: DEFAULT_INTERNAL_MAX_OPENS,
    open_count: 0,
    revoked_at: null,
    created_at: new Date().toISOString(),
  }

  const user = await getCloudUser()
  if (user) {
    const { data, error } = await supabase
      .from(config.supabase.tables.casePackages)
      .insert({ ...recordBase, owner_id: user.id })
      .select()
      .single()
    if (error) throw error
    await appendCustodyEvent({
      caseRef: data.id,
      action: 'PACKAGE_SHARED_E2EE',
      actorRole: 'korban',
      metadata: { recipient_role: recipientRole, evidence_count: evidenceItems.length },
    }).catch(() => {})
    const origin = typeof window !== 'undefined' ? window.location.origin : ''
    return {
      pkg: data,
      keyFragment: encrypted.keyFragment,
      shareUrl: `${origin}/app/kasus-masuk?pkg=${data.id}#k=${encrypted.keyFragment}`,
    }
  }

  // Fallback lokal (guest/offline) — tetap hanya menyimpan ciphertext + iv (bukan kunci!)
  writeLocal(PKG_KEY, [recordBase, ...readLocal(PKG_KEY)])
  await appendCustodyEvent({
    caseRef: recordBase.id,
    action: 'PACKAGE_SHARED_E2EE',
    actorRole: 'korban',
    metadata: { recipient_role: recipientRole, evidence_count: evidenceItems.length },
  }).catch(() => {})

  const origin = typeof window !== 'undefined' ? window.location.origin : ''
  return {
    pkg: recordBase,
    keyFragment: encrypted.keyFragment,
    shareUrl: `${origin}/app/kasus-masuk?pkg=${recordBase.id}#k=${encrypted.keyFragment}`,
  }
}

export async function listMyCasePackages() {
  const user = await getCloudUser()
  if (user) {
    const { data, error } = await supabase
      .from(config.supabase.tables.casePackages)
      .select('*')
      .eq('owner_id', user.id)
      .order('created_at', { ascending: false })
    if (error) throw error
    return data || []
  }
  return readLocal(PKG_KEY)
}

export async function revokeCasePackage(packageId) {
  const now = new Date().toISOString()
  const user = await getCloudUser()
  if (user) {
    const { error } = await supabase
      .from(config.supabase.tables.casePackages)
      .update({ revoked_at: now })
      .eq('id', packageId)
      .eq('owner_id', user.id)
    if (error) throw error
  } else {
    const updated = readLocal(PKG_KEY).map((p) => (p.id === packageId ? { ...p, revoked_at: now } : p))
    writeLocal(PKG_KEY, updated)
  }
  await appendCustodyEvent({
    caseRef: packageId,
    action: 'PACKAGE_REVOKED',
    actorRole: 'korban',
    metadata: { revoked_at: now },
  }).catch(() => {})
}

export function parseShareLink(rawLink) {
  const str = String(rawLink || '').trim()
  if (!str) throw new Error('Tautan paket kosong.')
  try {
    const u = new URL(str, typeof window !== 'undefined' ? window.location.origin : 'https://amora.local')
    const pkgId = u.searchParams.get('pkg')
    const hashParams = new URLSearchParams(u.hash.replace(/^#/, ''))
    const keyFragment = hashParams.get('k')
    if (!pkgId || !keyFragment) {
      throw new Error('Tautan harus memuat parameter ?pkg=... dan fragmen kunci #k=...')
    }
    return { packageId: pkgId, keyFragment }
  } catch (err) {
    throw new Error(err.message || 'Format tautan paket tidak valid.')
  }
}

/**
 * Buka paket terenkripsi E2EE (oleh Pendamping / Penyidik):
 * - Memeriksa peran penerima, status pencabutan, dan masa kedaluwarsa.
 * - Mendekripsi 100% lokal di peramban memakai kunci dari fragmen #k=.
 * - Mencatat event PACKAGE_OPENED ke custody_log.
 */
export async function openAndDecryptCasePackage(packageId, keyFragment, actorRole = 'pendamping') {
  if (!packageId || !keyFragment) {
    throw new Error('ID paket dan kunci dekripsi (#k=...) wajib tersedia.')
  }
  if (!['pendamping', 'penyidik'].includes(actorRole)) {
    throw new Error('Hanya peran Pendamping Hukum atau Penyidik Siber yang diizinkan membuka paket kasus.')
  }

  let pkg = null
  const user = await getCloudUser()
  if (user) {
    const { data, error } = await supabase.rpc('open_case_package', { p_package_id: packageId })
    if (error) {
      throw new Error(error.message || 'Paket tidak dapat dibuka (dicabut, kedaluwarsa, atau peran tidak sesuai).')
    }
    pkg = data
  } else {
    const list = readLocal(PKG_KEY)
    const idx = list.findIndex((p) => p.id === packageId)
    if (idx === -1) throw new Error('Paket kasus tidak ditemukan.')
    const found = list[idx]
    if (
      found.recipient_role &&
      found.recipient_role !== 'all' &&
      found.recipient_role !== actorRole
    ) {
      throw new Error(`Paket ini ditujukan khusus untuk peran ${found.recipient_role}, bukan ${actorRole}.`)
    }
    if (found.revoked_at) throw new Error('Akses paket telah dicabut oleh korban.')
    if (new Date(found.expires_at) < new Date()) throw new Error('Paket kasus sudah kedaluwarsa.')
    if ((found.open_count || 0) >= (found.max_opens || DEFAULT_INTERNAL_MAX_OPENS)) {
      throw new Error('Batas maksimal pembukaan keamanan paket telah tercapai.')
    }
    found.open_count = (found.open_count || 0) + 1
    list[idx] = found
    writeLocal(PKG_KEY, list)
    pkg = found
  }

  const decrypted = await decryptCasePackage(pkg.ciphertext_b64, pkg.iv_b64, keyFragment)

  await appendCustodyEvent({
    caseRef: packageId,
    action: 'PACKAGE_OPENED',
    actorRole,
    metadata: { open_count: pkg.open_count, recipient_role: pkg.recipient_role },
  }).catch(() => {})

  const openedAt = new Date().toISOString()
  const baseTimeline = Array.isArray(decrypted.custodyTimeline) && decrypted.custodyTimeline.length > 0
    ? decrypted.custodyTimeline
    : Array.isArray(decrypted.custodyLog)
      ? decrypted.custodyLog
      : []

  const activeData = {
    packageId,
    recipientRole: pkg.recipient_role,
    openedAt,
    expiresAt: pkg.expires_at,
    openCount: pkg.open_count,
    ...decrypted,
    custodyTimeline: [
      ...baseTimeline,
      {
        id: `open-${packageId}-${pkg.open_count || 1}`,
        case_ref: packageId,
        action: 'PACKAGE_OPENED',
        actor_role: actorRole,
        metadata: { open_count: pkg.open_count, recipient_role: pkg.recipient_role },
        created_at: openedAt,
      },
    ],
  }
  setActiveIncomingCase(activeData)
  return activeData
}

export function setActiveIncomingCase(caseData) {
  try {
    sessionStorage.setItem(ACTIVE_CASE_KEY, JSON.stringify(caseData))
  } catch {}
}

export function getActiveIncomingCase() {
  try {
    return JSON.parse(sessionStorage.getItem(ACTIVE_CASE_KEY) || 'null')
  } catch {
    return null
  }
}

export function clearActiveIncomingCase() {
  try {
    sessionStorage.removeItem(ACTIVE_CASE_KEY)
  } catch {}
}
