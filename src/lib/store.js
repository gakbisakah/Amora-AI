import config from '../../config.json'
import { supabase } from './supabase.js'
import { generateSecureHex } from './security.js'

const KEY = config.storageKeys.evidence
const TD_KEY = config.storageKeys.takedownCases
const GUEST_KEY = config.storageKeys.guestUser
const TBL_EVIDENCE = config.supabase.tables.evidence
const TBL_TAKEDOWN = config.supabase.tables.takedownCases

const local = () => {
  try { return JSON.parse(localStorage.getItem(KEY) || '[]') } catch { return [] }
}
const localTd = () => {
  try { return JSON.parse(localStorage.getItem(TD_KEY) || '[]') } catch { return [] }
}

const listeners = { evidence: new Set(), takedown: new Set() }
let bc = null
try {
  if (typeof BroadcastChannel !== 'undefined') {
    bc = new BroadcastChannel(config.supabase.realtime.broadcastChannel)
    bc.onmessage = (ev) => {
      const topic = ev.data?.topic
      if (topic && listeners[topic]) {
        listeners[topic].forEach((fn) => fn())
      }
    }
  }
} catch {}

if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key === KEY) listeners.evidence.forEach((fn) => fn())
    if (e.key === TD_KEY) listeners.takedown.forEach((fn) => fn())
  })
}

function notify(topic) {
  listeners[topic]?.forEach((fn) => fn())
  try { bc?.postMessage({ topic, ts: Date.now() }) } catch {}
}

async function getCloudUser() {
  if (!supabase || localStorage.getItem(GUEST_KEY)) return null
  const { data } = await supabase.auth.getUser()
  return data?.user || null
}

// Hanya metadata (hash, tanda tangan, manifes). Berkas asli TIDAK disimpan di mana pun.
export async function listEvidence() {
  const user = await getCloudUser()
  if (user) {
    const { data } = await supabase.from(TBL_EVIDENCE).select('*').order('captured_at', { ascending: false })
    return data || []
  }
  return local()
}

export async function addEvidence(r) {
  const user = await getCloudUser()
  if (user) {
    const { data, error } = await supabase.from(TBL_EVIDENCE).insert({ ...r, user_id: user.id }).select().single()
    if (error) throw error
    notify('evidence')
    return data
  }
  const rec = { id: crypto.randomUUID(), ...r }
  localStorage.setItem(KEY, JSON.stringify([rec, ...local()]))
  notify('evidence')
  return rec
}

export async function patchEvidence(id, patch) {
  const user = await getCloudUser()
  if (user) {
    await supabase.from(TBL_EVIDENCE).update(patch).eq('id', id)
    notify('evidence')
    return
  }
  localStorage.setItem(KEY, JSON.stringify(local().map((e) => (e.id === id ? { ...e, ...patch } : e))))
  notify('evidence')
}

export async function removeEvidence(id) {
  const user = await getCloudUser()
  if (user) {
    await supabase.from(TBL_EVIDENCE).delete().eq('id', id)
    notify('evidence')
    return
  }
  localStorage.setItem(KEY, JSON.stringify(local().filter((e) => e.id !== id)))
  notify('evidence')
}

// Pelacak kasus takedown & SLA: status disusun → dilapor → ditanggapi → selesai / dieskalasi
export const CASE_STATUSES = ['disusun', 'dilapor', 'ditanggapi', 'selesai', 'dieskalasi']

export async function listTakedownCases() {
  const user = await getCloudUser()
  if (user) {
    const { data } = await supabase.from(TBL_TAKEDOWN).select('*').order('created_at', { ascending: false })
    return data || []
  }
  return localTd()
}

export async function saveTakedownCase(entry) {
  const now = new Date()
  const slaHours = Number(entry.sla_hours) || 48
  const slaDueAt = entry.sla_due_at || new Date(now.getTime() + slaHours * 3600 * 1000).toISOString()

  const recPayload = {
    platform: entry.platform,
    incident_type: entry.incident_type,
    plan: entry.plan,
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
    notify('takedown')
    return data
  }
  const rec = { id: crypto.randomUUID(), ...recPayload }
  localStorage.setItem(TD_KEY, JSON.stringify([rec, ...localTd()]))
  notify('takedown')
  return rec
}

export async function patchTakedownCase(id, patch) {
  const user = await getCloudUser()
  if (user) {
    await supabase.from(TBL_TAKEDOWN).update(patch).eq('id', id)
    notify('takedown')
    return
  }
  localStorage.setItem(TD_KEY, JSON.stringify(localTd().map((c) => (c.id === id ? { ...c, ...patch } : c))))
  notify('takedown')
}

export async function removeTakedownCase(id) {
  const user = await getCloudUser()
  if (user) {
    await supabase.from(TBL_TAKEDOWN).delete().eq('id', id)
    notify('takedown')
    return
  }
  localStorage.setItem(TD_KEY, JSON.stringify(localTd().filter((c) => c.id !== id)))
  notify('takedown')
}

function createRealtimeSub(topic, tableName, onChange) {
  listeners[topic].add(onChange)
  let channel = null

  if (supabase && config.supabase.realtime.enabled) {
    channel = supabase
      .channel(`${config.supabase.realtime.channel}-${tableName}-${generateSecureHex(4)}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: tableName }, () => {
        onChange()
      })
      .subscribe()
  }

  return () => {
    listeners[topic].delete(onChange)
    if (channel && supabase) {
      supabase.removeChannel(channel)
    }
  }
}

export function subscribeEvidence(onChange) {
  return createRealtimeSub('evidence', TBL_EVIDENCE, onChange)
}

export function subscribeTakedownCases(onChange) {
  return createRealtimeSub('takedown', TBL_TAKEDOWN, onChange)
}
