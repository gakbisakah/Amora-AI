import { describe, it, expect, beforeEach } from 'vitest'
import { appendCustodyEvent, listCustodyEvents, verifyCustodyChain } from '../../src/lib/custody.js'
import { queryCorpusEntries, isOfficialCorpusEntry } from '../../src/lib/legal.js'
import { validateStatusTransition } from '../../src/lib/store.js'
import config from '../../config.json'

describe('TEST 8 & 9 — Chain of Custody, Rujukan Hukum Resmi, dan Takedown Tracking', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  it('TEST 8: Chain of Custody memverifikasi urutan, prev_hash, entry_hash, dan mendeteksi data diubah/hilang', async () => {
    await appendCustodyEvent({ caseRef: 'case-1', action: 'EVIDENCE_SEALED', actorRole: 'korban', metadata: { sha256: 'aaa' } })
    await appendCustodyEvent({ caseRef: 'case-1', action: 'OTS_ANCHORED', actorRole: 'korban', metadata: { sha256: 'aaa' } })
    await appendCustodyEvent({ caseRef: 'case-1', action: 'PACKAGE_SHARED_E2EE', actorRole: 'korban', metadata: { to: 'pendamping' } })

    const logs = await listCustodyEvents('case-1')
    expect(logs).toHaveLength(3)
    expect(logs[0].storage_scope).toBe('local')

    const ok = await verifyCustodyChain(logs)
    expect(ok.valid).toBe(true)
    expect(ok.count).toBe(3)

    // Altered entry is detected
    const tampered = logs.map((e, idx) => (idx === 1 ? { ...e, action: 'TAMPERED_ACTION' } : e))
    const badTamper = await verifyCustodyChain(tampered)
    expect(badTamper.valid).toBe(false)
    expect(badTamper.brokenAtSeq).toBe(2)

    // Missing entry (gap) is detected
    const withMissing = [logs[0], logs[2]]
    const badMissing = await verifyCustodyChain(withMissing)
    expect(badMissing.valid).toBe(false)
    expect(badMissing.brokenAtSeq).toBe(2)
  })

  it('Rujukan Hukum Resmi wajib mengembalikan "Tidak ditemukan rujukan resmi yang sesuai." saat korpus kosong atau placeholder', () => {
    const emptyRes = queryCorpusEntries([], 'pemerasan konten intim')
    expect(emptyRes.found).toBe(false)
    expect(emptyRes.message).toBe('Tidak ditemukan rujukan resmi yang sesuai.')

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
    expect(todoRes.message).toBe('Tidak ditemukan rujukan resmi yang sesuai.')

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

  it('TEST 9: Takedown memvalidasi transisi status, menolak transisi ilegal, dan memisahkan sumber status pengguna vs lembaga', () => {
    // Valid user transition: disusun -> dilapor (user_entered)
    const t1 = validateStatusTransition('disusun', 'dilapor', 'korban')
    expect(t1.valid).toBe(true)
    expect(t1.provenance).toBe('user_entered')

    // Invalid jump: disusun -> selesai
    const tBadJump = validateStatusTransition('disusun', 'selesai', 'pendamping')
    expect(tBadJump.valid).toBe(false)

    // Korban tidak boleh memalsukan status konfirmasi lembaga (ditanggapi / selesai)
    const tKorbanInst = validateStatusTransition('dilapor', 'ditanggapi', 'korban')
    expect(tKorbanInst.valid).toBe(false)

    // Pendamping terverifikasi dapat mencatat status konfirmasi lembaga
    const tPendamping = validateStatusTransition('dilapor', 'ditanggapi', 'pendamping')
    expect(tPendamping.valid).toBe(true)
    expect(tPendamping.provenance).toBe('institution_confirmed')

    // Tautan kanal resmi harus HTTPS valid
    for (const url of Object.values(config.publicChannels)) {
      expect(url).toMatch(/^https:\/\//)
    }
  })
})
