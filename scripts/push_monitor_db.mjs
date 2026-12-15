#!/usr/bin/env node
// Skrip terminal untuk menerapkan tabel khusus monitor_sessions & monitor_events
// (berelasi dengan tabel public.profiles) langsung ke database Supabase.
//
// Jalankan: npm run db:monitor
// Membutuhkan SUPABASE_ACCESS_TOKEN di .env (Personal Access Token dari Supabase Dashboard -> Account -> Access Tokens)

import fs from 'node:fs'
import path from 'node:path'

function loadDotEnv() {
  const envPath = path.resolve(process.cwd(), '.env')
  if (!fs.existsSync(envPath)) return
  const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/)
  for (const line of lines) {
    const trimmed = line.trim()
    if (!trimmed || trimmed.startsWith('#')) continue
    const idx = trimmed.indexOf('=')
    if (idx <= 0) continue
    const k = trimmed.slice(0, idx).trim()
    const v = trimmed.slice(idx + 1).trim().replace(/^['"]|['"]$/g, '')
    if (!process.env[k]) process.env[k] = v
  }
}

loadDotEnv()

const config = JSON.parse(fs.readFileSync(path.resolve(process.cwd(), 'config.json'), 'utf8'))
const projectRef = process.env.SUPABASE_PROJECT_REF || config.supabase.projectRef
const supabaseUrl = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || config.supabase.url).replace(/\/+$/, '')
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || ''
const accessToken = process.env.SUPABASE_ACCESS_TOKEN || ''
const sqlPath = path.resolve(process.cwd(), 'supabase/migrations/202612150001_monitor_telemetry.sql')
const sql = fs.readFileSync(sqlPath, 'utf8')

async function checkTablesExist() {
  if (!serviceKey) return false
  try {
    const r = await fetch(`${supabaseUrl}/rest/v1/monitor_sessions?select=session_id&limit=1`, {
      headers: { apikey: serviceKey, Authorization: `Bearer ${serviceKey}` },
    })
    return r.ok
  } catch {
    return false
  }
}

async function run() {
  console.log(`Memeriksa proyek Supabase: ${projectRef} (${supabaseUrl})`)

  if (accessToken) {
    console.log('Menjalankan migrasi tabel monitor_sessions & monitor_events via Supabase Management API…')
    const res = await fetch(`https://api.supabase.com/v1/projects/${projectRef}/database/query`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ query: sql }),
    })

    if (!res.ok) {
      const errText = await res.text()
      console.error(`Gagal menjalankan migrasi (${res.status}):`, errText)
      process.exit(1)
    }

    console.log('✓ Tabel monitor_sessions & monitor_events (relasi ke profiles) + Realtime berhasil diterapkan!')
    return
  }

  const alreadyExists = await checkTablesExist()
  if (alreadyExists) {
    console.log('✓ Tabel monitor_sessions & monitor_events sudah aktif di database Supabase.')
    return
  }

  console.error('\nSUPABASE_ACCESS_TOKEN belum diisi di .env sehingga DDL tidak dapat dieksekusi langsung dari terminal.')
  console.error('Pilih salah satu cara berikut:')
  console.error('  1. Tambahkan SUPABASE_ACCESS_TOKEN=sbp_xxx ke .env (dari https://supabase.com/dashboard/account/tokens), lalu jalankan: npm run db:monitor')
  console.error('  2. Atau jalankan isi file supabase/migrations/202612150001_monitor_telemetry.sql di Supabase SQL Editor.')
  process.exit(1)
}

run()
