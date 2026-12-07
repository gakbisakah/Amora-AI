// Asisten Hukum Bersumber — HANYA mengutip pasal dari tabel `legal_corpus` dengan tautan resmi.
// DILARANG mengarang isi pasal. Bila korpus kosong atau tidak ada entri resmi yang cocok,
// fungsi wajib mengembalikan status `notFound: true` dengan pesan "tidak ditemukan".

import config from '../../config.json'
import { supabase } from './supabase.js'

const PLACEHOLDER_MARKER = 'TODO_ISI_DARI_SUMBER_RESMI'

export function isOfficialCorpusEntry(entry) {
  if (!entry || typeof entry !== 'object') return false
  if (!entry.law_name || !entry.article_ref || !entry.official_url || !entry.article_text) return false
  const combined = `${entry.law_name} ${entry.article_ref} ${entry.article_text} ${entry.summary || ''}`
  if (combined.includes(PLACEHOLDER_MARKER)) return false
  if (!String(entry.official_url).startsWith('https://')) return false
  return true
}

export async function fetchLegalCorpus() {
  if (!supabase) return []
  try {
    const { data, error } = await supabase
      .from(config.supabase.tables.legalCorpus)
      .select('id, law_code, law_name, article_ref, title, article_text, summary, keywords, official_url, verified_at')
      .order('law_code', { ascending: true })
    if (error || !Array.isArray(data)) return []
    return data
  } catch {
    return []
  }
}

/**
 * Cari pasal hukum yang relevan HANYA dari korpus yang telah terverifikasi (bukan TODO_ISI_DARI_SUMBER_RESMI).
 * Jika korpus kosong atau tidak ada kecocokan, mengembalikan `{ found: false, message: 'tidak ditemukan', matches: [] }`.
 */
export function queryCorpusEntries(corpusRows, queryText) {
  const verified = (Array.isArray(corpusRows) ? corpusRows : []).filter(isOfficialCorpusEntry)
  if (verified.length === 0) {
    return {
      found: false,
      corpusEmpty: true,
      message: 'Tidak ditemukan: korpus hukum resmi belum terisi. Jalankan skrip impor dari sumber resmi pemerintah (JDIH/peraturan.bpk.go.id).',
      matches: [],
    }
  }

  const tokens = String(queryText || '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .split(/\s+/)
    .filter((t) => t.length >= 3)

  if (!tokens.length) {
    return {
      found: false,
      corpusEmpty: false,
      message: 'Tidak ditemukan: masukkan kata kunci kejadian atau topik hukum untuk mencari di korpus resmi.',
      matches: [],
    }
  }

  const scored = verified
    .map((row) => {
      const hay = `${row.law_name} ${row.article_ref} ${row.title || ''} ${row.summary || ''} ${row.article_text} ${(row.keywords || []).join(' ')}`.toLowerCase()
      let score = 0
      for (const tok of tokens) {
        if (hay.includes(tok)) score += 1
      }
      return { row, score }
    })
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 5)

  if (scored.length === 0) {
    return {
      found: false,
      corpusEmpty: false,
      message: 'Tidak ditemukan pasal yang cocok dalam korpus hukum resmi untuk kueri ini.',
      matches: [],
    }
  }

  return {
    found: true,
    corpusEmpty: false,
    message: `Ditemukan ${scored.length} rujukan dari korpus hukum resmi.`,
    matches: scored.map((s) => s.row),
  }
}

export async function searchLegalCorpus(queryText) {
  const rows = await fetchLegalCorpus()
  return queryCorpusEntries(rows, queryText)
}
