#!/usr/bin/env node
// Skrip Impor Korpus Hukum Resmi ke tabel Supabase `legal_corpus`.
// Cara pakai:
//   SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... node scripts/import_legal_corpus.mjs data/legal_corpus.official.json
//
// ATURAN KEAMANAN HUKUM:
// Skrip ini MENOLAK mengimpor baris yang masih mengandung penanda `TODO_ISI_DARI_SUMBER_RESMI`
// atau tautan non-HTTPS agar asisten hukum tidak pernah mengutip teks yang belum diverifikasi dari sumber resmi.

import fs from 'node:fs'
import path from 'node:path'

const fileArg = process.argv[2] || 'data/legal_corpus.sample.json'
const fullPath = path.resolve(process.cwd(), fileArg)

if (!fs.existsSync(fullPath)) {
  console.error(`Berkas korpus tidak ditemukan: ${fullPath}`)
  process.exit(1)
}

const rows = JSON.parse(fs.readFileSync(fullPath, 'utf8'))
if (!Array.isArray(rows)) {
  console.error('Berkas JSON korpus harus berupa array.')
  process.exit(1)
}

const validRows = []
const skipped = []

for (const row of rows) {
  const blob = JSON.stringify(row)
  if (blob.includes('TODO_ISI_DARI_SUMBER_RESMI')) {
    skipped.push(`${row.law_code} ${row.article_ref}: masih berisi TODO_ISI_DARI_SUMBER_RESMI`)
    continue
  }
  if (!row.official_url || !String(row.official_url).startsWith('https://')) {
    skipped.push(`${row.law_code} ${row.article_ref}: official_url wajib HTTPS resmi`)
    continue
  }
  validRows.push({
    law_code: row.law_code,
    law_name: row.law_name,
    article_ref: row.article_ref,
    title: row.title || '',
    article_text: row.article_text,
    summary: row.summary || '',
    keywords: Array.isArray(row.keywords) ? row.keywords : [],
    official_url: row.official_url,
    verified_at: row.verified_at || new Date().toISOString(),
  })
}

console.log(`Total baris diperiksa: ${rows.length} | Layak impor: ${validRows.length} | Dilewati: ${skipped.length}`)
for (const s of skipped) console.log(`  - Lewati: ${s}`)

if (validRows.length === 0) {
  console.log('Tidak ada baris resmi untuk diimpor. Isi berkas dari JDIH/Lembaran Negara RI terlebih dahulu.')
  process.exit(0)
}

const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY
if (!url || !serviceKey) {
  console.error('Setel SUPABASE_URL dan SUPABASE_SERVICE_ROLE_KEY di lingkungan untuk mengunggah ke Supabase.')
  process.exit(1)
}

const res = await fetch(`${url}/rest/v1/legal_corpus?on_conflict=law_code,article_ref`, {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    apikey: serviceKey,
    Authorization: `Bearer ${serviceKey}`,
    Prefer: 'resolution=merge-duplicates,return=representation',
  },
  body: JSON.stringify(validRows),
})

if (!res.ok) {
  console.error(`Gagal impor ke Supabase (${res.status}):`, await res.text())
  process.exit(1)
}

const inserted = await res.json()
console.log(`Berhasil mengimpor ${inserted.length} pasal hukum resmi ke legal_corpus.`)
