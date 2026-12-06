import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { runAI } from '../lib/ai.js'
import {
  listEvidence,
  listTakedownCases,
  saveTakedownCase,
  patchTakedownCase,
  removeTakedownCase,
  subscribeEvidence,
  subscribeTakedownCases,
} from '../lib/store.js'

const PLATFORMS = [
  'Instagram / Facebook (Meta)',
  'TikTok',
  'X (Twitter)',
  'Telegram',
  'WhatsApp',
  'Google Search / Drive',
  'Situs Web / Hosting Asing',
]

const INCIDENTS = [
  'Penyebaran konten intim tanpa izin (NCII)',
  'Pemerasan seksual elektronik (Sextortion)',
  'Rekayasa wajah / Deepfake seksual',
  'Doxxing & ancaman penyebaran identitas',
]

const CATEGORY_LABEL = {
  platform: 'Jalur Resmi Platform',
  publik_ri: 'Layanan Publik RI (SDG 16)',
  proteksi_hash: 'Proteksi Hash Global',
}

export default function Takedown() {
  const [platform, setPlatform] = useState(PLATFORMS[0])
  const [incidentType, setIncidentType] = useState(INCIDENTS[0])
  const [suspectHandle, setSuspectHandle] = useState('')
  const [contextNote, setContextNote] = useState('')

  const [evidence, setEvidence] = useState([])
  const [cases, setCases] = useState([])
  const [activeCase, setActiveCase] = useState(null)

  const [busy, setBusy] = useState(false)
  const [phaseIdx, setPhaseIdx] = useState(0)

  useEffect(() => {
    const loadEv = () => listEvidence().then(setEvidence)
    const loadCases = () =>
      listTakedownCases().then((list) => {
        setCases(list)
        setActiveCase((prev) => {
          if (!list.length) return null
          if (!prev) return list[0]
          return list.find((c) => c.id === prev.id) || list[0]
        })
      })
    loadEv()
    loadCases()
    const unsubEv = subscribeEvidence(loadEv)
    const unsubTd = subscribeTakedownCases(loadCases)
    return () => {
      unsubEv()
      unsubTd()
    }
  }, [])

  // Simulasi indikator progres visual 2-step selama menunggu respons agen
  useEffect(() => {
    if (!busy) {
      setPhaseIdx(0)
      return
    }
    const timer = setTimeout(() => setPhaseIdx(1), 3200)
    return () => clearTimeout(timer)
  }, [busy])

  const anchoredCount = evidence.filter((e) => e.ots).length

  const startHunt = async (e) => {
    e.preventDefault()
    setBusy(true)
    try {
      const plan = await runAI('takedown', {
        platform,
        incidentType,
        suspectHandle: suspectHandle.trim(),
        contextNote: contextNote.trim(),
        vaultCount: evidence.length,
        anchoredCount,
      })
      const saved = await saveTakedownCase({
        platform,
        incident_type: incidentType,
        plan,
        checked_steps: [],
      })
      const updated = await listTakedownCases()
      setCases(updated)
      setActiveCase(saved)
    } finally {
      setBusy(false)
    }
  }

  const toggleStep = async (order) => {
    if (!activeCase) return
    const prev = Array.isArray(activeCase.checked_steps) ? activeCase.checked_steps : []
    const next = prev.includes(order) ? prev.filter((x) => x !== order) : [...prev, order]
    const updatedCase = { ...activeCase, checked_steps: next }
    setActiveCase(updatedCase)
    setCases((cs) => cs.map((c) => (c.id === activeCase.id ? updatedCase : c)))
    await patchTakedownCase(activeCase.id, { checked_steps: next })
  }

  const deleteCase = async (id) => {
    await removeTakedownCase(id)
    const rest = cases.filter((c) => c.id !== id)
    setCases(rest)
    if (activeCase?.id === id) setActiveCase(rest[0] || null)
  }

  const plan = activeCase?.plan
  const totalSteps = plan?.steps?.length || 0
  const doneSteps = (activeCase?.checked_steps || []).length
  const progressPct = totalSteps ? Math.round((doneSteps / totalSteps) * 100) : 0

  return (
    <>
      <div className="page-head">
        <span className="kicker">Penelusuran Kebijakan Real-Time &amp; Layanan Publik</span>
        <h1>Jalur Takedown</h1>
        <p className="sub">
          Menelusuri pusat bantuan resmi platform dan kanal layanan publik Indonesia yang aktif saat ini menggunakan penjelajahan web langsung, lalu memetakannya ke pelacak tindakan terstruktur.
        </p>
      </div>

      <form className="card panel-form td-form" onSubmit={startHunt}>
        <div className="td-vault-bar">
          <div>
            <strong>Kesiapan Brankas Pra-Forensik:</strong>{' '}
            <span>
              {evidence.length} berkas ber-hash SHA-256 ({anchoredCount} tersegel OpenTimestamps)
            </span>
          </div>
          <Link to="/app/brankas" className="btn-soft sm">
            {evidence.length ? 'Kelola Brankas' : 'Amankan bukti dulu'}
          </Link>
        </div>

        <div className="grid2 td-inputs">
          <label>
            Platform penyebaran / ancaman
            <select value={platform} onChange={(e) => setPlatform(e.target.value)}>
              {PLATFORMS.map((p) => (
                <option key={p} value={p}>{p}</option>
              ))}
            </select>
          </label>

          <label>
            Kategori insiden KBGO
            <select value={incidentType} onChange={(e) => setIncidentType(e.target.value)}>
              {INCIDENTS.map((inc) => (
                <option key={inc} value={inc}>{inc}</option>
              ))}
            </select>
          </label>
        </div>

        <div className="grid2 td-inputs">
          <label>
            Username / pola akun publik pelaku (opsional)
            <input
              value={suspectHandle}
              onChange={(e) => setSuspectHandle(e.target.value)}
              placeholder="Contoh: @nama_akun_pelaku (tanpa data pribadi Anda)"
            />
          </label>

          <label>
            Konteks singkat non-pribadi (opsional)
            <input
              value={contextNote}
              onChange={(e) => setContextNote(e.target.value)}
              placeholder="Contoh: tautan disebar di grup terbuka / akun kloningan"
            />
          </label>
        </div>

        <div className="td-submit-row">
          <small className="sub">
            Privasi terjaga: jangan pernah menuliskan nama asli atau kontak pribadi Anda pada kolom di atas.
          </small>
          <button className="btn lg" disabled={busy}>
            {busy ? 'Menjalankan 2-Step Pipeline…' : 'Telusuri Kebijakan & Kanal Aktif'}
          </button>
        </div>
      </form>

      {busy && (
        <div className="card td-pipeline-live" role="status">
          <div className={`td-stage ${phaseIdx === 0 ? 'active' : 'done'}`}>
            <span className="layer-num">Tahap 01 · browser_search</span>
            <strong>Menjelajah Pusat Bantuan {platform} &amp; Portal Publik RI</strong>
            <p>Memeriksa formulir pelaporan NCII yang aktif hari ini, syarat bukti, serta kanal Komdigi / SAPA 129 / StopNCII.</p>
          </div>
          <div className={`td-stage ${phaseIdx === 1 ? 'active' : ''}`}>
            <span className="layer-num">Tahap 02 · strict: true JSON Schema</span>
            <strong>Memetakan Pelacak Takedown Interaktif</strong>
            <p>Menyusun daftar periksa langkah demi langkah yang tervalidasi skema ketat secara otomatis.</p>
          </div>
        </div>
      )}

      {cases.length > 1 && !busy && (
        <div className="td-history">
          <span className="nav-label">Riwayat Pelacakan Tersimpan</span>
          <div className="td-history-pills">
            {cases.map((c) => (
              <div key={c.id} className={`td-case-pill ${activeCase?.id === c.id ? 'active' : ''}`}>
                <button type="button" onClick={() => setActiveCase(c)}>
                  {c.platform} · {(c.checked_steps || []).length}/{c.plan?.steps?.length || 0} selesai
                </button>
                <button
                  type="button"
                  className="td-pill-del"
                  title="Hapus riwayat ini"
                  onClick={() => deleteCase(c.id)}
                >
                  ×
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {plan && !busy && (
        <div className="td-results">
          {/* Ringkasan Pipeline & Kebijakan */}
          <section className="card td-summary">
            <div className="td-telemetry">
              <span className="badge">
                Tahap 1: Penjelajahan web ({plan.pipeline?.step1_ms ?? 0} ms)
              </span>
              <span className="badge">
                Tahap 2: Pemetaan terstruktur ({plan.pipeline?.step2_ms ?? 0} ms)
              </span>
              <span className="status-pill accent">
                Diverifikasi {new Date(plan.pipeline?.verified_at || activeCase.created_at).toLocaleString('id-ID')}
              </span>
            </div>

            <div className="td-policy-grid">
              <div>
                <span className="layer-num">{plan.platform_summary.platform}</span>
                <h2>{plan.platform_summary.policy_name}</h2>
                <p className="sub">{plan.platform_summary.key_rule}</p>
              </div>
              <div className="td-sla-box">
                <span>Estimasi Penanganan</span>
                <strong>{plan.platform_summary.estimated_sla}</strong>
              </div>
            </div>
          </section>

          {/* Interactive Step-by-Step Takedown Tracker */}
          <section className="card">
            <div className="td-tracker-head">
              <div>
                <span className="layer-num">Pelacak Progres Interaktif</span>
                <h3>Langkah Takedown &amp; Pelaporan Layanan Publik</h3>
              </div>
              <div className="td-progress-meta">
                <strong>{doneSteps}/{totalSteps} langkah ({progressPct}%)</strong>
                <div className="score-bar td-bar" aria-hidden="true">
                  <div className="score-fill" style={{ width: `${progressPct}%` }} />
                </div>
              </div>
            </div>

            <div className="td-step-list">
              {plan.steps.map((st) => {
                const checked = (activeCase.checked_steps || []).includes(st.order)
                return (
                  <div key={st.order} className={`td-step ${checked ? 'checked' : ''}`}>
                    <input
                      type="checkbox"
                      id={`step-${st.order}`}
                      checked={checked}
                      onChange={() => toggleStep(st.order)}
                    />
                    <div className="td-step-body">
                      <div className="td-step-top">
                        <span className="tag">{st.phase}</span>
                        <label htmlFor={`step-${st.order}`} className="td-step-title">
                          {st.order}. {st.title}
                        </label>
                      </div>
                      <p>{st.instruction}</p>
                      {st.target_url && st.target_url.startsWith('http') && (
                        <a
                          href={st.target_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="td-ext-link"
                        >
                          Buka tautan resmi →
                        </a>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          </section>

          {/* Kanal Resmi: Platform + Layanan Publik RI + Proteksi Hash */}
          <section>
            <h2 className="section-title">Kanal Pelaporan Aktif yang Ditemukan</h2>
            <div className="grid2">
              {plan.official_channels.map((ch, idx) => (
                <article key={idx} className="card td-channel">
                  <div>
                    <div className="td-channel-top">
                      <span className={`status-pill ${ch.category === 'publik_ri' ? 'good' : 'accent'}`}>
                        {CATEGORY_LABEL[ch.category] || ch.category}
                      </span>
                      <small>{ch.status_note}</small>
                    </div>
                    <h3>{ch.name}</h3>
                    <p>{ch.purpose}</p>
                  </div>
                  {ch.url && ch.url.startsWith('http') && (
                    <a
                      href={ch.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="ghost sm td-channel-btn"
                    >
                      Kunjungi Kanal Resmi →
                    </a>
                  )}
                </article>
              ))}
            </div>
          </section>

          {/* Syarat Bukti & Panduan Akun Pelaku */}
          <div className="grid2">
            <section className="card">
              <span className="layer-num">Kesiapan Berkas</span>
              <h3>Syarat Bukti Pelaporan</h3>
              <div className="finding-list">
                {plan.evidence_requirements.map((req, idx) => (
                  <div key={idx} className="td-req-row">
                    <div>
                      <span className={`tag ${req.mandatory ? 'tinggi' : ''}`}>
                        {req.mandatory ? 'Wajib' : 'Pendukung'}
                      </span>{' '}
                      <strong>{req.item}</strong>
                    </div>
                    <small>{req.tip}</small>
                  </div>
                ))}
              </div>
            </section>

            <section className="card">
              <span className="layer-num">Identifikasi Akun &amp; Sumber Terbuka</span>
              <h3>Panduan Pelacakan Akun Pelaku</h3>
              <p className="td-intel-text">
                <strong>Catatan pemeriksaan:</strong> {plan.account_intel.handle_note}
              </p>
              <p className="td-intel-text">
                <strong>Cara mengunci ID permanen:</strong> {plan.account_intel.permanent_id_guide}
              </p>
              <p className="note" style={{ margin: 0 }}>
                {plan.account_intel.disclaimer}
              </p>
            </section>
          </div>

          {/* Kutipan Sumber Web */}
          {plan.sources?.length > 0 && (
            <section className="card td-sources">
              <h3>Referensi Halaman Resmi yang Ditelusuri</h3>
              <ul>
                {plan.sources.map((s, idx) => (
                  <li key={idx}>
                    {s.url?.startsWith('http') ? (
                      <a href={s.url} target="_blank" rel="noopener noreferrer">
                        {s.title || s.url}
                      </a>
                    ) : (
                      <span>{s.title}</span>
                    )}
                    {s.url && <code>{s.url}</code>}
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      )}
    </>
  )
}
