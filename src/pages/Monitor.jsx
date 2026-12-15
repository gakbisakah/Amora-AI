import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Activity,
  AlertTriangle,
  ArrowDownUp,
  ArrowLeft,
  CheckCircle2,
  Clock,
  Cpu,
  Database,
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
  UserCheck,
  Users,
  Wifi,
  X,
} from 'lucide-react'
import '../monitor.css'
import {
  MONITOR_PASSCODE,
  MONITOR_UNLOCK_KEY,
  collectDeviceInfo,
  deleteMonitorEvent,
  deleteMonitorScope,
  deleteMonitorSession,
  fetchMonitorSnapshot,
  parseUserAgent,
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

function DeviceIcon({ type, size = 14 }) {
  if (type === 'Mobile') return <Smartphone size={size} aria-hidden="true" />
  if (type === 'Tablet') return <Tablet size={size} aria-hidden="true" />
  return <Laptop size={size} aria-hidden="true" />
}

function PasscodeGate({ onUnlock }) {
  const [code, setCode] = useState('')
  const [error, setError] = useState('')
  const [shake, setShake] = useState(false)
  const [deviceInfo, setDeviceInfo] = useState(() =>
    parseUserAgent(typeof navigator !== 'undefined' ? navigator.userAgent : '')
  )
  const inputRef = useRef(null)

  useEffect(() => {
    let active = true
    collectDeviceInfo().then((info) => {
      if (active && info) setDeviceInfo(info)
    })
    return () => {
      active = false
    }
  }, [])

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
    <div className="mon-gate-split">
      {/* SISI KIRI — Visual Animasi Keamanan PIN */}
      <aside className="mon-gate-left" aria-hidden="true">
        <div className="mon-gate-gridlines" />
        <div className="mon-orb mon-orb-1" />
        <div className="mon-orb mon-orb-2" />

        <div className="mon-vault-stage">
          <div className="mon-vault-ring mon-vault-ring-outer" />
          <div className="mon-vault-ring mon-vault-ring-mid" />
          <div className="mon-vault-ring mon-vault-ring-inner" />
          <div className="mon-vault-radar" />
          <div className={`mon-vault-core ${code.length > 0 ? 'is-progress' : ''} ${error ? 'is-error' : ''}`}>
            <DeviceIcon type={deviceInfo?.deviceType} size={44} />
          </div>
          <div className="mon-vault-dots">
            {[0, 1, 2, 3].map((idx) => (
              <span key={idx} className={`mon-vault-dot ${code.length > idx ? 'is-lit' : ''}`} />
            ))}
          </div>
        </div>
      </aside>

      {/* SISI KANAN — Panel Input PIN Minimalis */}
      <main className="mon-gate-right">
        <div className={`mon-gate-card ${shake ? 'is-shake' : ''}`}>
          <div className="mon-gate-icon" aria-hidden="true">
            <Lock size={24} />
          </div>
          <h1>PIN</h1>
          <div className="mon-pin-device-pill" title={deviceInfo?.deviceName || ''}>
            <DeviceIcon type={deviceInfo?.deviceType} size={13} />
            <span>
              {[deviceInfo?.deviceName, deviceInfo?.os, deviceInfo?.browser].filter(Boolean).join(' · ')}
            </span>
          </div>

          <div className="mon-pin-dots" aria-hidden="true">
            {[0, 1, 2, 3].map((idx) => (
              <div
                key={idx}
                className={`mon-pin-box ${code.length > idx ? 'is-filled' : ''} ${
                  code.length === idx ? 'is-active' : ''
                }`}
              >
                {code[idx] ? <span className="mon-pin-dot-pop">●</span> : ''}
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
              placeholder="••••"
              aria-label="Kode PIN monitor"
              className="mon-pin-input"
              autoFocus
            />

            {error && (
              <p className="mon-gate-err" role="alert">
                {error}
              </p>
            )}

            <div className="mon-keypad" role="group" aria-label="Keypad PIN">
              {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((n) => (
                <button key={n} type="button" className="mon-key" onClick={() => handleDigit(n)}>
                  {n}
                </button>
              ))}
              <button type="button" className="mon-key mon-key-muted" onClick={() => setCode('')}>
                C
              </button>
              <button type="button" className="mon-key" onClick={() => handleDigit('0')}>
                0
              </button>
              <button
                type="button"
                className="mon-key mon-key-muted"
                onClick={() => setCode((c) => c.slice(0, -1))}
                aria-label="Hapus satu digit"
              >
                ⌫
              </button>
            </div>

            <button type="submit" className="mon-unlock-btn">
              <KeyRound size={16} aria-hidden="true" />
              <span>Buka</span>
            </button>
          </form>

          <Link to="/" className="mon-gate-back">
            <ArrowLeft size={14} aria-hidden="true" />
            <span>Kembali</span>
          </Link>
        </div>
      </main>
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
  const [profiles, setProfiles] = useState([])
  const [dbReady, setDbReady] = useState(false)
  const [dbError, setDbError] = useState(null)
  const [deletingId, setDeletingId] = useState(null)
  const [confirmModal, setConfirmModal] = useState(null)
  const [toasts, setToasts] = useState([])
  const [source, setSource] = useState('database')

  const pushToast = useCallback((type, title, message) => {
    const id = `t-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`
    setToasts((prev) => [{ id, type, title, message }, ...prev].slice(0, 4))
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id))
    }, 3600)
  }, [])

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id))
  }, [])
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
    setProfiles([])
  }, [])

  const refreshData = useCallback(async () => {
    setLoading(true)
    try {
      const snap = await fetchMonitorSnapshot(MONITOR_PASSCODE)
      setSessions(snap.sessions)
      setEvents(snap.events)
      setProfiles(snap.profiles || [])
      setDbReady(Boolean(snap.dbReady))
      setDbError(snap.dbError || null)
      setSource(snap.source)
      setLastSync(new Date().toISOString())
    } catch (err) {
      if (err.message === 'UNAUTHORIZED') {
        handleMonitorLogout()
      } else {
        setDbReady(false)
        setDbError(err?.message || 'Gagal memuat data dari /api/monitor.')
      }
    } finally {
      setLoading(false)
    }
  }, [handleMonitorLogout])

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
      if (msg?.type === 'delete_session' && msg.sessionId) {
        setSessions((prev) => prev.filter((s) => s.session_id !== msg.sessionId))
        setEvents((prev) => prev.filter((e) => e.session_id !== msg.sessionId))
        setLastSync(new Date().toISOString())
        return
      }
      if (msg?.type === 'delete_event' && msg.eventId) {
        setEvents((prev) => prev.filter((e) => e.id !== msg.eventId))
        setLastSync(new Date().toISOString())
        return
      }
      if (msg?.type === 'db_sync') {
        refreshData()
        return
      }
      setLastSync(new Date().toISOString())
    })

    const poll = setInterval(() => {
      refreshData()
    }, 3000)

    const clock = setInterval(() => {
      setNowMs(Date.now())
    }, 3000)

    return () => {
      unsub()
      clearInterval(poll)
      clearInterval(clock)
    }
  }, [unlocked, refreshData])

  const executeDeleteSession = async (sessionId) => {
    setDeletingId(sessionId)
    try {
      await deleteMonitorSession(MONITOR_PASSCODE, sessionId)
      setSessions((prev) => prev.filter((s) => s.session_id !== sessionId))
      setEvents((prev) => prev.filter((e) => e.session_id !== sessionId))
      pushToast('success', 'Sesi Dihapus', 'Sesi pengunjung dan log aktivitasnya telah dihapus dari database.')
    } catch (err) {
      pushToast('error', 'Gagal Menghapus', err.message || 'Gagal menghapus sesi dari database.')
    } finally {
      setDeletingId(null)
      setConfirmModal(null)
    }
  }

  const handleDeleteSession = (sessionId) => {
    setConfirmModal({
      title: 'Hapus Sesi Pengunjung?',
      message: 'Sesi ini beserta seluruh riwayat aktivitas dan klik tombolnya akan dihapus permanen dari database.',
      confirmLabel: 'Ya, Hapus Sesi',
      onConfirm: () => executeDeleteSession(sessionId),
    })
  }

  const handleDeleteEvent = async (eventId) => {
    setDeletingId(eventId)
    try {
      await deleteMonitorEvent(MONITOR_PASSCODE, eventId)
      setEvents((prev) => prev.filter((e) => e.id !== eventId))
      pushToast('success', 'Log Dihapus', 'Satu baris aktivitas berhasil dihapus dari database.')
    } catch (err) {
      pushToast('error', 'Gagal Menghapus', err.message || 'Gagal menghapus log dari database.')
    } finally {
      setDeletingId(null)
    }
  }

  const executeDeleteScope = async (scope, successMsg) => {
    setDeletingId(`SCOPE_${scope}`)
    try {
      await deleteMonitorScope(MONITOR_PASSCODE, scope)
      await refreshData()
      pushToast('success', 'Berhasil Dihapus', successMsg)
    } catch (err) {
      pushToast('error', 'Gagal Menghapus', err.message || 'Gagal menghapus data di database.')
    } finally {
      setDeletingId(null)
      setConfirmModal(null)
    }
  }

  const handleDeleteScope = (scope, title, message, successMsg) => {
    setConfirmModal({
      title,
      message,
      confirmLabel: 'Ya, Hapus Semua',
      onConfirm: () => executeDeleteScope(scope, successMsg),
    })
  }

  const handleClear = () => {
    handleDeleteScope(
      'all',
      'Hapus Semua Data Monitor?',
      'Seluruh sesi pengunjung, riwayat login, stream realtime, dan analitik akan dihapus permanen dari database.',
      'Semua data monitor telah dibersihkan dari database.'
    )
  }

  const handleExport = () => {
    const blob = new Blob(
      [JSON.stringify({ exportedAt: new Date().toISOString(), sessions, events, profiles }, null, 2)],
      { type: 'application/json' }
    )
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `amora-monitor-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}.json`
    a.click()
    URL.revokeObjectURL(url)
    pushToast('info', 'Ekspor Berhasil', 'Berkas JSON data monitor berhasil diunduh.')
  }

  const q = search.trim().toLowerCase()

  const filteredSessions = useMemo(() => {
    if (!q) return sessions
    return sessions.filter((s) => {
      const hay = [
        s.user_name,
        s.profile?.name,
        s.user_email,
        s.user_role,
        s.profile?.role,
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

  const filteredProfiles = useMemo(() => {
    if (!q) return profiles
    return profiles.filter((p) =>
      [p.id, p.name, p.role].filter(Boolean).join(' ').toLowerCase().includes(q)
    )
  }, [profiles, q])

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

    const featureCounts = new Map()
    for (const e of events) {
      if (e.feature_name && ['page_view', 'feature_use', 'scroll'].includes(e.event_type)) {
        featureCounts.set(e.feature_name, (featureCounts.get(e.feature_name) || 0) + 1)
      }
    }
    const topFeatures = Array.from(featureCounts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10)

    const deviceCounts = new Map()
    for (const s of sessions) {
      const name = s.device?.deviceName || 'Tidak Diketahui'
      deviceCounts.set(name, (deviceCounts.get(name) || 0) + 1)
    }
    const topDevices = Array.from(deviceCounts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8)

    const locCounts = new Map()
    for (const s of sessions) {
      const label = s.location?.label || 'Lokasi Tidak Diketahui'
      locCounts.set(label, (locCounts.get(label) || 0) + 1)
    }
    const topLocations = Array.from(locCounts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8)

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

  const navItems = [
    { id: 'sessions', label: 'Pengunjung', fullLabel: 'Pengunjung & Sesi', Icon: Users, count: filteredSessions.length },
    { id: 'logins', label: 'Login', fullLabel: 'Riwayat Login', Icon: LogIn, count: loginEvents.length },
    { id: 'stream', label: 'Realtime', fullLabel: 'Stream Realtime', Icon: Activity, count: filteredEvents.length },
    { id: 'analytics', label: 'Analitik', fullLabel: 'Fitur, Scroll & Lokasi', Icon: Globe, count: null },
    { id: 'profiles', label: 'Profil DB', fullLabel: 'Relasi Profil DB', Icon: Database, count: filteredProfiles.length },
  ]

  return (
    <div className="mon-shell">
      <div className="mon-workspace">
        {/* SISI KIRI — Command Sidebar (Desktop) */}
        <aside className="mon-sidebar" aria-label="Navigasi monitor">
          <div>
            <div className="mon-side-brand">
              <div className="mon-brand-icon" aria-hidden="true">
                <MonitorIcon size={19} />
              </div>
              <div>
                <h1>
                  <span>Live Monitor</span>
                  <span className="mon-live-pill">
                    <span className="mon-live-dot" aria-hidden="true" />
                    LIVE
                  </span>
                </h1>
                <p>{dbReady ? 'DB Monitor + Relasi Aktif' : `Sumber: ${source}`}</p>
              </div>
            </div>

            <nav className="mon-side-nav" role="tablist" aria-label="Kategori data monitor">
              {navItems.map(({ id, fullLabel, Icon, count }) => (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={tab === id}
                  className={`mon-side-item ${tab === id ? 'active' : ''}`}
                  onClick={() => setTab(id)}
                >
                  <span className="mon-side-item-left">
                    <Icon size={15} aria-hidden="true" />
                    <span>{fullLabel}</span>
                  </span>
                  {count !== null && <span className="mon-tab-count">{count}</span>}
                </button>
              ))}
            </nav>

            <div className="mon-side-status">
              <div className="mon-side-status-row">
                <span>Status Online</span>
                <strong style={{ color: '#15803d' }}>{stats.onlineCount} aktif</strong>
              </div>
              <div className="mon-side-status-row">
                <span>Profil Terdaftar</span>
                <strong>{profiles.length} akun</strong>
              </div>
              <div className="mon-side-status-row">
                <span>Sinkron Terakhir</span>
                <strong className="mon-mono">{lastSync ? formatTime(lastSync) : '—'}</strong>
              </div>
            </div>
          </div>

          <div className="mon-side-actions">
            <button type="button" className="mon-btn" onClick={refreshData} disabled={loading}>
              <RefreshCw size={14} aria-hidden="true" />
              <span>{loading ? 'Menyinkronkan…' : 'Muat Ulang Data'}</span>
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
        </aside>

        {/* SISI KANAN — Workspace Utama */}
        <div className="mon-content">
          <header className="mon-topbar">
            {/* Header ringkas khusus Android/Mobile */}
            <div className="mon-topbar-mobile-brand">
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <div className="mon-brand-icon" style={{ width: 34, height: 34 }} aria-hidden="true">
                  <MonitorIcon size={17} />
                </div>
                <div>
                  <div style={{ fontWeight: 700, fontSize: 14.5, color: '#17324d', display: 'flex', alignItems: 'center', gap: 6 }}>
                    <span>Monitor</span>
                    <span className="mon-live-pill">
                      <span className="mon-live-dot" aria-hidden="true" />
                      LIVE
                    </span>
                  </div>
                  <div style={{ fontSize: 11, color: '#64748b' }}>
                    {stats.onlineCount} online · {lastSync ? formatTime(lastSync) : 'Menghubungkan…'}
                  </div>
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <button type="button" className="mon-btn" onClick={refreshData} disabled={loading} aria-label="Muat ulang">
                  <RefreshCw size={14} aria-hidden="true" />
                </button>
                <button type="button" className="mon-btn mon-btn-logout" onClick={handleMonitorLogout}>
                  <LogOut size={14} aria-hidden="true" />
                  <span>Log Out</span>
                </button>
              </div>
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

            <div className="mon-topbar-right">
              <span className={`mon-badge ${dbReady ? 'mon-badge-registered' : 'mon-badge-info'}`}>
                <Database size={11} aria-hidden="true" />
                <span>{dbReady ? 'Supabase DB Aktif' : 'Realtime Stream'}</span>
              </span>
              <button type="button" className="mon-btn mon-mobile-only" onClick={handleExport} aria-label="Ekspor JSON">
                <Download size={14} aria-hidden="true" />
              </button>
              <button type="button" className="mon-btn mon-btn-danger mon-mobile-only" onClick={handleClear} aria-label="Bersihkan log">
                <Trash2 size={14} aria-hidden="true" />
              </button>
            </div>
          </header>

          <main className="mon-main">
            {!dbReady && dbError && (
              <div className="mon-db-banner" role="alert">
                <Database size={16} aria-hidden="true" />
                <span>
                  Database monitor belum aktif ({dbError}). Jalankan migrasi <code className="mon-mono">supabase/migrations/202612150001_monitor_telemetry.sql</code> di Supabase agar penyimpanan realtime database aktif.
                </span>
              </div>
            )}

            {/* KPI Cards */}
            <section className="mon-kpi-grid" aria-label="Ringkasan pemantauan realtime">
              <div className="mon-kpi">
                <div className="mon-kpi-head">
                  <span>Sedang Online</span>
                  <Activity size={16} color="#4ade80" aria-hidden="true" />
                </div>
                <div className="mon-kpi-val">{stats.onlineCount}</div>
                <div className="mon-kpi-sub">Aktif 60 dtk terakhir</div>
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
                  <span>Total Login</span>
                  <LogIn size={16} color="#fbbf24" aria-hidden="true" />
                </div>
                <div className="mon-kpi-val">{stats.totalLogins}</div>
                <div className="mon-kpi-sub">
                  Demo {stats.demoLogins} · Akun {stats.regLogins} · Tamu {stats.guestLogins}
                </div>
              </div>

              <div className="mon-kpi">
                <div className="mon-kpi-head">
                  <span>Aktivitas Scroll</span>
                  <ArrowDownUp size={16} color="#a78bfa" aria-hidden="true" />
                </div>
                <div className="mon-kpi-val">{stats.avgScroll}%</div>
                <div className="mon-kpi-sub">{stats.scrollCount} log scroll</div>
              </div>

              <div className="mon-kpi">
                <div className="mon-kpi-head">
                  <span>Interaksi Fitur</span>
                  <MousePointerClick size={16} color="#2dd4bf" aria-hidden="true" />
                </div>
                <div className="mon-kpi-val">{stats.featureUses}</div>
                <div className="mon-kpi-sub">{events.length} total aktivitas</div>
              </div>
            </section>

            {/* TAB 1: SESSIONS */}
            {tab === 'sessions' && (
              <section className="mon-panel">
                <div className="mon-panel-head">
                  <h2>Pengunjung & Sesi Aktif</h2>
                  <div className="mon-panel-actions">
                    <span className="mon-mono" style={{ color: '#64748b' }}>
                      {stats.onlineCount} online · {filteredSessions.length} sesi
                    </span>
                    <button
                      type="button"
                      className="mon-del-icon-btn"
                      disabled={sessions.length === 0 || deletingId === 'SCOPE_all'}
                      onClick={() =>
                        handleDeleteScope(
                          'all',
                          'Hapus Semua Pengunjung & Sesi?',
                          'Seluruh data pengunjung, sesi aktif, dan log terkait akan dihapus permanen dari database.',
                          'Semua sesi pengunjung berhasil dihapus dari database.'
                        )
                      }
                    >
                      <Trash2 size={13} aria-hidden="true" />
                      <span>Hapus Semua</span>
                    </button>
                  </div>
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
                      const displayName = s.profile?.name || s.user_name || 'Pengunjung Anonim'
                      const displayRole = s.profile?.role || s.user_role
                      return (
                        <article key={s.session_id} className="mon-session-item">
                          <div className="mon-session-top">
                            <div className="mon-user-block">
                              <span
                                className={`mon-status-dot ${online ? 'online' : s.status === 'idle' ? 'idle' : 'offline'}`}
                                title={online ? 'Online sekarang' : 'Offline'}
                              />
                              <span className="mon-user-name">{displayName}</span>
                              {s.user_email && <span className="mon-user-email">{s.user_email}</span>}
                              <AccountBadge type={s.account_type} role={displayRole} />
                              {dev.deviceName && (
                                <span className="mon-badge mon-badge-info">
                                  <DeviceIcon type={dev.deviceType} size={11} />
                                  <span>{dev.deviceName}</span>
                                </span>
                              )}
                              {s.profile_id && (
                                <span className="mon-badge mon-badge-registered">
                                  <UserCheck size={11} aria-hidden="true" /> Relasi Profil
                                </span>
                              )}
                              {s.login_method && (
                                <span className="mon-badge mon-badge-info">via {s.login_method}</span>
                              )}
                            </div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 12, color: '#94a3b8' }}>
                              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                                <Clock size={13} aria-hidden="true" />
                                {formatRelative(s.last_seen_at, nowMs)}
                              </span>
                              <span className="mon-mono">#{String(s.session_id).slice(-6)}</span>
                              <button
                                type="button"
                                className="mon-del-icon-btn"
                                disabled={deletingId === s.session_id}
                                onClick={() => handleDeleteSession(s.session_id)}
                                title="Hapus sesi ini dari database"
                              >
                                <Trash2 size={12} aria-hidden="true" />
                                <span>Hapus</span>
                              </button>
                            </div>
                          </div>

                          <div className="mon-meta-grid">
                            <div className="mon-meta-box">
                              <div className="mon-meta-label">
                                <MapPin size={12} aria-hidden="true" />
                                <span>Lokasi Akurat & Jaringan</span>
                              </div>
                              <div className="mon-meta-val">{loc.label || 'Lokasi Tidak Diketahui'}</div>
                              <div className="mon-meta-sub">
                                IP: <span className="mon-mono">{s.ip_address || loc.ip || '—'}</span>
                                {loc.postal ? ` · ${loc.postal}` : ''}
                              </div>
                              <div className="mon-meta-sub">
                                ISP: {loc.isp || loc.org || '—'}
                                {loc.asn ? ` (${loc.asn})` : ''}
                              </div>
                              <div className="mon-meta-sub">
                                TZ: {loc.timezone || dev.timezone || '—'}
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
                                    {Number(loc.lat).toFixed(4)}, {Number(loc.lng).toFixed(4)} · Peta
                                  </span>
                                  <ExternalLink size={11} aria-hidden="true" />
                                </a>
                              )}
                            </div>

                            <div className="mon-meta-box">
                              <div className="mon-meta-label">
                                <DeviceIcon type={dev.deviceType} />
                                <span>Perangkat & Sistem</span>
                              </div>
                              <div className="mon-meta-val">
                                {dev.deviceName || 'Perangkat Tidak Dikenal'} ({dev.deviceType || 'Desktop'})
                              </div>
                              <div className="mon-meta-sub">
                                OS: {dev.os || '—'} · {dev.browser || '—'}
                              </div>
                              <div className="mon-meta-sub">
                                Layar: {dev.screen || '—'} · Viewport: {dev.viewport || '—'}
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

                            <div className="mon-meta-box">
                              <div className="mon-meta-label">
                                <Globe size={12} aria-hidden="true" />
                                <span>Halaman & Kunjungan</span>
                              </div>
                              <div className="mon-meta-val">{s.current_feature || 'Landing Page'}</div>
                              <div className="mon-meta-sub mon-mono">{s.current_path || '/'}</div>
                              <div className="mon-meta-sub">
                                Masuk: <span className="mon-mono">{s.entry_path || '/'}</span>
                              </div>
                              <div className="mon-meta-sub">
                                {s.pageview_count || 1} pageview · {s.event_count || 1} event
                              </div>
                            </div>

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
                              <div className="mon-meta-sub">Scroll: {s.scroll_count || 0}×</div>
                              <div className="mon-meta-sub">Mulai: {formatDateTime(s.started_at)}</div>
                            </div>
                          </div>

                          {(() => {
                            const sessionEvents = events
                              .filter((ev) => ev.session_id === s.session_id)
                              .slice(0, 20)
                            const featureList = Array.from(
                              new Set([
                                ...(Array.isArray(s.features_used) ? s.features_used : []),
                                ...sessionEvents.map((ev) => ev.feature_name).filter(Boolean),
                              ])
                            )
                            if (featureList.length === 0 && sessionEvents.length === 0) return null
                            return (
                              <div className="mon-features-box">
                                <div className="mon-features-title">
                                  {s.account_type !== 'visitor'
                                    ? 'Fitur & Aksi Tombol Setelah Login'
                                    : 'Fitur & Aksi yang Dilakukan'}
                                </div>
                                {featureList.length > 0 && (
                                  <div className="mon-chips" style={{ marginTop: 0 }} aria-label="Fitur yang digunakan">
                                    {featureList.map((feat) => (
                                      <span key={feat} className="mon-chip">
                                        {feat}
                                      </span>
                                    ))}
                                  </div>
                                )}
                                {sessionEvents.length > 0 && (
                                  <div className="mon-action-log" aria-label="Riwayat aksi sesi">
                                    {sessionEvents.map((ev) => (
                                      <div key={ev.id} className="mon-action-row">
                                        <div className="mon-action-left">
                                          <span className="mon-mono" style={{ color: '#64748b', flexShrink: 0 }}>
                                            {formatTime(ev.created_at)}
                                          </span>
                                          <EventTypeBadge type={ev.event_type} />
                                          <span className="mon-action-text">
                                            {ev.label || ev.feature_name || ev.path}
                                          </span>
                                        </div>
                                        <button
                                          type="button"
                                          className="mon-del-icon-btn"
                                          disabled={deletingId === ev.id}
                                          onClick={() => handleDeleteEvent(ev.id)}
                                          aria-label="Hapus aksi ini"
                                          title="Hapus aksi ini dari database"
                                        >
                                          <Trash2 size={11} aria-hidden="true" />
                                        </button>
                                      </div>
                                    ))}
                                  </div>
                                )}
                              </div>
                            )
                          })()}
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
                  <h2>Riwayat Login (Akun Demo, Terdaftar, Tamu & Logout)</h2>
                  <div className="mon-panel-actions">
                    <span className="mon-mono" style={{ color: '#64748b' }}>
                      {loginEvents.length} riwayat
                    </span>
                    <button
                      type="button"
                      className="mon-del-icon-btn"
                      disabled={loginEvents.length === 0 || deletingId === 'SCOPE_logins'}
                      onClick={() =>
                        handleDeleteScope(
                          'logins',
                          'Hapus Semua Riwayat Login?',
                          'Seluruh catatan login akun demo, akun terdaftar, tamu, dan logout akan dihapus dari database.',
                          'Semua riwayat login berhasil dihapus dari database.'
                        )
                      }
                    >
                      <Trash2 size={13} aria-hidden="true" />
                      <span>Hapus Semua</span>
                    </button>
                  </div>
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
                          <th>Aksi</th>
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
                            <td>
                              <button
                                type="button"
                                className="mon-del-icon-btn"
                                disabled={deletingId === e.id}
                                onClick={() => handleDeleteEvent(e.id)}
                                aria-label="Hapus log login ini"
                                title="Hapus dari database"
                              >
                                <Trash2 size={12} aria-hidden="true" />
                              </button>
                            </td>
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
                  <h2>Stream Aktivitas Realtime</h2>
                  <div className="mon-panel-actions">
                    <div className="mon-filter-pills" role="group" aria-label="Filter jenis aktivitas">
                      {[
                        { id: 'all', label: 'Semua' },
                        { id: 'login', label: 'Login' },
                        { id: 'login_failed', label: 'Gagal' },
                        { id: 'page_view', label: 'Halaman' },
                        { id: 'scroll', label: 'Scroll' },
                        { id: 'feature_use', label: 'Fitur' },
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
                    <button
                      type="button"
                      className="mon-del-icon-btn"
                      disabled={events.length === 0 || deletingId === 'SCOPE_events'}
                      onClick={() =>
                        handleDeleteScope(
                          'events',
                          'Hapus Semua Stream Realtime?',
                          'Seluruh log aktivitas pada Stream Realtime akan dihapus permanen dari database.',
                          'Semua log Stream Realtime berhasil dihapus dari database.'
                        )
                      }
                    >
                      <Trash2 size={13} aria-hidden="true" />
                      <span>Hapus Semua</span>
                    </button>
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
                          <th>Aksi</th>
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
                              <div style={{ fontSize: 12, color: '#334155' }}>{e.label || '—'}</div>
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
                            <td>
                              <button
                                type="button"
                                className="mon-del-icon-btn"
                                disabled={deletingId === e.id}
                                onClick={() => handleDeleteEvent(e.id)}
                                aria-label="Hapus aktivitas ini"
                                title="Hapus dari database"
                              >
                                <Trash2 size={12} aria-hidden="true" />
                              </button>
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
              <div>
                <div className="mon-analytics-toolbar">
                  <div style={{ fontWeight: 700, fontSize: 14.5, color: '#17324d' }}>
                    Analitik Fitur, Scroll, Perangkat & Lokasi
                  </div>
                  <button
                    type="button"
                    className="mon-del-icon-btn"
                    disabled={events.length === 0 || deletingId === 'SCOPE_analytics'}
                    onClick={() =>
                      handleDeleteScope(
                        'analytics',
                        'Hapus Semua Data Analitik?',
                        'Seluruh data statistik fitur, halaman, dan scroll akan dihapus permanen dari database.',
                        'Semua data analitik berhasil dihapus dari database.'
                      )
                    }
                  >
                    <Trash2 size={13} aria-hidden="true" />
                    <span>Hapus Semua</span>
                  </button>
                </div>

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
              </div>
            )}

            {/* TAB 5: RELASI PROFIL DATABASE YANG SUDAH ADA */}
            {tab === 'profiles' && (
              <section className="mon-panel">
                <div className="mon-panel-head">
                  <h2>Relasi Tabel Profil Database (public.profiles)</h2>
                  <span className="mon-mono" style={{ color: '#94a3b8' }}>
                    {filteredProfiles.length} akun terdaftar
                  </span>
                </div>

                {filteredProfiles.length === 0 ? (
                  <div className="mon-empty">
                    Belum ada data profil terbaca dari tabel <code className="mon-mono">public.profiles</code>.
                  </div>
                ) : (
                  <div className="mon-table-wrap">
                    <table className="mon-table">
                      <thead>
                        <tr>
                          <th>Nama Profil</th>
                          <th>Peran</th>
                          <th>ID Profil (Relasi)</th>
                          <th>Sesi Monitor Terkait</th>
                          <th>Terdaftar</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredProfiles.map((p) => {
                          const relatedCount = sessions.filter(
                            (s) => s.profile_id === p.id || s.user_id === p.id
                          ).length
                          return (
                            <tr key={p.id}>
                              <td style={{ fontWeight: 600 }}>{p.name || 'Pengguna'}</td>
                              <td>
                                <span className="mon-badge mon-badge-registered">{p.role || 'korban'}</span>
                              </td>
                              <td className="mon-mono" style={{ color: '#94a3b8' }}>
                                {p.id}
                              </td>
                              <td>
                                <span className={`mon-badge ${relatedCount > 0 ? 'mon-badge-info' : 'mon-badge-visitor'}`}>
                                  {relatedCount} sesi terhubung
                                </span>
                              </td>
                              <td className="mon-mono" style={{ whiteSpace: 'nowrap', color: '#94a3b8' }}>
                                {formatDateTime(p.created_at)}
                              </td>
                            </tr>
                          )
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            )}

            <footer style={{ marginTop: 20, display: 'flex', alignItems: 'center', gap: 8, fontSize: 12, color: '#64748b' }}>
              <ShieldAlert size={14} aria-hidden="true" />
              <span>
                Halaman /monitor merekam telemetri akses, login, interaksi fitur, perangkat, dan lokasi secara terpisah dari data bukti pribadi. Kata sandi tidak pernah dicatat.
              </span>
            </footer>
          </main>
        </div>
      </div>

      {/* Bottom Navigation Bar khusus Android / Mobile */}
      <nav className="mon-bottom-nav" aria-label="Navigasi bawah monitor">
        {navItems.map(({ id, label, Icon }) => (
          <button
            key={id}
            type="button"
            className={`mon-bnav-btn ${tab === id ? 'active' : ''}`}
            onClick={() => setTab(id)}
          >
            <Icon size={18} aria-hidden="true" />
            <span>{label}</span>
          </button>
        ))}
      </nav>

      {/* Toast Notification Cards (Rapi & Responsif Android, Tanpa Alert Bawaan Browser) */}
      {toasts.length > 0 && (
        <div className="mon-toast-stack" role="status" aria-live="polite">
          {toasts.map((t) => (
            <div key={t.id} className={`mon-toast-card is-${t.type}`}>
              <div className="mon-toast-icon" aria-hidden="true">
                {t.type === 'success' ? (
                  <CheckCircle2 size={17} />
                ) : t.type === 'error' ? (
                  <AlertTriangle size={17} />
                ) : (
                  <Activity size={17} />
                )}
              </div>
              <div className="mon-toast-body">
                <div className="mon-toast-title">{t.title}</div>
                <div className="mon-toast-msg">{t.message}</div>
              </div>
              <button
                type="button"
                className="mon-toast-close"
                onClick={() => dismissToast(t.id)}
                aria-label="Tutup notifikasi"
              >
                <X size={15} aria-hidden="true" />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Custom Confirm Modal Card (Tanpa Confirm Bawaan Chrome) */}
      {confirmModal && (
        <div
          className="mon-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="mon-modal-title"
          onClick={(e) => {
            if (e.target === e.currentTarget && !deletingId) setConfirmModal(null)
          }}
        >
          <div className="mon-modal-card">
            <div className="mon-modal-head">
              <div className="mon-modal-icon" aria-hidden="true">
                <AlertTriangle size={22} />
              </div>
              <div>
                <h3 id="mon-modal-title">{confirmModal.title}</h3>
                <p>{confirmModal.message}</p>
              </div>
            </div>
            <div className="mon-modal-actions">
              <button
                type="button"
                className="mon-btn"
                disabled={Boolean(deletingId)}
                onClick={() => setConfirmModal(null)}
              >
                Batal
              </button>
              <button
                type="button"
                className="mon-btn mon-btn-logout"
                disabled={Boolean(deletingId)}
                onClick={confirmModal.onConfirm}
              >
                <Trash2 size={14} aria-hidden="true" />
                <span>{deletingId ? 'Menghapus…' : confirmModal.confirmLabel || 'Ya, Hapus'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
