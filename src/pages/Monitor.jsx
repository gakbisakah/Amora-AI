import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Activity,
  ArrowDownUp,
  ArrowLeft,
  Clock,
  Cpu,
  Download,
  ExternalLink,
  Globe,
  KeyRound,
  Laptop,
  Lock,
  LogIn,
  LogOut,
  MapPin,
  Monitor as MonitorIcon,
  MousePointerClick,
  RefreshCw,
  Search,
  ShieldAlert,
  Smartphone,
  Tablet,
  Trash2,
  Users,
  Wifi,
} from 'lucide-react'
import '../monitor.css'
import {
  MONITOR_PASSCODE,
  MONITOR_UNLOCK_KEY,
  clearMonitorLogs,
  fetchMonitorSnapshot,
  subscribeMonitorRealtime,
  verifyMonitorPasscode,
} from '../lib/monitor.js'

function isSessionOnline(session, nowMs) {
  if (!session || session.status === 'offline') return false
  const last = new Date(session.last_seen_at || 0).getTime()
  return nowMs - last <= 65000
}

function formatTime(iso) {
  if (!iso) return '—'
  try {
    return new Date(iso).toLocaleTimeString('id-ID', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    })
  } catch {
    return iso
  }
}

function formatDateTime(iso) {
  if (!iso) return '—'
  try {
    return new Date(iso).toLocaleString('id-ID', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    })
  } catch {
    return iso
  }
}

function formatRelative(iso, nowMs) {
  if (!iso) return '—'
  const diffSec = Math.max(0, Math.floor((nowMs - new Date(iso).getTime()) / 1000))
  if (diffSec < 5) return 'Baru saja'
  if (diffSec < 60) return `${diffSec} dtk lalu`
  const min = Math.floor(diffSec / 60)
  if (min < 60) return `${min} mnt lalu`
  const hr = Math.floor(min / 60)
  return `${hr} jam lalu`
}

function AccountBadge({ type, role }) {
  if (type === 'demo') {
    return <span className="mon-badge mon-badge-demo">Akun Demo{role ? ` · ${role}` : ''}</span>
  }
  if (type === 'registered') {
    return <span className="mon-badge mon-badge-registered">Akun Terdaftar{role ? ` · ${role}` : ''}</span>
  }
  if (type === 'guest') {
    return <span className="mon-badge mon-badge-guest">Mode Tamu{role ? ` · ${role}` : ''}</span>
  }
  return <span className="mon-badge mon-badge-visitor">Pengunjung</span>
}

function EventTypeBadge({ type }) {
  const map = {
    login: { label: 'Login', cls: 'mon-badge-registered' },
    login_failed: { label: 'Login Gagal', cls: 'mon-badge-danger' },
    logout: { label: 'Logout', cls: 'mon-badge-demo' },
    register: { label: 'Daftar Akun', cls: 'mon-badge-info' },
    page_view: { label: 'Akses Halaman', cls: 'mon-badge-info' },
    scroll: { label: 'Scroll', cls: 'mon-badge-guest' },
    feature_use: { label: 'Fitur Digunakan', cls: 'mon-badge-registered' },
    session_end: { label: 'Sesi Tutup', cls: 'mon-badge-visitor' },
  }
  const item = map[type] || { label: type || 'Aktivitas', cls: 'mon-badge-visitor' }
  return <span className={`mon-badge ${item.cls}`}>{item.label}</span>
}

function DeviceIcon({ type }) {
  if (type === 'Mobile') return <Smartphone size={14} aria-hidden="true" />
  if (type === 'Tablet') return <Tablet size={14} aria-hidden="true" />
  return <Laptop size={14} aria-hidden="true" />
}

function PasscodeGate({ onUnlock }) {
  const [code, setCode] = useState('')
  const [error, setError] = useState('')
  const [shake, setShake] = useState(false)
  const inputRef = useRef(null)

  const tryUnlock = useCallback(
    (candidate) => {
      const clean = String(candidate || '').trim()
      if (verifyMonitorPasscode(clean)) {
        setError('')
        onUnlock(clean)
      } else {
        setError('Kode akses salah. Masukkan kode 4 digit yang benar.')
        setShake(true)
        setCode('')
        setTimeout(() => setShake(false), 400)
      }
    },
    [onUnlock]
  )

  const handleDigit = (digit) => {
    setError('')
    const next = (code + digit).slice(0, 4)
    setCode(next)
    if (next.length === 4) {
      setTimeout(() => tryUnlock(next), 90)
    }
  }

  const handleInputChange = (e) => {
    setError('')
    const digits = e.target.value.replace(/\D/g, '').slice(0, 4)
    setCode(digits)
    if (digits.length === 4) {
      setTimeout(() => tryUnlock(digits), 90)
    }
  }

  const handleSubmit = (e) => {
    e.preventDefault()
    tryUnlock(code)
  }

  return (
    <div className="mon-gate">
      <div className={`mon-gate-card ${shake ? 'is-shake' : ''}`}>
        <div className="mon-gate-icon" aria-hidden="true">
          <Lock size={26} />
        </div>
        <h1>Amora Live Monitor</h1>
        <p className="mon-gate-sub">Halaman pemantauan khusus. Masukkan kode akses untuk membuka.</p>

        <div className="mon-pin-dots" aria-hidden="true">
          {[0, 1, 2, 3].map((idx) => (
            <div key={idx} className={`mon-pin-box ${code.length > idx ? 'is-filled' : ''}`}>
              {code[idx] ? '•' : ''}
            </div>
          ))}
        </div>

        <form onSubmit={handleSubmit}>
          <input
            ref={inputRef}
            type="password"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={4}
            value={code}
            onChange={handleInputChange}
            placeholder="Kode 4 digit"
            aria-label="Kode akses monitor"
            className="mon-pin-input"
            autoFocus
          />

          {error && (
            <p className="mon-gate-err" role="alert">
              {error}
            </p>
          )}

          <div className="mon-keypad" role="group" aria-label="Keypad kode akses">
            {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((n) => (
              <button key={n} type="button" className="mon-key" onClick={() => handleDigit(n)}>
                {n}
              </button>
            ))}
            <button type="button" className="mon-key mon-key-muted" onClick={() => setCode('')}>
              Hapus
            </button>
            <button type="button" className="mon-key" onClick={() => handleDigit('0')}>
              0
            </button>
            <button
              type="button"
              className="mon-key mon-key-muted"
              onClick={() => setCode((c) => c.slice(0, -1))}
            >
              ⌫
            </button>
          </div>

          <button type="submit" className="mon-unlock-btn">
            <KeyRound size={16} aria-hidden="true" />
            <span>Buka Halaman Monitor</span>
          </button>
        </form>

        <Link to="/" className="mon-gate-back">
          <ArrowLeft size={14} aria-hidden="true" />
          <span>Kembali ke Beranda</span>
        </Link>
      </div>
    </div>
  )
}

export default function Monitor() {
  const [unlocked, setUnlocked] = useState(() => {
    try {
      return sessionStorage.getItem(MONITOR_UNLOCK_KEY) === '1'
    } catch {
      return false
    }
  })
  const [sessions, setSessions] = useState([])
  const [events, setEvents] = useState([])
  const [source, setSource] = useState('realtime')
  const [lastSync, setLastSync] = useState(null)
  const [loading, setLoading] = useState(false)
  const [tab, setTab] = useState('sessions')
  const [search, setSearch] = useState('')
  const [eventFilter, setEventFilter] = useState('all')
  const [nowMs, setNowMs] = useState(() => Date.now())

  const handleUnlock = useCallback(() => {
    try {
      sessionStorage.setItem(MONITOR_UNLOCK_KEY, '1')
    } catch {}
    setUnlocked(true)
  }, [])

  const handleMonitorLogout = useCallback(() => {
    try {
      sessionStorage.removeItem(MONITOR_UNLOCK_KEY)
    } catch {}
    setUnlocked(false)
    setSessions([])
    setEvents([])
  }, [])

  const refreshData = useCallback(async () => {
    setLoading(true)
    try {
      const snap = await fetchMonitorSnapshot(MONITOR_PASSCODE)
      setSessions(snap.sessions)
      setEvents(snap.events)
      setSource(snap.source)
      setLastSync(new Date().toISOString())
    } catch (err) {
      if (err.message === 'UNAUTHORIZED') {
        handleMonitorLogout()
      }
    } finally {
      setLoading(false)
    }
  }, [handleMonitorLogout])

  // Subscribe realtime + polling cadangan tiap 5 detik
  useEffect(() => {
    if (!unlocked) return
    refreshData()

    const unsub = subscribeMonitorRealtime((msg) => {
      if (msg?.type === 'clear') {
        setSessions([])
        setEvents([])
        setLastSync(new Date().toISOString())
        return
      }
      if (msg?.type === 'storage_sync') {
        refreshData()
        return
      }
      if (msg?.session) {
        setSessions((prev) => {
          const next = [...prev]
          const idx = next.findIndex((s) => s.session_id === msg.session.session_id)
          if (idx >= 0) next[idx] = { ...next[idx], ...msg.session }
          else next.unshift(msg.session)
          return next.sort(
            (a, b) => new Date(b.last_seen_at || 0).getTime() - new Date(a.last_seen_at || 0).getTime()
          )
        })
      }
      if (msg?.event) {
        setEvents((prev) => {
          if (prev.some((e) => e.id === msg.event.id)) return prev
          return [msg.event, ...prev].slice(0, 400)
        })
      }
      setLastSync(new Date().toISOString())
    })

    const poll = setInterval(() => {
      refreshData()
    }, 5000)

    const clock = setInterval(() => {
      setNowMs(Date.now())
    }, 3000)

    return () => {
      unsub()
      clearInterval(poll)
      clearInterval(clock)
    }
  }, [unlocked, refreshData])

  const handleClear = async () => {
    if (!window.confirm('Bersihkan seluruh log monitor yang tersimpan?')) return
    await clearMonitorLogs(MONITOR_PASSCODE)
    setSessions([])
    setEvents([])
  }

  const handleExport = () => {
    const blob = new Blob(
      [JSON.stringify({ exportedAt: new Date().toISOString(), sessions, events }, null, 2)],
      { type: 'application/json' }
    )
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `amora-monitor-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}.json`
    a.click()
    URL.revokeObjectURL(url)
  }

  const q = search.trim().toLowerCase()

  const filteredSessions = useMemo(() => {
    if (!q) return sessions
    return sessions.filter((s) => {
      const hay = [
        s.user_name,
        s.user_email,
        s.user_role,
        s.account_type,
        s.current_path,
        s.current_feature,
        s.ip_address,
        s.device?.deviceName,
        s.device?.os,
        s.device?.browser,
        s.location?.label,
        s.location?.city,
        s.location?.isp,
        ...(s.features_used || []),
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
      return hay.includes(q)
    })
  }, [sessions, q])

  const loginEvents = useMemo(() => {
    const list = events.filter((e) =>
      ['login', 'login_failed', 'logout', 'register'].includes(e.event_type)
    )
    if (!q) return list
    return list.filter((e) =>
      [e.user_email, e.user_name, e.user_role, e.account_type, e.label, e.device_name, e.location_label, e.ip_address]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(q)
    )
  }, [events, q])

  const filteredEvents = useMemo(() => {
    return events.filter((e) => {
      if (eventFilter !== 'all' && e.event_type !== eventFilter) return false
      if (!q) return true
      return [
        e.event_type,
        e.path,
        e.feature_name,
        e.label,
        e.user_email,
        e.user_name,
        e.account_type,
        e.device_name,
        e.os,
        e.browser,
        e.location_label,
        e.ip_address,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(q)
    })
  }, [events, eventFilter, q])

  const stats = useMemo(() => {
    const onlineCount = sessions.filter((s) => isSessionOnline(s, nowMs)).length
    const uniqueVisitors = new Set(sessions.map((s) => s.visitor_id)).size
    const demoLogins = events.filter((e) => e.event_type === 'login' && e.account_type === 'demo').length
    const regLogins = events.filter((e) => e.event_type === 'login' && e.account_type === 'registered').length
    const guestLogins = events.filter((e) => e.event_type === 'login' && e.account_type === 'guest').length
    const scrollEvents = events.filter((e) => e.event_type === 'scroll')
    const avgScroll =
      sessions.length > 0
        ? Math.round(sessions.reduce((acc, s) => acc + (Number(s.max_scroll_percent) || 0), 0) / sessions.length)
        : 0
    const featureUses = events.filter((e) => e.event_type === 'feature_use' || e.event_type === 'page_view').length

    // Top features
    const featureCounts = new Map()
    for (const e of events) {
      if (e.feature_name && ['page_view', 'feature_use', 'scroll'].includes(e.event_type)) {
        featureCounts.set(e.feature_name, (featureCounts.get(e.feature_name) || 0) + 1)
      }
    }
    const topFeatures = Array.from(featureCounts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10)

    // Device breakdown
    const deviceCounts = new Map()
    for (const s of sessions) {
      const name = s.device?.deviceName || 'Tidak Diketahui'
      deviceCounts.set(name, (deviceCounts.get(name) || 0) + 1)
    }
    const topDevices = Array.from(deviceCounts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8)

    // Location breakdown
    const locCounts = new Map()
    for (const s of sessions) {
      const label = s.location?.label || 'Lokasi Tidak Diketahui'
      locCounts.set(label, (locCounts.get(label) || 0) + 1)
    }
    const topLocations = Array.from(locCounts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8)

    // Scroll by page
    const scrollByPage = new Map()
    for (const e of scrollEvents) {
      const key = e.feature_name || e.path || '/'
      const prev = scrollByPage.get(key) || { sum: 0, count: 0, max: 0 }
      const pct = Number(e.scroll_percent) || 0
      scrollByPage.set(key, {
        sum: prev.sum + pct,
        count: prev.count + 1,
        max: Math.max(prev.max, pct),
      })
    }
    const scrollStats = Array.from(scrollByPage.entries())
      .map(([name, v]) => ({ name, avg: Math.round(v.sum / v.count), max: v.max, count: v.count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 8)

    return {
      onlineCount,
      uniqueVisitors,
      totalLogins: demoLogins + regLogins + guestLogins,
      demoLogins,
      regLogins,
      guestLogins,
      scrollCount: scrollEvents.length,
      avgScroll,
      featureUses,
      topFeatures,
      topDevices,
      topLocations,
      scrollStats,
    }
  }, [sessions, events, nowMs])

  if (!unlocked) {
    return <PasscodeGate onUnlock={handleUnlock} />
  }

  return (
    <div className="mon-shell">
      <header className="mon-topbar">
        <div className="mon-brand">
          <div className="mon-brand-icon" aria-hidden="true">
            <MonitorIcon size={20} />
          </div>
          <div>
            <h1>
              <span>Amora Live Monitor</span>
              <span className="mon-live-pill">
                <span className="mon-live-dot" aria-hidden="true" />
                LIVE
              </span>
            </h1>
            <p>
              Sumber: {source} · Sinkron terakhir: {lastSync ? formatTime(lastSync) : 'Menghubungkan…'}
            </p>
          </div>
        </div>

        <div className="mon-top-actions">
          <button type="button" className="mon-btn" onClick={refreshData} disabled={loading}>
            <RefreshCw size={14} aria-hidden="true" />
            <span>{loading ? 'Memuat…' : 'Muat Ulang'}</span>
          </button>
          <button type="button" className="mon-btn" onClick={handleExport}>
            <Download size={14} aria-hidden="true" />
            <span>Ekspor JSON</span>
          </button>
          <button type="button" className="mon-btn mon-btn-danger" onClick={handleClear}>
            <Trash2 size={14} aria-hidden="true" />
            <span>Bersihkan Log</span>
          </button>
          <button type="button" className="mon-btn mon-btn-logout" onClick={handleMonitorLogout}>
            <LogOut size={15} aria-hidden="true" />
            <span>Log Out</span>
          </button>
        </div>
      </header>

      <main className="mon-main">
        {/* KPI Cards */}
        <section className="mon-kpi-grid" aria-label="Ringkasan pemantauan realtime">
          <div className="mon-kpi">
            <div className="mon-kpi-head">
              <span>Sedang Online</span>
              <Activity size={16} color="#4ade80" aria-hidden="true" />
            </div>
            <div className="mon-kpi-val">{stats.onlineCount}</div>
            <div className="mon-kpi-sub">Aktif dalam 60 detik terakhir</div>
          </div>

          <div className="mon-kpi">
            <div className="mon-kpi-head">
              <span>Total Akses / Sesi</span>
              <Users size={16} color="#38bdf8" aria-hidden="true" />
            </div>
            <div className="mon-kpi-val">{sessions.length}</div>
            <div className="mon-kpi-sub">{stats.uniqueVisitors} pengunjung unik</div>
          </div>

          <div className="mon-kpi">
            <div className="mon-kpi-head">
              <span>Total Login Akun</span>
              <LogIn size={16} color="#fbbf24" aria-hidden="true" />
            </div>
            <div className="mon-kpi-val">{stats.totalLogins}</div>
            <div className="mon-kpi-sub">
              Demo: {stats.demoLogins} · Terdaftar: {stats.regLogins} · Tamu: {stats.guestLogins}
            </div>
          </div>

          <div className="mon-kpi">
            <div className="mon-kpi-head">
              <span>Aktivitas Scroll</span>
              <ArrowDownUp size={16} color="#a78bfa" aria-hidden="true" />
            </div>
            <div className="mon-kpi-val">{stats.avgScroll}%</div>
            <div className="mon-kpi-sub">Rata-rata kedalaman · {stats.scrollCount} log scroll</div>
          </div>

          <div className="mon-kpi">
            <div className="mon-kpi-head">
              <span>Interaksi & Fitur</span>
              <MousePointerClick size={16} color="#2dd4bf" aria-hidden="true" />
            </div>
            <div className="mon-kpi-val">{stats.featureUses}</div>
            <div className="mon-kpi-sub">Total {events.length} aktivitas tercatat</div>
          </div>
        </section>

        {/* Controls */}
        <div className="mon-controls">
          <div className="mon-tabs" role="tablist" aria-label="Kategori data monitor">
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'sessions'}
              className={`mon-tab ${tab === 'sessions' ? 'active' : ''}`}
              onClick={() => setTab('sessions')}
            >
              <Users size={14} aria-hidden="true" />
              <span>Pengunjung & Sesi</span>
              <span className="mon-tab-count">{filteredSessions.length}</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'logins'}
              className={`mon-tab ${tab === 'logins' ? 'active' : ''}`}
              onClick={() => setTab('logins')}
            >
              <LogIn size={14} aria-hidden="true" />
              <span>Riwayat Login</span>
              <span className="mon-tab-count">{loginEvents.length}</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'stream'}
              className={`mon-tab ${tab === 'stream' ? 'active' : ''}`}
              onClick={() => setTab('stream')}
            >
              <Activity size={14} aria-hidden="true" />
              <span>Stream Realtime</span>
              <span className="mon-tab-count">{filteredEvents.length}</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'analytics'}
              className={`mon-tab ${tab === 'analytics' ? 'active' : ''}`}
              onClick={() => setTab('analytics')}
            >
              <Globe size={14} aria-hidden="true" />
              <span>Fitur, Scroll & Lokasi</span>
            </button>
          </div>

          <div className="mon-search-wrap">
            <Search size={15} className="mon-search-icon" aria-hidden="true" />
            <input
              type="search"
              className="mon-search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari email, perangkat, kota, IP, fitur…"
              aria-label="Cari data monitor"
            />
          </div>
        </div>

        {/* TAB 1: SESSIONS */}
        {tab === 'sessions' && (
          <section className="mon-panel">
            <div className="mon-panel-head">
              <h2>Siapa Saja yang Mengakses Project Ini (Realtime)</h2>
              <span className="mon-mono" style={{ color: '#94a3b8' }}>
                {stats.onlineCount} online · {filteredSessions.length} sesi ditampilkan
              </span>
            </div>

            {filteredSessions.length === 0 ? (
              <div className="mon-empty">
                Belum ada sesi pengunjung tercatat. Buka halaman lain di tab baru untuk melihat data masuk secara realtime.
              </div>
            ) : (
              <div className="mon-session-list">
                {filteredSessions.map((s) => {
                  const online = isSessionOnline(s, nowMs)
                  const loc = s.location || {}
                  const dev = s.device || {}
                  const hasCoords = Number.isFinite(loc.lat) && Number.isFinite(loc.lng)
                  return (
                    <article key={s.session_id} className="mon-session-item">
                      <div className="mon-session-top">
                        <div className="mon-user-block">
                          <span
                            className={`mon-status-dot ${online ? 'online' : s.status === 'idle' ? 'idle' : 'offline'}`}
                            title={online ? 'Online sekarang' : 'Offline'}
                          />
                          <span className="mon-user-name">
                            {s.user_name || 'Pengunjung Anonim'}
                          </span>
                          {s.user_email && <span className="mon-user-email">{s.user_email}</span>}
                          <AccountBadge type={s.account_type} role={s.user_role} />
                          {s.login_method && (
                            <span className="mon-badge mon-badge-info">via {s.login_method}</span>
                          )}
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 12, fontSize: 12, color: '#94a3b8' }}>
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                            <Clock size={13} aria-hidden="true" />
                            {formatRelative(s.last_seen_at, nowMs)}
                          </span>
                          <span className="mon-mono">ID: {String(s.session_id).slice(-8)}</span>
                        </div>
                      </div>

                      <div className="mon-meta-grid">
                        {/* Lokasi Akurat */}
                        <div className="mon-meta-box">
                          <div className="mon-meta-label">
                            <MapPin size={12} aria-hidden="true" />
                            <span>Lokasi Akurat & Jaringan</span>
                          </div>
                          <div className="mon-meta-val">{loc.label || 'Lokasi Tidak Diketahui'}</div>
                          <div className="mon-meta-sub">
                            IP: <span className="mon-mono">{s.ip_address || loc.ip || '—'}</span>
                            {loc.postal ? ` · Kode Pos ${loc.postal}` : ''}
                          </div>
                          <div className="mon-meta-sub">
                            ISP: {loc.isp || loc.org || '—'}
                            {loc.asn ? ` (${loc.asn})` : ''}
                          </div>
                          <div className="mon-meta-sub">
                            Zona Waktu: {loc.timezone || dev.timezone || '—'}
                            {loc.source ? ` · Sumber: ${loc.source}` : ''}
                            {loc.accuracy ? ` (±${loc.accuracy}m)` : ''}
                          </div>
                          {hasCoords && (
                            <a
                              href={`https://www.google.com/maps?q=${loc.lat},${loc.lng}`}
                              target="_blank"
                              rel="noreferrer"
                              className="mon-map-link"
                            >
                              <span>
                                {Number(loc.lat).toFixed(4)}, {Number(loc.lng).toFixed(4)} · Buka Peta
                              </span>
                              <ExternalLink size={11} aria-hidden="true" />
                            </a>
                          )}
                        </div>

                        {/* Nama Perangkat */}
                        <div className="mon-meta-box">
                          <div className="mon-meta-label">
                            <DeviceIcon type={dev.deviceType} />
                            <span>Perangkat & Sistem</span>
                          </div>
                          <div className="mon-meta-val">
                            {dev.deviceName || 'Perangkat Tidak Dikenal'} ({dev.deviceType || 'Desktop'})
                          </div>
                          <div className="mon-meta-sub">
                            OS: {dev.os || '—'} · Browser: {dev.browser || '—'}
                          </div>
                          <div className="mon-meta-sub">
                            Layar: {dev.screen || '—'} · Viewport: {dev.viewport || '—'}
                            {dev.dpr ? ` (${dev.dpr}x)` : ''}
                          </div>
                          <div className="mon-meta-sub" style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                            {dev.cores && (
                              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                                <Cpu size={11} aria-hidden="true" /> {dev.cores} Core
                              </span>
                            )}
                            {dev.memoryGb && <span>RAM ~{dev.memoryGb} GB</span>}
                            {dev.connection && (
                              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                                <Wifi size={11} aria-hidden="true" /> {dev.connection}
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Halaman & Aktivitas */}
                        <div className="mon-meta-box">
                          <div className="mon-meta-label">
                            <Globe size={12} aria-hidden="true" />
                            <span>Halaman & Kunjungan</span>
                          </div>
                          <div className="mon-meta-val">{s.current_feature || 'Landing Page'}</div>
                          <div className="mon-meta-sub mon-mono">{s.current_path || '/'}</div>
                          <div className="mon-meta-sub">
                            Halaman Masuk: <span className="mon-mono">{s.entry_path || '/'}</span>
                          </div>
                          <div className="mon-meta-sub">
                            Referrer: {s.referrer || 'Direct'} · {s.pageview_count || 1} pageview · {s.event_count || 1} event
                          </div>
                        </div>

                        {/* Scroll Depth */}
                        <div className="mon-meta-box">
                          <div className="mon-meta-label">
                            <ArrowDownUp size={12} aria-hidden="true" />
                            <span>Kedalaman Scroll</span>
                          </div>
                          <div className="mon-meta-val">{s.max_scroll_percent || 0}% maksimum</div>
                          <div className="mon-scroll-bar" aria-hidden="true">
                            <div
                              className="mon-scroll-fill"
                              style={{ width: `${Math.min(100, s.max_scroll_percent || 0)}%` }}
                            />
                          </div>
                          <div className="mon-meta-sub">
                            Total interaksi scroll: {s.scroll_count || 0}×
                          </div>
                          <div className="mon-meta-sub">
                            Mulai: {formatDateTime(s.started_at)}
                          </div>
                        </div>
                      </div>

                      {Array.isArray(s.features_used) && s.features_used.length > 0 && (
                        <div className="mon-chips" aria-label="Fitur yang digunakan">
                          {s.features_used.map((feat) => (
                            <span key={feat} className="mon-chip">
                              {feat}
                            </span>
                          ))}
                        </div>
                      )}
                    </article>
                  )
                })}
              </div>
            )}
          </section>
        )}

        {/* TAB 2: LOGINS */}
        {tab === 'logins' && (
          <section className="mon-panel">
            <div className="mon-panel-head">
              <h2>Catatan Login Akun Demo, Akun Terdaftar, Tamu & Logout</h2>
            </div>

            {loginEvents.length === 0 ? (
              <div className="mon-empty">Belum ada aktivitas login atau pendaftaran yang tercatat.</div>
            ) : (
              <div className="mon-table-wrap">
                <table className="mon-table">
                  <thead>
                    <tr>
                      <th>Waktu</th>
                      <th>Status</th>
                      <th>Tipe Akun</th>
                      <th>Pengguna / Email</th>
                      <th>Perangkat</th>
                      <th>Lokasi & IP</th>
                      <th>Detail</th>
                    </tr>
                  </thead>
                  <tbody>
                    {loginEvents.map((e) => (
                      <tr key={e.id}>
                        <td className="mon-mono" style={{ whiteSpace: 'nowrap' }}>
                          {formatDateTime(e.created_at)}
                        </td>
                        <td>
                          <EventTypeBadge type={e.event_type} />
                        </td>
                        <td>
                          <AccountBadge type={e.account_type} role={e.user_role} />
                        </td>
                        <td>
                          <div style={{ fontWeight: 600 }}>{e.user_name || '—'}</div>
                          <div className="mon-mono" style={{ color: '#94a3b8' }}>
                            {e.user_email || '—'}
                          </div>
                        </td>
                        <td>
                          <div>{e.device_name || '—'}</div>
                          <div style={{ fontSize: 11.5, color: '#94a3b8' }}>
                            {[e.os, e.browser].filter(Boolean).join(' · ') || '—'}
                          </div>
                        </td>
                        <td>
                          <div>{e.location_label || '—'}</div>
                          <div className="mon-mono" style={{ color: '#94a3b8' }}>
                            {e.ip_address || '—'}
                          </div>
                        </td>
                        <td>{e.label || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}

        {/* TAB 3: REALTIME STREAM */}
        {tab === 'stream' && (
          <section className="mon-panel">
            <div className="mon-panel-head">
              <h2>Stream Aktivitas Realtime (Akses, Login, Scroll & Fitur)</h2>
              <div className="mon-filter-pills" role="group" aria-label="Filter jenis aktivitas">
                {[
                  { id: 'all', label: 'Semua' },
                  { id: 'login', label: 'Login' },
                  { id: 'login_failed', label: 'Login Gagal' },
                  { id: 'page_view', label: 'Halaman' },
                  { id: 'scroll', label: 'Scroll' },
                  { id: 'feature_use', label: 'Fitur / Klik' },
                  { id: 'logout', label: 'Logout' },
                ].map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    className={`mon-pill ${eventFilter === f.id ? 'active' : ''}`}
                    onClick={() => setEventFilter(f.id)}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            {filteredEvents.length === 0 ? (
              <div className="mon-empty">Belum ada aktivitas sesuai filter.</div>
            ) : (
              <div className="mon-table-wrap">
                <table className="mon-table">
                  <thead>
                    <tr>
                      <th>Waktu</th>
                      <th>Jenis</th>
                      <th>Pengguna</th>
                      <th>Fitur / Aktivitas</th>
                      <th>Scroll</th>
                      <th>Perangkat</th>
                      <th>Lokasi & IP</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredEvents.map((e) => (
                      <tr key={e.id}>
                        <td className="mon-mono" style={{ whiteSpace: 'nowrap' }}>
                          {formatTime(e.created_at)}
                        </td>
                        <td>
                          <EventTypeBadge type={e.event_type} />
                        </td>
                        <td>
                          <div>{e.user_name || 'Pengunjung'}</div>
                          <div style={{ marginTop: 2 }}>
                            <AccountBadge type={e.account_type} role={e.user_role} />
                          </div>
                        </td>
                        <td>
                          <div style={{ fontWeight: 600 }}>{e.feature_name || '—'}</div>
                          <div style={{ fontSize: 12, color: '#cbd5e1' }}>{e.label || '—'}</div>
                          <div className="mon-mono" style={{ color: '#64748b' }}>
                            {e.path || '/'}
                          </div>
                        </td>
                        <td className="mon-mono">
                          {e.scroll_percent !== null && e.scroll_percent !== undefined
                            ? `${e.scroll_percent}%`
                            : '—'}
                        </td>
                        <td>
                          <div>{e.device_name || '—'}</div>
                          <div style={{ fontSize: 11.5, color: '#94a3b8' }}>
                            {[e.os, e.browser].filter(Boolean).join(' · ')}
                          </div>
                        </td>
                        <td>
                          <div>{e.location_label || '—'}</div>
                          <div className="mon-mono" style={{ color: '#94a3b8' }}>
                            {e.ip_address || '—'}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}

        {/* TAB 4: ANALYTICS */}
        {tab === 'analytics' && (
          <section className="mon-analytics-grid">
            <div className="mon-panel">
              <div className="mon-panel-head">
                <h2>Fitur Paling Banyak Digunakan</h2>
              </div>
              {stats.topFeatures.length === 0 ? (
                <div className="mon-empty">Belum ada data fitur.</div>
              ) : (
                <div className="mon-bar-list">
                  {stats.topFeatures.map(([name, count]) => {
                    const max = stats.topFeatures[0][1] || 1
                    return (
                      <div key={name} className="mon-bar-row">
                        <div className="mon-bar-meta">
                          <span>{name}</span>
                          <span className="mon-mono">{count}×</span>
                        </div>
                        <div className="mon-bar-track">
                          <div className="mon-bar-fill" style={{ width: `${Math.round((count / max) * 100)}%` }} />
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>

            <div className="mon-panel">
              <div className="mon-panel-head">
                <h2>Statistik Scroll per Halaman</h2>
              </div>
              {stats.scrollStats.length === 0 ? (
                <div className="mon-empty">Belum ada data scroll.</div>
              ) : (
                <div className="mon-bar-list">
                  {stats.scrollStats.map((item) => (
                    <div key={item.name} className="mon-bar-row">
                      <div className="mon-bar-meta">
                        <span>{item.name}</span>
                        <span className="mon-mono">
                          Rata-rata {item.avg}% · Maks {item.max}% ({item.count}×)
                        </span>
                      </div>
                      <div className="mon-bar-track">
                        <div className="mon-bar-fill" style={{ width: `${item.avg}%` }} />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="mon-panel">
              <div className="mon-panel-head">
                <h2>Distribusi Perangkat</h2>
              </div>
              {stats.topDevices.length === 0 ? (
                <div className="mon-empty">Belum ada data perangkat.</div>
              ) : (
                <div className="mon-bar-list">
                  {stats.topDevices.map(([name, count]) => {
                    const max = stats.topDevices[0][1] || 1
                    return (
                      <div key={name} className="mon-bar-row">
                        <div className="mon-bar-meta">
                          <span>{name}</span>
                          <span className="mon-mono">{count} sesi</span>
                        </div>
                        <div className="mon-bar-track">
                          <div className="mon-bar-fill" style={{ width: `${Math.round((count / max) * 100)}%` }} />
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>

            <div className="mon-panel">
              <div className="mon-panel-head">
                <h2>Distribusi Lokasi Pengunjung</h2>
              </div>
              {stats.topLocations.length === 0 ? (
                <div className="mon-empty">Belum ada data lokasi.</div>
              ) : (
                <div className="mon-bar-list">
                  {stats.topLocations.map(([name, count]) => {
                    const max = stats.topLocations[0][1] || 1
                    return (
                      <div key={name} className="mon-bar-row">
                        <div className="mon-bar-meta">
                          <span>{name}</span>
                          <span className="mon-mono">{count} sesi</span>
                        </div>
                        <div className="mon-bar-track">
                          <div className="mon-bar-fill" style={{ width: `${Math.round((count / max) * 100)}%` }} />
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
          </section>
        )}

        <footer style={{ marginTop: 22, display: 'flex', alignItems: 'center', gap: 8, fontSize: 12, color: '#64748b' }}>
          <ShieldAlert size={14} aria-hidden="true" />
          <span>
            Halaman /monitor hanya merekam telemetri akses, status login, interaksi fitur, perangkat, dan lokasi. Kata sandi & isi berkas bukti pribadi tidak pernah dicatat.
          </span>
        </footer>
      </main>
    </div>
  )
}
