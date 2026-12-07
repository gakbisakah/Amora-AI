// Dashboard Transparansi Publik (SDG 16):
// - HANYA menggunakan data opt-in anonim (tanpa data pribadi)
// - Penegakan k-anonymity: kelompok dengan < 5 kasus WAJIB disembunyikan (tidak pernah ditampilkan atau diekspor CSV)

import config from '../../config.json'
import { supabase } from './supabase.js'

export const MIN_GROUP_SIZE = config.app.minTransparencyGroupSize || 5
const LOCAL_OPTIN_KEY = config.storageKeys.transparencyOptIn

function readLocalOptIn() {
  try {
    return JSON.parse(localStorage.getItem(LOCAL_OPTIN_KEY) || '[]')
  } catch {
    return []
  }
}

export async function submitOptInStat({ platform, incident_type, status, response_hours = null }) {
  const payload = {
    platform: String(platform || 'Lainnya').slice(0, 60),
    incident_type: String(incident_type || 'Lainnya').slice(0, 80),
    status: String(status || 'disusun').slice(0, 30),
    response_hours: response_hours !== null ? Math.max(0, Math.round(Number(response_hours))) : null,
    reported_month: new Date().toISOString().slice(0, 7),
  }

  if (supabase) {
    try {
      const { error } = await supabase.from(config.supabase.tables.transparencyReports).insert(payload)
      if (!error) return { ok: true, source: 'supabase' }
    } catch {}
  }

  const next = [...readLocalOptIn(), { id: crypto.randomUUID(), ...payload }]
  localStorage.setItem(LOCAL_OPTIN_KEY, JSON.stringify(next))
  return { ok: true, source: 'local' }
}

/**
 * Agregasi kelompok dengan syarat ketat k >= MIN_GROUP_SIZE (5).
 * Kelompok di bawah ambang batas dihapus agar tidak bisa dipakai untuk re-identifikasi korban.
 */
export function aggregateWithKAnonymity(rows, minGroupSize = MIN_GROUP_SIZE) {
  const safeRows = Array.isArray(rows) ? rows : []
  const byPlatform = new Map()
  const byStatus = new Map()

  for (const r of safeRows) {
    const p = String(r.platform || 'Lainnya')
    const s = String(r.status || 'disusun')
    const pEntry = byPlatform.get(p) || { group: p, count: 0, totalHours: 0, timedCount: 0 }
    pEntry.count += 1
    if (typeof r.response_hours === 'number' && !Number.isNaN(r.response_hours)) {
      pEntry.totalHours += r.response_hours
      pEntry.timedCount += 1
    }
    byPlatform.set(p, pEntry)

    const sEntry = byStatus.get(s) || { group: s, count: 0 }
    sEntry.count += 1
    byStatus.set(s, sEntry)
  }

  const platforms = []
  let suppressedGroups = 0
  for (const entry of byPlatform.values()) {
    if (entry.count >= minGroupSize) {
      platforms.push({
        platform: entry.group,
        case_count: entry.count,
        avg_response_hours: entry.timedCount > 0 ? Math.round(entry.totalHours / entry.timedCount) : null,
      })
    } else {
      suppressedGroups += 1
    }
  }

  const statuses = []
  for (const entry of byStatus.values()) {
    if (entry.count >= minGroupSize) {
      statuses.push({ status: entry.group, case_count: entry.count })
    } else {
      suppressedGroups += 1
    }
  }

  const totalVisible = platforms.reduce((acc, p) => acc + p.case_count, 0)
  return {
    minGroupSize,
    totalOptIn: safeRows.length >= minGroupSize ? safeRows.length : 0,
    totalHidden: safeRows.length < minGroupSize,
    totalVisible,
    suppressedGroups,
    platforms: platforms.sort((a, b) => b.case_count - a.case_count),
    statuses: statuses.sort((a, b) => b.case_count - a.case_count),
  }
}

export async function fetchTransparencyAggregates() {
  if (supabase) {
    try {
      const { data, error } = await supabase.rpc('get_transparency_aggregates')
      if (!error && data) return data
    } catch {}
  }
  return aggregateWithKAnonymity(readLocalOptIn(), MIN_GROUP_SIZE)
}

export function buildTransparencyCsv(agg) {
  const header = 'platform,jumlah_kasus,rata_rata_jam_respons'
  const lines = (agg?.platforms || [])
    .filter((p) => p.case_count >= MIN_GROUP_SIZE)
    .map((p) => `"${String(p.platform).replace(/"/g, '""')}",${p.case_count},${p.avg_response_hours ?? ''}`)
  return [header, ...lines].join('\n')
}
