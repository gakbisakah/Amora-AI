import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import config from '../../config.json'
import { runAI } from '../lib/ai.js'
import {
  CASE_STATUSES,
  listEvidence,
  listTakedownCases,
  saveTakedownCase,
  patchTakedownCase,
  removeTakedownCase,
  subscribeEvidence,
  subscribeTakedownCases,
} from '../lib/store.js'
import { submitOptInStat } from '../lib/transparency.js'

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

const STATUS_LABELS = {
  disusun: 'Disusun',
  dilapor: 'Dilapor',
  ditanggapi: 'Ditanggapi',
  selesai: 'Selesai',
  dieskalasi: 'Dieskalasi',
}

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
  const [slaHours, setSlaHours] = useState(48)
  const [optInTransparency, setOptInTransparency] = useState(false)

  const [evidence, setEvidence] = useState([])
  const [cases, setCases] = useState([])
  const [activeCase, setActiveCase] = useState(null)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')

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

  const anchoredCount = evidence.filter((e) => e.ots).length

  const startHunt = async (e) => {
    e.preventDefault()
    setBusy(true)
    setMsg('')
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
        status: 'disusun',
        sla_hours: Number(slaHours) || 48,
      })
      if (optInTransparency) {
        await submitOptInStat({ platform, incident_type: incidentType, status: 'disusun' })
      }
      const updated = await listTakedownCases()
      setCases(updated)
      setActiveCase(saved)
    } finally {
      setBusy(false)
    }
  }

  const updateCaseStatus = async (nextStatus) => {
    if (!activeCase) return
    const updatedCase = { ...activeCase, status: nextStatus }
    setActiveCase(updatedCase)
    setCases((cs) => cs.map((c) => (c.id === activeCase.id ? updatedCase : c)))
    await patchTakedownCase(activeCase.id, { status: nextStatus })
    setMsg(`Status kasus diperbarui menjadi "${STATUS_LABELS[nextStatus]}".`)
  }

  const updateTicketRef = async (ticketRef) => {
    if (!activeCase) return
    const updatedCase = { ...activeCase, ticket_ref: ticketRef }
    setActiveCase(updatedCase)
    setCases((cs) => cs.map((c) => (c.id === activeCase.id ? updatedCase : c)))
    await patchTakedownCase(activeCase.id, { ticket_ref: ticketRef })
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

  const slaDue = activeCase?.sla_due_at ? new Date(activeCase.sla_due_at) : null
  const slaRemainingHours = slaDue ? Math.round((slaDue.getTime() - Date.now()) / 3600000) : null
  const slaOverdue =
    slaDue !== null &&
    slaDue.getTime() < Date.now() &&
    activeCase?.status !== 'selesai'

  return (
    <>
      <div className="page-head">
        <span className="kicker">Pelacak Status Kasus, SLA &amp; Kanal Resmi (SDG 16)</span>
        <h1>Jalur Takedown &amp; SLA</h1>
        <p className="sub">
          Susun langkah takedown resmi, pantau status kasus (disusun → dilapor → ditanggapi → selesai/dieskalasi), tenggat SLA, pengingat, serta tautan eskalasi ke kanal publik RI.
        </p>
      </div>

      {msg && <p className="ok" role="status">{msg}</p>}

      <form className="card panel-form td-form" onSubmit={startHunt}>
        <div className="td-vault-bar">
          <div>
            <strong>Kesiapan Brankas Pra-Forensik:</strong>{' '}
            <span>{evidence.length} berkas ber-hash SHA-256 ({anchoredCount} tersegel OpenTimestamps)</span>
          </div>
          <Link to="/app/brankas" className="btn-soft sm">
            {evidence.length ? 'Kelola Brankas' : 'Amankan bukti dulu'}
          </Link>
        </div>

        <div className="grid3 td-inputs">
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

          <label>
            Target Tenggat SLA (jam)
            <input
              type="number"
              min={6}
              max={336}
              value={slaHours}
              onChange={(e) => setSlaHours(e.target.value)}
            />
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
              placeholder="Contoh: tautan disebar di grup terbuka"
            />
          </label>
        </div>

        <label className="td-step" style={{ cursor: 'pointer' }}>
          <input
            type="checkbox"
            checked={optInTransparency}
            onChange={(e) => setOptInTransparency(e.target.checked)}
          />
          <span>
            <strong>Opt-in Statistik Anonim Transparansi:</strong> Izinkan kategori platform &amp; status (tanpa data pribadi) dihitung dalam agregat publik (hanya tampil jika ≥5 kasus).
          </span>
        </label>

        <div className="td-submit-row">
          <small className="sub">Privasi terjaga: PII otomatis disamarkan sebelum diproses.</small>
          <button className="btn lg" disabled={busy}>
            {busy ? 'Menyusun Rencana…' : 'Susun Rencana & Pelacak SLA'}
          </button>
        </div>
      </form>

      {cases.length > 0 && !busy && (
        <div className="td-history">
          <span className="nav-label">Riwayat Kasus Takedown ({cases.length})</span>
          <div className="td-history-pills">
            {cases.map((c) => (
              <div key={c.id} className={`td-case-pill ${activeCase?.id === c.id ? 'active' : ''}`}>
                <button type="button" onClick={() => setActiveCase(c)}>
                  {c.platform} · {STATUS_LABELS[c.status || 'disusun']} · {(c.checked_steps || []).length}/{c.plan?.steps?.length || 0}
                </button>
                <button
                  type="button"
                  className="td-pill-del"
                  title="Hapus kasus ini"
                  onClick={() => deleteCase(c.id)}
                >
                  ×
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {activeCase && plan && !busy && (
        <div className="td-results">
          {/* Pelacak Status Kasus & Pengingat SLA */}
          <section className={`card ${slaOverdue ? 'verify-card bad' : ''}`}>
            <div className="item-head" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
              <div>
                <span className="layer-num">Pelacak Status &amp; Tenggat SLA</span>
                <h3>Status Saat Ini: {STATUS_LABELS[activeCase.status || 'disusun']}</h3>
              </div>
              <span className={`ai-pill ${plan.ai_label === 'SIMULASI' ? 'sim' : 'ai'}`}>
                {plan.ai_label || (plan.demo ? 'SIMULASI' : 'AI')}
              </span>
            </div>

            {slaOverdue ? (
              <div className="alert" role="alert" style={{ margin: '0.75rem 0' }}>
                <strong>Pengingat SLA Terlewati!</strong> Tenggat respons ({slaDue.toLocaleString('id-ID')}) telah lewat.
                Disarankan segera mengubah status ke <strong>Dieskalasi</strong> dan menghubungi kanal resmi di bawah.
              </div>
            ) : (
              slaDue && (
                <p className="sub">
                  Tenggat SLA: <strong>{slaDue.toLocaleString('id-ID')}</strong>{' '}
                  ({slaRemainingHours >= 0 ? `sisa ±${slaRemainingHours} jam` : 'lewat tenggat'})
                </p>
              )
            )}

            <div className="btns" style={{ marginTop: '0.75rem', flexWrap: 'wrap' }}>
              {CASE_STATUSES.map((st) => (
                <button
                  key={st}
                  type="button"
                  className={activeCase.status === st ? 'btn sm' : 'ghost sm'}
                  onClick={() => updateCaseStatus(st)}
                >
                  {STATUS_LABELS[st]}
                </button>
              ))}
            </div>

            <div className="grid2" style={{ marginTop: '1rem' }}>
              <label>
                Nomor Tiket Laporan Platform / Instansi
                <input
                  value={activeCase.ticket_ref || ''}
                  onChange={(e) => updateTicketRef(e.target.value)}
                  placeholder="Contoh: IG-982341 / KOMDIGI-2026-..."
                />
              </label>
              <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', gap: '0.4rem' }}>
                <span className="nav-label">Tautan Eskalasi Resmi</span>
                <div className="btns">
                  <a href={config.publicChannels.komdigi} target="_blank" rel="noopener noreferrer" className="ghost sm">
                    Aduan Komdigi →
                  </a>
                  <a href={config.publicChannels.sapa129} target="_blank" rel="noopener noreferrer" className="ghost sm">
                    SAPA 129 →
                  </a>
                  <a href={config.publicChannels.patroliSiber} target="_blank" rel="noopener noreferrer" className="ghost sm">
                    Patroli Siber Polri →
                  </a>
                </div>
              </div>
            </div>
          </section>

          {/* Interactive Step-by-Step Takedown Tracker */}
          <section className="card">
            <div className="td-tracker-head">
              <div>
                <span className="layer-num">Daftar Periksa Takedown</span>
                <h3>{plan.platform_summary.policy_name}</h3>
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
                        <a href={st.target_url} target="_blank" rel="noopener noreferrer" className="td-ext-link">
                          Buka tautan resmi →
                        </a>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          </section>

          <section>
            <h2 className="section-title">Kanal Pelaporan Resmi</h2>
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
                    <a href={ch.url} target="_blank" rel="noopener noreferrer" className="ghost sm td-channel-btn">
                      Kunjungi Kanal Resmi →
                    </a>
                  )}
                </article>
              ))}
            </div>
          </section>
        </div>
      )}
    </>
  )
}
