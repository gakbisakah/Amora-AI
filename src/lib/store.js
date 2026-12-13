import config from '../../config.json'
import { supabase } from './supabase.js'

const KEY = config.storageKeys.evidence
const TD_KEY = config.storageKeys.takedownCases
const GUEST_KEY = config.storageKeys.guestUser
const TBL_EVIDENCE = config.supabase.tables.evidence
const TBL_TAKEDOWN = config.supabase.tables.takedownCases

const local = () => {
  try {
    return JSON.parse(localStorage.getItem(KEY) || '[]')
  } catch {
    return []
  }
}

const localTd = () => {
  try {
    return JSON.parse(localStorage.getItem(TD_KEY) || '[]')
  } catch {
    return []
  }
}

async function getCloudUser() {
  if (!supabase || localStorage.getItem(GUEST_KEY)) return null
  const { data, error } = await supabase.auth.getSession()
  if (error) throw error
  return data?.session?.user || null
}

// Hanya metadata (hash, tanda tangan, manifes). Berkas asli TIDAK pernah disimpan atau diunggah.
export async function listEvidence() {
  const user = await getCloudUser()
  if (user) {
    const { data, error } = await supabase.from(TBL_EVIDENCE).select('*').order('captured_at', { ascending: false })
    if (error) throw error
    return data || []
  }
  return local()
}

export async function addEvidence(r) {
  // Pastikan tidak ada properti blob/file mentah yang lolos ke payload
  const sanitized = {
    name: r.name,
    size: r.size,
    mime: r.mime,
    sha256: r.sha256,
    captured_at: r.captured_at,
    signature: r.signature,
    signer_fingerprint: r.signer_fingerprint || r.manifest?.signer?.fingerprint || null,
    manifest: r.manifest,
    ots: r.ots || null,
  }

  const user = await getCloudUser()
  if (user) {
    const { data, error } = await supabase
      .from(TBL_EVIDENCE)
      .insert({ ...sanitized, user_id: user.id })
      .select()
      .single()
    if (error) throw error
    return data
  }
  const rec = { id: crypto.randomUUID(), ...sanitized }
  localStorage.setItem(KEY, JSON.stringify([rec, ...local()]))
  return rec
}

export async function patchEvidence(id, patch) {
  const user = await getCloudUser()
  if (user) {
    const { error } = await supabase.from(TBL_EVIDENCE).update(patch).eq('id', id)
    if (error) throw error
    return
  }
  localStorage.setItem(KEY, JSON.stringify(local().map((e) => (e.id === id ? { ...e, ...patch } : e))))
}

export async function removeEvidence(id) {
  const user = await getCloudUser()
  if (user) {
    const { error } = await supabase.from(TBL_EVIDENCE).delete().eq('id', id)
    if (error) throw error
    return
  }
  localStorage.setItem(KEY, JSON.stringify(local().filter((e) => e.id !== id)))
}

// Pelacak kasus takedown: DISUSUN -> DILAPOR -> DITANGGAPI -> SELESAI / DIEKSKALASI
export const CASE_STATUSES = ['disusun', 'dilapor', 'ditanggapi', 'selesai', 'dieskalasi']

export const VALID_STATUS_TRANSITIONS = {
  disusun: ['dilapor', 'dieskalasi'],
  dilapor: ['ditanggapi', 'dieskalasi', 'selesai'],
  ditanggapi: ['selesai', 'dieskalasi'],
  dieskalasi: ['ditanggapi', 'selesai'],
  selesai: [],
}

// Sumber status: dibedakan secara tegas antara catatan pengguna vs konfirmasi lembaga.
export const USER_ALLOWED_STATUSES = ['disusun', 'dilapor', 'dieskalasi']
export const INSTITUTION_STATUSES = ['ditanggapi', 'selesai']

export function validateStatusTransition(currentStatus, nextStatus, actorRole = 'korban') {
  if (!CASE_STATUSES.includes(nextStatus)) {
    return { valid: false, reason: 'Status tujuan tidak dikenali.' }
  }
  if (currentStatus === nextStatus) {
    return { valid: true, provenance: getStatusProvenance(nextStatus, actorRole) }
  }
  const allowedNext = VALID_STATUS_TRANSITIONS[currentStatus] || []
  if (!allowedNext.includes(nextStatus)) {
    return {
      valid: false,
      reason: `Transisi status dari "${currentStatus}" ke "${nextStatus}" tidak diperbolehkan.`,
    }
  }
  const isInstitutionRole = actorRole === 'pendamping' || actorRole === 'penyidik' || actorRole === 'admin'
  if (INSTITUTION_STATUSES.includes(nextStatus) && !isInstitutionRole) {
    return {
      valid: false,
      reason: 'Status "Ditanggapi" dan "Selesai" yang dikonfirmasi lembaga hanya dapat dicatat oleh Pendamping/Petugas terverifikasi, atau catat sebagai catatan tindak lanjut pribadi.',
    }
  }
  return {
    valid: true,
    provenance: getStatusProvenance(nextStatus, actorRole),
  }
}

export function getStatusProvenance(status, actorRole = 'korban') {
  const isInstitutionRole = actorRole === 'pendamping' || actorRole === 'penyidik' || actorRole === 'admin'
  if (isInstitutionRole && (status === 'ditanggapi' || status === 'selesai')) {
    return 'institution_confirmed'
  }
  return 'user_entered'
}

export async function listTakedownCases() {
  const user = await getCloudUser()
  if (user) {
    const { data, error } = await supabase.from(TBL_TAKEDOWN).select('*').order('created_at', { ascending: false })
    if (error) throw error
    return data || []
  }
  return localTd()
}

export async function saveTakedownCase(entry) {
  const now = new Date()
  const reminderHours = Number(entry.sla_hours) || 48
  const slaDueAt = entry.sla_due_at || new Date(now.getTime() + reminderHours * 3600 * 1000).toISOString()

  const planWithMeta = {
    ...(entry.plan || {}),
    status_provenance: entry.status_provenance || 'user_entered',
    timeline: [
      {
        at: now.toISOString(),
        status: entry.status || 'disusun',
        provenance: entry.status_provenance || 'user_entered',
        note: entry.initial_note || 'Laporan disusun oleh pengguna.',
      },
    ],
    escalation_notes: entry.escalation_notes || '',
  }

  const recPayload = {
    platform: entry.platform,
    incident_type: entry.incident_type,
    plan: planWithMeta,
    checked_steps: entry.checked_steps || [],
    status: entry.status || 'disusun',
    sla_due_at: slaDueAt,
    ticket_ref: entry.ticket_ref || '',
    escalation_url: entry.escalation_url || config.publicChannels.komdigi,
    created_at: now.toISOString(),
  }

  const user = await getCloudUser()
  if (user) {
    const { data, error } = await supabase
      .from(TBL_TAKEDOWN)
      .insert({ ...recPayload, user_id: user.id })
      .select()
      .single()
    if (error) throw error
    return data
  }
  const rec = { id: crypto.randomUUID(), ...recPayload }
  localStorage.setItem(TD_KEY, JSON.stringify([rec, ...localTd()]))
  return rec
}

export async function patchTakedownCase(id, patch) {
  const user = await getCloudUser()
  if (user) {
    const { error } = await supabase.from(TBL_TAKEDOWN).update(patch).eq('id', id)
    if (error) throw error
    return
  }
  localStorage.setItem(TD_KEY, JSON.stringify(localTd().map((c) => (c.id === id ? { ...c, ...patch } : c))))
}

export async function removeTakedownCase(id) {
  const user = await getCloudUser()
  if (user) {
    const { error } = await supabase.from(TBL_TAKEDOWN).delete().eq('id', id)
    if (error) throw error
    return
  }
  localStorage.setItem(TD_KEY, JSON.stringify(localTd().filter((c) => c.id !== id)))
}
