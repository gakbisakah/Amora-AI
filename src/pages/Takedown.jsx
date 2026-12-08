import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ExternalLink,
  Clock,
  CheckCircle2,
  AlertTriangle,
  ShieldCheck,
  Trash2,
} from 'lucide-react'
import config from '../../config.json'
import { useAuth } from '../lib/auth.jsx'
import {
  CASE_STATUSES,
  validateStatusTransition,
  listEvidence,
  listTakedownCases,
  saveTakedownCase,
  patchTakedownCase,
  removeTakedownCase,
} from '../lib/store.js'

const PLATFORMS = [
  {
    name: 'Instagram / Facebook (Meta)',
    reportUrl: 'https://help.instagram.com/1769410010008691',
    policy: 'Kebijakan Konten Intim Tanpa Persetujuan (NCII) & Pemerasan Seksual Meta',
  },
  {
    name: 'TikTok',
    reportUrl: 'https://www.tiktok.com/safety/id-id/',
    policy: 'Panduan Komunitas & Pelaporan Pelecehan/Konten Intim TikTok',
  },
  {
    name: 'X (Twitter)',
    reportUrl: 'https://help.x.com/en/forms/safety-and-sensitive-content/private-information',
    policy: 'Kebijakan Media Non-Konsensual & Informasi Pribadi X',
  },
  {
    name: 'Telegram',
    reportUrl: 'https://telegram.org/faq#q-there-39s-illegal-content-on-telegram-how-do-i-take-it-down',
    policy: 'Prosedur Pelaporan Konten Melanggar Hukum Telegram (abuse@telegram.org)',
  },
  {
    name: 'WhatsApp',
    reportUrl: 'https://faq.whatsapp.com/1142481766359885',
    policy: 'Pelaporan Akun & Pesan Ancaman WhatsApp',
  },
  {
    name: 'Google Search / Drive',
    reportUrl: 'https://support.google.com/websearch/troubleshooter/3111061',
    policy: 'Penghapusan Konten Pribadi / Intim Non-Konsensual Google',
  },
  {
    name: 'Situs Web / Hosting Asing',
    reportUrl: config.publicChannels.komdigi,
    policy: 'Pelaporan Pemutusan Akses melalui Aduan Konten Komdigi RI',
  },
]

const INCIDENTS = [
  'Penyebaran konten intim tanpa izin (NCII)',
  'Pemerasan seksual elektronik (Sextortion)',
  'Rekayasa wajah / Deepfake seksual',
  'Doxxing & ancaman penyebaran identitas',
]

const STATUS_LABELS = {
  disusun: 'DISUSUN',
  dilapor: 'DILAPOR',
  ditanggapi: 'DITANGGAPI',
  selesai: 'SELESAI',
  dieskalasi: 'DIEKSKALASI',
}

const PROVENANCE_LABELS = {
  user_entered: 'Dicatat Pengguna',
  institution_confirmed: 'Dikonfirmasi Lembaga',
}

function buildDeterministicPlan(platformObj, incidentType) {
  return {
    policy_name: platformObj.policy,
    platform_report_url: platformObj.reportUrl,
    steps: [
      {
        order: 1,
        phase: 'Persiapan Bukti',
        title: 'Segel bukti di Brankas Bukti sebelum melapor',
        instruction:
          'Pastikan tangkapan layar ancaman, URL konten, dan URL profil permanen sudah dihitung SHA-256 dan diunduh Laporan PDF-nya.',
        target_url: '',
      },
      {
        order: 2,
        phase: 'Proteksi Hash',
        title: 'Pertimbangkan pendaftaran hash di StopNCII.org',
        instruction:
          'StopNCII membuat hash langsung di perangkat Anda tanpa mengunggah berkas asli untuk membantu memblokir unggahan ulang pada platform mitra.',
        target_url: config.publicChannels.stopNcii,
      },
      {
        order: 3,
        phase: 'Pelaporan Platform',
        title: `Ajukan laporan konten di ${platformObj.name}`,
        instruction: `Gunakan tautan resmi platform untuk melaporkan kategori "${incidentType}" dan simpan nomor tiket/email konfirmasi.`,
        target_url: platformObj.reportUrl,
      },
      {
        order: 4,
        phase: 'Kanal Resmi RI',
        title: 'Ajukan aduan pemutusan akses ke Komdigi atau hubungi SAPA 129',
        instruction:
          'Lampirkan tautan konten, tangkapan layar, dan Laporan PDF Pra-Forensik Amora AI saat melapor ke portal resmi pemerintah.',
        target_url: config.publicChannels.komdigi,
      },
    ],
    official_channels: [
      {
        name: `Pusat Pelaporan ${platformObj.name}`,
        url: platformObj.reportUrl,
        purpose: 'Pelaporan penghapusan konten langsung di tingkat platform.',
      },
      {
        name: 'Aduan Konten Komdigi RI',
        url: config.publicChannels.komdigi,
        purpose: 'Portal resmi pemerintah RI untuk permohonan pemutusan akses konten melanggar hukum.',
      },
      {
        name: 'SAPA 129 — KemenPPPA / UPTD PPA',
        url: config.publicChannels.sapa129,
        purpose: 'Pendampingan korban KBGO, konseling, dan rujukan layanan hukum gratis.',
      },
      {
        name: 'Patroli Siber Polri',
        url: config.publicChannels.patroliSiber,
        purpose: 'Informasi pelaporan tindak pidana siber resmi Kepolisian RI.',
      },
      {
        name: 'StopNCII.org',
        url: config.publicChannels.stopNcii,
        purpose: 'Pencegahan penyebaran konten intim berbasis hash lokal perangkat.',
      },
    ],
  }
}

export default function Takedown() {
  const { role } = useAuth()
  const [platformName, setPlatformName] = useState(PLATFORMS[0].name)
  const [incidentType, setIncidentType] = useState(INCIDENTS[0])
  const [incidentNote, setIncidentNote] = useState('')
  const [reminderHours, setReminderHours] = useState(48)

  const [evidence, setEvidence] = useState([])
  const [cases, setCases] = useState([])
  const [activeCase, setActiveCase] = useState(null)
  const [escalationNote, setEscalationNote] = useState('')
  const [confirmDeleteId, setConfirmDeleteId] = useState(null)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')
  const [err, setErr] = useState('')

  const loadAll = async () => {
    const [ev, list] = await Promise.all([listEvidence(), listTakedownCases()])
    setEvidence(ev)
    setCases(list)
    setActiveCase((prev) => {
      if (!list.length) return null
      if (!prev) return list[0]
      return list.find((c) => c.id === prev.id) || list[0]
    })
  }

  useEffect(() => {
    loadAll()
  }, [])

  useEffect(() => {
    setEscalationNote(activeCase?.plan?.escalation_notes || '')
  }, [activeCase?.id])

  const handleCreateTracker = async (e) => {
    e.preventDefault()
    setErr('')
    setMsg('')
    setBusy(true)
    try {
      const platformObj = PLATFORMS.find((p) => p.name === platformName) || PLATFORMS[0]
      const plan = buildDeterministicPlan(platformObj, incidentType)
      const saved = await saveTakedownCase({
        platform: platformObj.name,
        incident_type: incidentType,
        plan,
        checked_steps: [],
        status: 'disusun',
        status_provenance: 'user_entered',
        sla_hours: Math.min(336, Math.max(6, Number(reminderHours) || 48)),
        initial_note: incidentNote.trim() || 'Rencana pelaporan disusun secara mandiri oleh pengguna.',
      })
      setIncidentNote('')
      setMsg('Pelacak tindak lanjut takedown berhasil dibuat dengan status DISUSUN (Dicatat Pengguna).')
      await loadAll()
      setActiveCase(saved)
    } catch (x) {
      setErr(x.message || 'Gagal menyimpan catatan pelaporan.')
    } finally {
      setBusy(false)
    }
  }

  const updateCaseStatus = async (nextStatus) => {
    if (!activeCase) return
    setErr('')
    setMsg('')
    const check = validateStatusTransition(activeCase.status || 'disusun', nextStatus, role)
    if (!check.valid) {
      setErr(check.reason)
      return
    }
    const prevTimeline = Array.isArray(activeCase.plan?.timeline) ? activeCase.plan.timeline : []
    const nextPlan = {
      ...(activeCase.plan || {}),
      status_provenance: check.provenance,
      timeline: [
        ...prevTimeline,
        {
          at: new Date().toISOString(),
          status: nextStatus,
          provenance: check.provenance,
          note:
            check.provenance === 'institution_confirmed'
              ? `Status ${STATUS_LABELS[nextStatus]} dicatat oleh ${role}.`
              : `Status ${STATUS_LABELS[nextStatus]} dicatat oleh pengguna.`,
        },
      ],
    }
    const updatedCase = { ...activeCase, status: nextStatus, plan: nextPlan }
    setActiveCase(updatedCase)
    setCases((cs) => cs.map((c) => (c.id === activeCase.id ? updatedCase : c)))
    await patchTakedownCase(activeCase.id, { status: nextStatus, plan: nextPlan })
    setMsg(`Status diperbarui ke ${STATUS_LABELS[nextStatus]} (${PROVENANCE_LABELS[check.provenance]}).`)
  }

  const updateTicketRef = async (ticketRef) => {
    if (!activeCase) return
    const updatedCase = { ...activeCase, ticket_ref: ticketRef }
    setActiveCase(updatedCase)
    setCases((cs) => cs.map((c) => (c.id === activeCase.id ? updatedCase : c)))
    await patchTakedownCase(activeCase.id, { ticket_ref: ticketRef })
  }

  const saveEscalationNote = async () => {
    if (!activeCase) return
    const nextPlan = { ...(activeCase.plan || {}), escalation_notes: escalationNote.trim() }
    const updatedCase = { ...activeCase, plan: nextPlan }
    setActiveCase(updatedCase)
    setCases((cs) => cs.map((c) => (c.id === activeCase.id ? updatedCase : c)))
    await patchTakedownCase(activeCase.id, { plan: nextPlan })
    setMsg('Catatan eskalasi & tindak lanjut disimpan.')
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

  const confirmDelete = async () => {
    if (!confirmDeleteId) return
    await removeTakedownCase(confirmDeleteId)
    setConfirmDeleteId(null)
    setMsg('Catatan pelacakan takedown dihapus.')
    await loadAll()
  }

  const plan = activeCase?.plan
  const totalSteps = plan?.steps?.length || 0
  const doneSteps = (activeCase?.checked_steps || []).length
  const progressPct = totalSteps ? Math.round((doneSteps / totalSteps) * 100) : 0
  const provenance = plan?.status_provenance || 'user_entered'
  const reminderDue = activeCase?.sla_due_at ? new Date(activeCase.sla_due_at) : null
  const reminderPassed =
    reminderDue !== null && reminderDue.getTime() < Date.now() && activeCase?.status !== 'selesai'

  return (
    <>
      <div className="page-head">
        <div>
          <span className="kicker">Pelaporan &amp; Tindak Lanjut Terstruktur</span>
          <h1>Takedown &amp; Pelaporan</h1>
          <p className="sub">
            Susun persiapan pelaporan penghapusan konten, catat nomor tiket, dan pantau linimasa tindak lanjut secara mandiri. Amora AI tidak terhubung langsung dengan sistem kepolisian, pemerintah, atau platform.
          </p>
        </div>
      </div>

      {err && <p className="err" role="alert">{err}</p>}
      {msg && <p className="ok" role="status">{msg}</p>}

      {/* LANGKAH 1 & 2 — DETAIL INSIDEN & PLATFORM TUJUAN */}
      <form className="card panel-form" onSubmit={handleCreateTracker}>
        <div className="card-head-row">
          <div>
            <span className="layer-num">Langkah 1 &amp; 2 — Detail Insiden &amp; Tujuan Pelaporan</span>
            <h2>Buat Catatan Pelaporan Baru</h2>
          </div>
          <Link to="/app/brankas" className="btn-secondary sm">
            Brankas: {evidence.length} Bukti
          </Link>
        </div>

        <div className="grid3">
          <label>
            1. Kategori Insiden KBGO
            <select value={incidentType} onChange={(e) => setIncidentType(e.target.value)}>
              {INCIDENTS.map((inc) => (
                <option key={inc} value={inc}>{inc}</option>
              ))}
            </select>
          </label>

          <label>
            2. Platform Tujuan Pelaporan
            <select value={platformName} onChange={(e) => setPlatformName(e.target.value)}>
              {PLATFORMS.map((p) => (
                <option key={p.name} value={p.name}>{p.name}</option>
              ))}
            </select>
          </label>

          <label>
            Pengingat Tindak Lanjut Pribadi (jam)
            <input
              type="number"
              min={6}
              max={336}
              value={reminderHours}
              onChange={(e) => setReminderHours(e.target.value)}
            />
          </label>
        </div>

        <label>
          Catatan Singkat Awal (opsional — hanya disimpan untuk catatan Anda)
          <input
            value={incidentNote}
            onChange={(e) => setIncidentNote(e.target.value)}
            placeholder="Contoh: Konten diunggah pada akun publik, tautan telah disimpan di Brankas."
          />
        </label>

        <div className="form-actions-between">
          <small className="sub">
            Pengingat waktu bersifat pribadi untuk membantu Anda mengecek ulang laporan, bukan jaminan waktu respons hukum dari platform atau instansi.
          </small>
          <button type="submit" className="btn-primary" disabled={busy}>
            {busy ? 'Menyimpan…' : 'Buat Daftar Periksa & Pelacak'}
          </button>
        </div>
      </form>

      {/* RIWAYAT KASUS TAKEDOWN */}
      {cases.length > 0 && (
        <section style={{ marginTop: '1.5rem' }}>
          <span className="detail-label">Daftar Catatan Pelaporan ({cases.length})</span>
          <div className="td-history-pills" style={{ marginTop: '0.5rem' }}>
            {cases.map((c) => (
              <div key={c.id} className={`td-case-pill ${activeCase?.id === c.id ? 'active' : ''}`}>
                <button type="button" onClick={() => setActiveCase(c)}>
                  {c.platform} · {STATUS_LABELS[c.status || 'disusun']}
                </button>
                <button
                  type="button"
                  className="td-pill-del"
                  title="Hapus catatan ini"
                  aria-label={`Hapus catatan ${c.platform}`}
                  onClick={() => setConfirmDeleteId(c.id)}
                >
                  <Trash2 size={13} aria-hidden="true" />
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {activeCase && plan && (
        <div className="td-results" style={{ marginTop: '1.25rem' }}>
          {/* LANGKAH 3 — PERSIAPAN LAPORAN & CHECKLIST */}
          <section className="card">
            <div className="card-head-row">
              <div>
                <span className="layer-num">Langkah 3 — Persiapan Laporan &amp; Daftar Periksa</span>
                <h3>{plan.policy_name || activeCase.platform}</h3>
                <p className="sub">{activeCase.incident_type}</p>
              </div>
              <span className="status-pill info">
                {doneSteps}/{totalSteps} langkah ({progressPct}%)
              </span>
            </div>

            <div className="progress-track" aria-hidden="true" style={{ margin: '0.75rem 0 1rem' }}>
              <div className="progress-fill" style={{ width: `${progressPct}%` }} />
            </div>

            <div className="list">
              {(plan.steps || []).map((st) => {
                const checked = (activeCase.checked_steps || []).includes(st.order)
                return (
                  <div key={st.order} className={`check-card ${checked ? 'checked' : ''}`}>
                    <input
                      type="checkbox"
                      id={`td-step-${st.order}`}
                      checked={checked}
                      onChange={() => toggleStep(st.order)}
                    />
                    <div style={{ flex: 1 }}>
                      <div className="check-card-top">
                        <span className="meta-chip">{st.phase}</span>
                        <label htmlFor={`td-step-${st.order}`} style={{ fontWeight: 600, cursor: 'pointer' }}>
                          {st.order}. {st.title}
                        </label>
                      </div>
                      <p className="sub" style={{ margin: '0.25rem 0 0' }}>{st.instruction}</p>
                      {st.target_url && st.target_url.startsWith('https://') && (
                        <a
                          href={st.target_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="ext-link"
                        >
                          Buka tautan resmi <ExternalLink size={13} aria-hidden="true" />
                        </a>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          </section>

          {/* LANGKAH 4 — LINIMASA TINDAK LANJUT & SUMBER STATUS */}
          <section className="card" style={{ marginTop: '1rem' }}>
            <div className="card-head-row">
              <div>
                <span className="layer-num">Langkah 4 — Linimasa &amp; Status Tindak Lanjut</span>
                <h3>Status: {STATUS_LABELS[activeCase.status || 'disusun']}</h3>
              </div>
              <span className={`status-pill ${provenance === 'institution_confirmed' ? 'good' : 'info'}`}>
                <ShieldCheck size={14} aria-hidden="true" />
                Sumber: {PROVENANCE_LABELS[provenance]}
              </span>
            </div>

            <div className="notice-info" style={{ margin: '0.75rem 0' }}>
              <Clock size={16} aria-hidden="true" className="notice-icon" />
              <div>
                <strong>
                  {reminderPassed
                    ? 'Pengingat Tindak Lanjut Pribadi Telah Lewat'
                    : 'Pengingat Tindak Lanjut Pribadi'}
                </strong>
                <p>
                  Target cek ulang pribadi: <strong>{reminderDue ? reminderDue.toLocaleString('id-ID') : '-'}</strong>.
                  Pengingat ini hanya alat bantu pribadi — bukan jaminan tenggat respons resmi dari platform atau instansi pemerintah.
                </p>
              </div>
            </div>

            <div style={{ marginTop: '0.75rem' }}>
              <span className="detail-label">Alur Status: DISUSUN → DILAPOR → DITANGGAPI → SELESAI / DIEKSKALASI</span>
              <div className="btns" style={{ marginTop: '0.5rem' }}>
                {CASE_STATUSES.map((st) => {
                  const isCurrent = (activeCase.status || 'disusun') === st
                  const validation = validateStatusTransition(activeCase.status || 'disusun', st, role)
                  return (
                    <button
                      key={st}
                      type="button"
                      className={isCurrent ? 'btn-primary sm' : 'btn-secondary sm'}
                      disabled={!isCurrent && !validation.valid}
                      title={!validation.valid ? validation.reason : `Ubah ke ${STATUS_LABELS[st]}`}
                      onClick={() => updateCaseStatus(st)}
                    >
                      {isCurrent && <CheckCircle2 size={14} aria-hidden="true" />}
                      {STATUS_LABELS[st]}
                    </button>
                  )
                })}
              </div>
              <small className="sub" style={{ display: 'block', marginTop: '0.4rem' }}>
                {role === 'korban'
                  ? 'Sebagai Pelapor/Korban, Anda dapat mencatat status DISUSUN, DILAPOR, dan DIEKSKALASI (Dicatat Pengguna). Status DITANGGAPI dan SELESAI memerlukan konfirmasi Pendamping/Petugas terverifikasi agar tidak rancu dengan konfirmasi lembaga resmi.'
                  : 'Sebagai Pendamping terverifikasi, Anda dapat mencatat pembaruan konfirmasi lembaga sesuai progres pendampingan.'}
              </small>
            </div>

            <div className="grid2" style={{ marginTop: '1rem' }}>
              <label>
                Nomor Tiket / Referensi Laporan (opsional)
                <input
                  value={activeCase.ticket_ref || ''}
                  onChange={(e) => updateTicketRef(e.target.value)}
                  placeholder="Contoh: KOMDIGI-2026-XXXX atau ID Tiket Platform"
                />
              </label>
              <label>
                Catatan Eskalasi &amp; Tindak Lanjut Pribadi
                <div className="hash-copy-row">
                  <input
                    value={escalationNote}
                    onChange={(e) => setEscalationNote(e.target.value)}
                    placeholder="Catat hasil tindak lanjut atau rencana eskalasi…"
                  />
                  <button type="button" className="btn-secondary sm" onClick={saveEscalationNote}>
                    Simpan
                  </button>
                </div>
              </label>
            </div>

            {Array.isArray(plan.timeline) && plan.timeline.length > 0 && (
              <div style={{ marginTop: '1rem' }}>
                <span className="detail-label">Riwayat Perubahan Status</span>
                <ul className="timeline-list">
                  {plan.timeline.map((ev, idx) => (
                    <li key={idx}>
                      <strong>{STATUS_LABELS[ev.status] || ev.status}</strong>{' '}
                      <span className="meta-chip">{PROVENANCE_LABELS[ev.provenance] || 'Dicatat Pengguna'}</span>
                      <span className="sub"> · {new Date(ev.at).toLocaleString('id-ID')}</span>
                      {ev.note && <div className="sub">{ev.note}</div>}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>

          {/* KANAL PELAPORAN RESMI */}
          <section style={{ marginTop: '1.25rem' }}>
            <h2>Tautan Kanal Pelaporan Resmi</h2>
            <div className="grid2">
              {(plan.official_channels || []).map((ch, idx) => (
                <article key={idx} className="card">
                  <h3>{ch.name}</h3>
                  <p className="sub">{ch.purpose}</p>
                  {ch.url && ch.url.startsWith('https://') && (
                    <a href={ch.url} target="_blank" rel="noopener noreferrer" className="ext-link">
                      Kunjungi Situs Resmi <ExternalLink size={13} aria-hidden="true" />
                    </a>
                  )}
                </article>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* Dialog Konfirmasi Hapus */}
      {confirmDeleteId && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="del-td-title">
          <div className="modal-card">
            <div className="modal-head">
              <AlertTriangle size={20} className="text-danger" aria-hidden="true" />
              <h3 id="del-td-title">Hapus Catatan Pelaporan?</h3>
            </div>
            <p>Catatan pelacakan takedown dan riwayat linimasa untuk kasus ini akan dihapus dari daftar Anda.</p>
            <div className="modal-actions">
              <button type="button" className="btn-secondary" onClick={() => setConfirmDeleteId(null)}>
                Batal
              </button>
              <button type="button" className="btn-danger" onClick={confirmDelete}>
                Ya, Hapus Catatan
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
