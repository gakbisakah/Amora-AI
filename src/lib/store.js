import { supabase } from './supabase.js'

const KEY = 'amora_ai_evidence'
const TD_KEY = 'amora_ai_takedown_cases'

const local = () => JSON.parse(localStorage.getItem(KEY) || '[]')
const localTd = () => JSON.parse(localStorage.getItem(TD_KEY) || '[]')

async function getCloudUser() {
  if (!supabase || localStorage.getItem('sa_user')) return null
  const { data } = await supabase.auth.getUser()
  return data?.user || null
}

// Hanya metadata (hash, tanda tangan, manifes). Berkas asli TIDAK disimpan di mana pun.
export async function listEvidence() {
  const user = await getCloudUser()
  if (user) {
    const { data } = await supabase.from('evidence').select('*').order('captured_at', { ascending: false })
    return data || []
  }
  return local()
}

export async function addEvidence(r) {
  const user = await getCloudUser()
  if (user) {
    const { data, error } = await supabase.from('evidence').insert({ ...r, user_id: user.id }).select().single()
    if (error) throw error
    return data
  }
  const rec = { id: crypto.randomUUID(), ...r }
  localStorage.setItem(KEY, JSON.stringify([rec, ...local()]))
  return rec
}

export async function patchEvidence(id, patch) {
  const user = await getCloudUser()
  if (user) {
    await supabase.from('evidence').update(patch).eq('id', id)
    return
  }
  localStorage.setItem(KEY, JSON.stringify(local().map((e) => (e.id === id ? { ...e, ...patch } : e))))
}

export async function removeEvidence(id) {
  const user = await getCloudUser()
  if (user) {
    await supabase.from('evidence').delete().eq('id', id)
    return
  }
  localStorage.setItem(KEY, JSON.stringify(local().filter((e) => e.id !== id)))
}

// Pelacak kasus takedown & pelaporan layanan publik (SDG 16)
export async function listTakedownCases() {
  const user = await getCloudUser()
  if (user) {
    const { data } = await supabase.from('takedown_cases').select('*').order('created_at', { ascending: false })
    return data || []
  }
  return localTd()
}

export async function saveTakedownCase(entry) {
  const recPayload = {
    platform: entry.platform,
    incident_type: entry.incident_type,
    plan: entry.plan,
    checked_steps: entry.checked_steps || [],
    created_at: new Date().toISOString(),
  }
  const user = await getCloudUser()
  if (user) {
    const { data, error } = await supabase
      .from('takedown_cases')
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
    await supabase.from('takedown_cases').update(patch).eq('id', id)
    return
  }
  localStorage.setItem(TD_KEY, JSON.stringify(localTd().map((c) => (c.id === id ? { ...c, ...patch } : c))))
}

export async function removeTakedownCase(id) {
  const user = await getCloudUser()
  if (user) {
    await supabase.from('takedown_cases').delete().eq('id', id)
    return
  }
  localStorage.setItem(TD_KEY, JSON.stringify(localTd().filter((c) => c.id !== id)))
}
