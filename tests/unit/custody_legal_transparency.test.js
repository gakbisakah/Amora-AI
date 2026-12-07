import { describe, it, expect, beforeEach } from 'vitest'
import { appendCustodyEvent, listCustodyEvents, verifyCustodyChain } from '../../src/lib/custody.js'
import { queryCorpusEntries, isOfficialCorpusEntry } from '../../src/lib/legal.js'
import { aggregateWithKAnonymity, buildTransparencyCsv } from '../../src/lib/transparency.js'

describe('Chain of Custody, Asisten Hukum Bersumber, dan Transparansi k>=5', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  it('memverifikasi rantai custody append-only dan mendeteksi manipulasi data', async () => {
    await appendCustodyEvent({ caseRef: 'case-1', action: 'EVIDENCE_SEALED', actorRole: 'korban', metadata: { sha256: 'aaa' } })
    await appendCustodyEvent({ caseRef: 'case-1', action: 'PACKAGE_SHARED_E2EE', actorRole: 'korban', metadata: { to: 'pendamping' } })
    await appendCustodyEvent({ caseRef: 'case-1', action: 'PACKAGE_OPENED', actorRole: 'pendamping', metadata: { open: 1 } })

    const logs = await listCustodyEvents('case-1')
    expect(logs).toHaveLength(3)

    const ok = await verifyCustodyChain(logs)
    expect(ok.valid).toBe(true)
    expect(ok.count).toBe(3)

    // Manipulasi satu entri di tengah rantai harus terdeteksi
    const tampered = logs.map((e, idx) => (idx === 1 ? { ...e, action: 'TAMPERED_ACTION' } : e))
    const bad = await verifyCustodyChain(tampered)
    expect(bad.valid).toBe(false)
    expect(bad.brokenAtSeq).toBe(2)
  })

  it('Asisten Hukum wajib menjawab "tidak ditemukan" bila korpus kosong atau masih TODO_ISI_DARI_SUMBER_RESMI', () => {
    const emptyRes = queryCorpusEntries([], 'pemerasan konten intim')
    expect(emptyRes.found).toBe(false)
    expect(emptyRes.message.toLowerCase()).toContain('tidak ditemukan')

    const todoSample = [
      {
        law_code: 'UU-12-2022',
        law_name: 'UU TPKS',
        article_ref: 'Pasal 14',
        article_text: 'TODO_ISI_DARI_SUMBER_RESMI',
        official_url: 'https://peraturan.bpk.go.id/Details/207944/uu-no-12-tahun-2022',
      },
    ]
    expect(isOfficialCorpusEntry(todoSample[0])).toBe(false)
    const todoRes = queryCorpusEntries(todoSample, 'konten intim')
    expect(todoRes.found).toBe(false)
    expect(todoRes.message.toLowerCase()).toContain('tidak ditemukan')

    const verifiedSample = [
      {
        law_code: 'UU-12-2022',
        law_name: 'UU No. 12 Tahun 2022 tentang TPKS',
        article_ref: 'Pasal 14 ayat (1)',
        title: 'KSBE',
        article_text: 'Teks resmi hasil impor JDIH tentang kekerasan seksual berbasis elektronik.',
        summary: 'Mengatur kekerasan seksual berbasis elektronik.',
        keywords: ['ksbe', 'konten intim'],
        official_url: 'https://peraturan.bpk.go.id/Details/207944/uu-no-12-tahun-2022',
      },
    ]
    const hit = queryCorpusEntries(verifiedSample, 'kekerasan seksual berbasis elektronik')
    expect(hit.found).toBe(true)
    expect(hit.matches).toHaveLength(1)
    expect(hit.matches[0].official_url).toMatch(/^https:\/\//)
  })

  it('Dashboard Transparansi menyembunyikan kelompok < 5 kasus dan hanya menampilkan/ekspor >= 5 kasus', () => {
    const rows = [
      // 5 kasus Instagram (memenuhi k>=5)
      ...Array.from({ length: 5 }, () => ({ platform: 'Instagram', status: 'dilapor', response_hours: 24 })),
      // 3 kasus Telegram (<5 -> WAJIB disembunyikan)
      ...Array.from({ length: 3 }, () => ({ platform: 'Telegram', status: 'disusun', response_hours: 48 })),
    ]
    const agg = aggregateWithKAnonymity(rows, 5)
    expect(agg.totalHidden).toBe(false)
    expect(agg.platforms).toHaveLength(1)
    expect(agg.platforms[0].platform).toBe('Instagram')
    expect(agg.platforms[0].case_count).toBe(5)
    expect(agg.suppressedGroups).toBeGreaterThanOrEqual(1)

    const csv = buildTransparencyCsv(agg)
    expect(csv).toContain('Instagram')
    expect(csv).not.toContain('Telegram')
  })
})
