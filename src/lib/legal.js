// Pencarian Rujukan Hukum Resmi — HANYA mengutip pasal dari tabel `legal_corpus` dengan tautan resmi HTTPS.
// DILARANG mengarang nomor pasal, ketentuan hukum, atau tautan.
// Bila korpus kosong atau tidak ada kecocokan, wajib mengembalikan:
// "Tidak ditemukan rujukan resmi yang sesuai."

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
 * Cari rujukan hukum resmi HANYA dari korpus yang telah terverifikasi.
 * Jika korpus kosong atau tidak ada kecocokan, mengembalikan:
 * "Tidak ditemukan rujukan resmi yang sesuai."
 */
export function queryCorpusEntries(corpusRows, queryText) {
  const verified = (Array.isArray(corpusRows) ? corpusRows : []).filter(isOfficialCorpusEntry)
  if (verified.length === 0) {
    return {
      found: false,
      corpusEmpty: true,
      message: 'Tidak ditemukan rujukan resmi yang sesuai.',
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
      message: 'Tidak ditemukan rujukan resmi yang sesuai.',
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
      message: 'Tidak ditemukan rujukan resmi yang sesuai.',
      matches: [],
    }
  }

  return {
    found: true,
    corpusEmpty: false,
    message: `Ditemukan ${scored.length} rujukan resmi yang sesuai.`,
    matches: scored.map((s) => s.row),
  }
}

export async function searchLegalCorpus(queryText) {
  const rows = await fetchLegalCorpus()
  return queryCorpusEntries(rows, queryText)
}
