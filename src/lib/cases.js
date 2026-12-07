// Manajemen Paket Kasus E2EE (AES-256-GCM) antar peran: Korban → Pendamping → Penyidik.
// - Server HANYA menyimpan ciphertext_b64 + iv_b64 (zero-knowledge).
// - Kunci dekripsi HANYA berada di fragmen URL (#k=...) dan tidak pernah dikirim ke server.
// - Mendukung kedaluwarsa, batas buka (max_opens), cabut akses (revoked_at), dan permintaan akses lanjutan.

import config from '../../config.json'
import { supabase } from './supabase.js'
import { encryptCasePackage, decryptCasePackage } from './crypto.js'
import { appendCustodyEvent, listCustodyEvents } from './custody.js'

const PKG_KEY = config.storageKeys.casePackages
const REQ_KEY = config.storageKeys.accessRequests
const ACTIVE_CASE_KEY = config.storageKeys.activeIncomingCase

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
  const { data } = await supabase.auth.getUser()
  return data?.user || null
}

export async function createSharedCasePackage({
  title,
  summary = '',
  recipientRole = 'pendamping',
  evidenceItems = [],
  expiresHours = 72,
  maxOpens = 5,
}) {
  if (!evidenceItems.length) {
    throw new Error('Pilih minimal satu metadata bukti dari Brankas untuk dibagikan.')
  }

  const caseId = crypto.randomUUID()
  const custodyEntries = await listCustodyEvents()
  const relevantCustody = custodyEntries.filter((c) =>
    evidenceItems.some((e) => e.id === c.case_ref)
  )

  // Payload E2EE: HANYA metadata, hash, manifes, tanda tangan, & rantai custody — TIDAK PERNAH berkas asli.
  const payloadObj = {
    version: 1,
    caseId,
    title: String(title || 'Paket Kasus KBGO').trim(),
    summary: String(summary || '').trim(),
    createdAt: new Date().toISOString(),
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
  }

  const encrypted = await encryptCasePackage(payloadObj)
  const expiresAt = new Date(Date.now() + Number(expiresHours) * 3600 * 1000).toISOString()

  const recordBase = {
    id: caseId,
    title_hint: 'Paket Terenkripsi E2EE',
    recipient_role: recipientRole,
    ciphertext_b64: encrypted.ciphertextB64,
    iv_b64: encrypted.ivB64,
    alg: encrypted.alg,
    expires_at: expiresAt,
    max_opens: Math.max(1, Number(maxOpens) || 5),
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
      metadata: { recipient_role: recipientRole, evidence_count: evidenceItems.length, max_opens: recordBase.max_opens },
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
    metadata: { recipient_role: recipientRole, evidence_count: evidenceItems.length, max_opens: recordBase.max_opens },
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
    const { data } = await supabase
      .from(config.supabase.tables.casePackages)
      .select('*')
      .eq('owner_id', user.id)
      .order('created_at', { ascending: false })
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
 * - Memeriksa status cabut, kedaluwarsa, dan batas buka
 * - Mendekripsi 100% lokal di peramban memakai kunci dari fragmen #k=
 * - Mencatat event PACKAGE_OPENED ke custody_log
 */
export async function openAndDecryptCasePackage(packageId, keyFragment, actorRole = 'pendamping') {
  if (!packageId || !keyFragment) {
    throw new Error('ID paket dan kunci dekripsi (#k=...) wajib tersedia.')
  }

  let pkg = null
  const user = await getCloudUser()
  if (user) {
    const { data, error } = await supabase.rpc('open_case_package', { p_package_id: packageId })
    if (error) throw new Error(error.message || 'Paket tidak dapat dibuka (dicabut, kedaluwarsa, atau batas buka habis).')
    pkg = data
  } else {
    const list = readLocal(PKG_KEY)
    const idx = list.findIndex((p) => p.id === packageId)
    if (idx === -1) throw new Error('Paket kasus tidak ditemukan.')
    const found = list[idx]
    if (found.revoked_at) throw new Error('Akses paket telah dicabut oleh korban.')
    if (new Date(found.expires_at) < new Date()) throw new Error('Paket kasus sudah kedaluwarsa.')
    if ((found.open_count || 0) >= (found.max_opens || 1)) throw new Error('Batas maksimal pembukaan paket telah tercapai.')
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

  const activeData = {
    packageId,
    recipientRole: pkg.recipient_role,
    openedAt: new Date().toISOString(),
    expiresAt: pkg.expires_at,
    openCount: pkg.open_count,
    maxOpens: pkg.max_opens,
    ...decrypted,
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

// ===== Permintaan Akses Lanjutan (hanya bisa disetujui Korban) =====
export async function createAccessRequest({ packageId, requesterRole, reason, requestedExtraOpens = 3, requestedExtraHours = 72 }) {
  const user = await getCloudUser()
  const payload = {
    package_id: packageId,
    requester_role: requesterRole,
    reason: String(reason || '').trim(),
    requested_extra_opens: Number(requestedExtraOpens) || 3,
    requested_extra_hours: Number(requestedExtraHours) || 72,
    status: 'pending',
    created_at: new Date().toISOString(),
  }

  if (user) {
    const { data, error } = await supabase
      .from(config.supabase.tables.accessRequests)
      .insert({ ...payload, requester_id: user.id })
      .select()
      .single()
    if (error) throw error
    return data
  }

  const rec = { id: crypto.randomUUID(), ...payload }
  writeLocal(REQ_KEY, [rec, ...readLocal(REQ_KEY)])
  return rec
}

export async function listAccessRequests() {
  const user = await getCloudUser()
  if (user) {
    const { data } = await supabase
      .from(config.supabase.tables.accessRequests)
      .select('*')
      .order('created_at', { ascending: false })
    return data || []
  }
  return readLocal(REQ_KEY)
}

export async function decideAccessRequest(requestId, approve) {
  const user = await getCloudUser()
  if (user) {
    const { data, error } = await supabase.rpc('decide_access_request', {
      p_request_id: requestId,
      p_approve: Boolean(approve),
    })
    if (error) throw error
    return data
  }

  const reqs = readLocal(REQ_KEY)
  const target = reqs.find((r) => r.id === requestId)
  if (!target) throw new Error('Permintaan tidak ditemukan.')
  target.status = approve ? 'approved' : 'rejected'
  target.decided_at = new Date().toISOString()
  writeLocal(REQ_KEY, reqs)

  if (approve) {
    const pkgs = readLocal(PKG_KEY).map((p) => {
      if (p.id !== target.package_id) return p
      const nextExp = new Date(
        Math.max(Date.now(), new Date(p.expires_at).getTime()) + (target.requested_extra_hours || 72) * 3600000
      ).toISOString()
      return {
        ...p,
        revoked_at: null,
        max_opens: (p.max_opens || 5) + (target.requested_extra_opens || 3),
        expires_at: nextExp,
      }
    })
    writeLocal(PKG_KEY, pkgs)
  }

  await appendCustodyEvent({
    caseRef: target.package_id,
    action: approve ? 'ACCESS_EXTENSION_APPROVED' : 'ACCESS_EXTENSION_REJECTED',
    actorRole: 'korban',
    metadata: { request_id: requestId },
  }).catch(() => {})

  return target
}
