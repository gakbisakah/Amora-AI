// Chain of Custody append-only dengan hash berantai (SHA-256).
// Di server Supabase, INSERT hanya melalui fungsi SECURITY DEFINER `append_custody_log`;
// UPDATE dan DELETE ditolak oleh RLS dan trigger.
// Catatan: Log lokal (Mode Tamu/offline) hanya untuk ketertelusuran lokal dan tidak memiliki
// ketahanan anti-ubah setara tabel append-only yang ditegakkan server PostgreSQL.

import config from '../../config.json'
import { supabase } from './supabase.js'
import { sha256Text } from './crypto.js'

const LOCAL_KEY = config.storageKeys.custodyLog
const GENESIS_HASH = '0'.repeat(64)

export const CORE_CUSTODY_EVENTS = [
  'EVIDENCE_SEALED',
  'OTS_ANCHORED',
  'PACKAGE_SHARED_E2EE',
  'PACKAGE_OPENED',
  'PACKAGE_REVOKED',
]

function getLocalLogs() {
  try {
    return JSON.parse(localStorage.getItem(LOCAL_KEY) || '[]')
  } catch {
    return []
  }
}

function saveLocalLogs(list) {
  try {
    localStorage.setItem(LOCAL_KEY, JSON.stringify(list))
  } catch {}
}

export function canonicalCustodyString({ prev_hash, case_ref, action, actor_role, created_at, metadata }) {
  const sortedMeta =
    metadata && typeof metadata === 'object'
      ? JSON.stringify(
          Object.keys(metadata)
            .sort()
            .reduce((acc, k) => {
              acc[k] = metadata[k]
              return acc
            }, {})
        )
      : '{}'
  return `${prev_hash}|${case_ref}|${action}|${actor_role}|${created_at}|${sortedMeta}`
}

export async function computeCustodyEntryHash(entry) {
  return sha256Text(canonicalCustodyString(entry))
}

async function isCloudAuthed() {
  if (!supabase || localStorage.getItem(config.storageKeys.guestUser)) return false
  const { data, error } = await supabase.auth.getSession()
  if (error) return false
  return Boolean(data?.session?.user?.id)
}

export async function appendCustodyEvent({ caseRef, action, actorRole = 'korban', metadata = {} }) {
  const cleanRef = String(caseRef || 'default-case')
  const cleanAction = String(action || 'EVIDENCE_SEALED')
  const cleanRole = String(actorRole || 'korban')
  const created_at = new Date().toISOString()

  if (await isCloudAuthed()) {
    const { data, error } = await supabase.rpc('append_custody_log', {
      p_case_ref: cleanRef,
      p_action: cleanAction,
      p_metadata: metadata,
    })
    if (!error && data) return { ...data, storage_scope: 'server' }
  }

  const all = getLocalLogs()
  const caseLogs = all.filter((e) => e.case_ref === cleanRef)
  const prev_hash = caseLogs.length ? caseLogs[caseLogs.length - 1].entry_hash : GENESIS_HASH
  const base = {
    id: crypto.randomUUID(),
    seq: caseLogs.length + 1,
    case_ref: cleanRef,
    action: cleanAction,
    actor_role: cleanRole,
    metadata,
    created_at,
    prev_hash,
  }
  const entry_hash = await computeCustodyEntryHash(base)
  const record = { ...base, entry_hash, storage_scope: 'local' }
  saveLocalLogs([...all, record])
  return record
}

export async function listCustodyEvents(caseRef = null) {
  if (await isCloudAuthed()) {
    let q = supabase.from(config.supabase.tables.custodyLog).select('*').order('seq', { ascending: true })
    if (caseRef) q = q.eq('case_ref', caseRef)
    const { data, error } = await q
    if (!error && data) return data.map((row) => ({ ...row, storage_scope: 'server' }))
  }
  const all = getLocalLogs().map((row) => ({ ...row, storage_scope: row.storage_scope || 'local' }))
  return caseRef ? all.filter((e) => e.case_ref === caseRef) : all
}

/**
 * Verifikasi integritas rantai hash custody_log secara kriptografis per case_ref:
 * - Memeriksa keterurutan seq (mendeteksi entri hilang / gap).
 * - Memeriksa keterkaitan prev_hash mulai dari genesis hash.
 * - Menghitung ulang entry_hash untuk mendeteksi perubahan data.
 */
export async function verifyCustodyChain(entries) {
  if (!Array.isArray(entries) || entries.length === 0) {
    return { valid: true, count: 0, brokenAtSeq: null, reason: 'Belum ada entri rantai custody.' }
  }

  // Kelompokkan per case_ref agar rantai multi-kasus tidak saling menimpa
  const byCase = new Map()
  for (const item of entries) {
    const key = item.case_ref || 'default'
    if (!byCase.has(key)) byCase.set(key, [])
    byCase.get(key).push(item)
  }

  for (const [, group] of byCase.entries()) {
    const sorted = [...group].sort((a, b) => (a.seq || 0) - (b.seq || 0))
    let expectedPrev = GENESIS_HASH
    let expectedSeq = 1

    for (let i = 0; i < sorted.length; i++) {
      const item = sorted[i]
      if (item.seq !== expectedSeq) {
        return {
          valid: false,
          count: entries.length,
          brokenAtSeq: expectedSeq,
          reason: `Entri urutan #${expectedSeq} hilang atau tidak berurutan (ditemukan #${item.seq}).`,
        }
      }
      if (item.prev_hash !== expectedPrev) {
        return {
          valid: false,
          count: entries.length,
          brokenAtSeq: item.seq ?? i + 1,
          reason: `Mata rantai prev_hash terputus pada urutan #${item.seq ?? i + 1}.`,
        }
      }
      const recomputed = await computeCustodyEntryHash(item)
      if (recomputed !== item.entry_hash) {
        return {
          valid: false,
          count: entries.length,
          brokenAtSeq: item.seq ?? i + 1,
          reason: `Hash entri tidak cocok (terindikasi perubahan data) pada urutan #${item.seq ?? i + 1}.`,
        }
      }
      expectedPrev = item.entry_hash
      expectedSeq += 1
    }
  }

  return {
    valid: true,
    count: entries.length,
    brokenAtSeq: null,
    reason: `Seluruh ${entries.length} entri rantai custody utuh dan terverifikasi.`,
  }
}
