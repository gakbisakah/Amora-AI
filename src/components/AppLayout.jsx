import { useEffect, useRef, useState } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import {
  LayoutDashboard,
  FolderLock,
  Share2,
  Inbox,
  FileSearch,
  ClipboardList,
  BookOpen,
  LifeBuoy,
  Users,
  Settings,
  Shield,
  Menu,
  X,
  PanelLeftClose,
  PanelLeftOpen,
  LogOut,
} from 'lucide-react'
import { useAuth } from '../lib/auth.jsx'
import { useI18n } from '../lib/i18n.jsx'
import Logo from './Logo.jsx'

const ROUTE_META = {
  '/app': { title: 'Ringkasan', group: 'GENERAL' },
  '/app/brankas': { title: 'Brankas Bukti', group: 'BUKTI DIGITAL' },
  '/app/kasus-saya': { title: 'Kasus Saya', group: 'BUKTI DIGITAL' },
  '/app/kasus-masuk': { title: 'Kasus Masuk', group: 'BUKTI DIGITAL' },
  '/app/verifikator': { title: 'Verifikator', group: 'BUKTI DIGITAL' },
  '/app/takedown': { title: 'Takedown & Pelaporan', group: 'PENANGANAN' },
  '/app/hukum': { title: 'Rujukan Hukum', group: 'PENANGANAN' },
  '/app/bantuan': { title: 'Bantuan Darurat', group: 'PENANGANAN' },
  '/app/admin': { title: 'Undangan Lembaga', group: 'ADMINISTRASI' },
  '/app/keamanan': { title: 'Pengaturan Keamanan', group: 'PRIVASI & KEAMANAN' },
  '/app/privasi': { title: 'Privasi & Persetujuan', group: 'PRIVASI & KEAMANAN' },
}

const NAV_GROUPS = [
  {
    id: 'general',
    label: 'GENERAL',
    items: [{ to: '/app', label: 'Ringkasan', icon: LayoutDashboard, end: true }],
  },
  {
    id: 'evidence',
    label: 'BUKTI DIGITAL',
    items: [
      { to: '/app/brankas', label: 'Brankas Bukti', icon: FolderLock },
      { to: '/app/kasus-saya', label: 'Kasus Saya', icon: Share2 },
      { to: '/app/kasus-masuk', label: 'Kasus Masuk', icon: Inbox },
      { to: '/app/verifikator', label: 'Verifikator', icon: FileSearch },
    ],
  },
  {
    id: 'handling',
    label: 'PENANGANAN',
    items: [
      { to: '/app/takedown', label: 'Takedown & Pelaporan', icon: ClipboardList },
      { to: '/app/hukum', label: 'Rujukan Hukum', icon: BookOpen },
      { to: '/app/bantuan', label: 'Bantuan Darurat', icon: LifeBuoy },
    ],
  },
  {
    id: 'admin',
    label: 'ADMINISTRASI',
    items: [{ to: '/app/admin', label: 'Undangan Lembaga', icon: Users }],
  },
]

const BOTTOM_ITEMS = [
  { to: '/app/keamanan', label: 'Keamanan', icon: Settings },
  { to: '/app/privasi', label: 'Privasi', icon: Shield },
]

export default function AppLayout() {
  const { user, isGuest, roleConfig, signOut } = useAuth()
  const { t } = useI18n()
  const location = useLocation()
  const navigate = useNavigate()

  const [collapsed, setCollapsed] = useState(false)
  const [drawerOpen, setDrawerOpen] = useState(false)
  const drawerCloseRef = useRef(null)
  const menuButtonRef = useRef(null)

  useEffect(() => {
    setDrawerOpen(false)
  }, [location.pathname])

  // Mobile navigation behaves as a real modal drawer: Escape closes it,
  // keyboard focus stays inside, and focus returns to the menu trigger.
  useEffect(() => {
    if (!drawerOpen) return undefined

    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    drawerCloseRef.current?.focus()

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        setDrawerOpen(false)
        return
      }
      if (event.key !== 'Tab') return

      const drawer = document.querySelector('.mobile-drawer.open')
      const focusable = drawer?.querySelectorAll(
        'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
      )
      if (!focusable?.length) return
      const first = focusable[0]
      const last = focusable[focusable.length - 1]
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus()
      }
    }

    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.body.style.overflow = previousOverflow
      document.removeEventListener('keydown', handleKeyDown)
      menuButtonRef.current?.focus()
    }
  }, [drawerOpen])

  const handleSignOut = async () => {
    setDrawerOpen(false)
    try {
      sessionStorage.clear()
    } catch {}
    await signOut()
    navigate('/', { replace: true })
  }

  const allowed = roleConfig.allowedRoutes || []
  const visibleGroups = NAV_GROUPS.map((g) => ({
    ...g,
    items: g.items.filter((item) => allowed.includes(item.to)),
  })).filter((g) => g.items.length > 0)

  const visibleBottom = BOTTOM_ITEMS.filter((item) => allowed.includes(item.to))
  const currentMeta = ROUTE_META[location.pathname] || { title: 'Ringkasan', group: 'GENERAL' }
  const displayName = user?.user_metadata?.name || user?.email?.split('@')[0] || 'Pengguna'

  const renderNavLinks = (isMobile = false) => (
    <>
      {visibleGroups.map((group) => (
        <div key={group.id} className="nav-group">
          {(!collapsed || isMobile) && <span className="nav-label">{group.label}</span>}
          {group.items.map((item) => {
            const Icon = item.icon
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) => `navlink ${isActive ? 'active' : ''}`}
                aria-label={collapsed && !isMobile ? item.label : undefined}
                title={collapsed && !isMobile ? item.label : undefined}
              >
                <Icon size={18} strokeWidth={1.9} aria-hidden="true" className="nav-icon" />
                {(!collapsed || isMobile) && <span>{item.label}</span>}
              </NavLink>
            )
          })}
        </div>
      ))}
    </>
  )

  return (
    <div className={`app-shell ${collapsed ? 'sidebar-collapsed' : ''}`}>
      <a href="#main-content" className="skip-link">
        {t('skipToContent')}
      </a>

      {/* Desktop Sidebar */}
      <aside className="app-sidebar" aria-label="Navigasi ruang kerja">
        <div className="sidebar-top">
          <Logo collapsed={collapsed} />
          <button
            type="button"
            className="sidebar-collapse-btn"
            onClick={() => setCollapsed((v) => !v)}
            aria-label={collapsed ? 'Perluas sidebar' : 'Ciutkan sidebar'}
            title={collapsed ? 'Perluas sidebar' : 'Ciutkan sidebar'}
          >
            {collapsed ? <PanelLeftOpen size={17} /> : <PanelLeftClose size={17} />}
          </button>
        </div>

        <nav className="sidebar-nav" aria-label="Menu utama">
          {renderNavLinks(false)}
        </nav>

        <div className="sidebar-bottom">
          <div className="nav-group" style={{ marginBottom: '0.5rem' }}>
            {!collapsed && <span className="nav-label">PRIVASI &amp; KEAMANAN</span>}
            {visibleBottom.map((item) => {
              const Icon = item.icon
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={({ isActive }) => `navlink ${isActive ? 'active' : ''}`}
                  title={collapsed ? item.label : undefined}
                >
                  <Icon size={18} strokeWidth={1.9} aria-hidden="true" className="nav-icon" />
                  {!collapsed && <span>{item.label}</span>}
                </NavLink>
              )
            })}
          </div>

          <div className="sidebar-profile">
            {!collapsed && (
              <div className="sidebar-profile-meta">
                <strong className="sidebar-user-name">{displayName}</strong>
                <div className="sidebar-badges">
                  <span className="role-chip">{roleConfig.badge}</span>
                  {isGuest && <span className="guest-chip">MODE TAMU</span>}
                </div>
              </div>
            )}
            <button
              type="button"
              className="btn-ghost sm sidebar-logout"
              onClick={handleSignOut}
              title="Keluar akun"
              aria-label="Keluar akun"
            >
              <LogOut size={16} aria-hidden="true" />
              {!collapsed && <span>Keluar</span>}
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile Drawer Backdrop + Drawer */}
      {drawerOpen && (
        <>
          <div className="drawer-backdrop" onClick={() => setDrawerOpen(false)} aria-hidden="true" />
          <aside
            className="mobile-drawer open"
            aria-label="Menu navigasi seluler"
            role="dialog"
            aria-modal="true"
            aria-labelledby="mobile-drawer-title"
            id="mobile-navigation-drawer"
          >
            <div className="sidebar-top">
              <span id="mobile-drawer-title" className="sr-only">Navigasi Amora AI</span>
              <Logo />
              <button
                ref={drawerCloseRef}
                type="button"
                className="sidebar-collapse-btn"
                onClick={() => setDrawerOpen(false)}
                aria-label="Tutup menu"
              >
                <X size={20} />
              </button>
            </div>

            <nav className="sidebar-nav" aria-label="Menu utama seluler">
              {renderNavLinks(true)}
              <div className="nav-group">
                <span className="nav-label">PRIVASI &amp; KEAMANAN</span>
                {visibleBottom.map((item) => {
                  const Icon = item.icon
                  return (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      className={({ isActive }) => `navlink ${isActive ? 'active' : ''}`}
                    >
                      <Icon size={18} strokeWidth={1.9} aria-hidden="true" className="nav-icon" />
                      <span>{item.label}</span>
                    </NavLink>
                  )
                })}
              </div>
            </nav>

            <div className="sidebar-bottom">
              <div className="sidebar-profile">
                <div className="sidebar-profile-meta">
                  <strong className="sidebar-user-name">{displayName}</strong>
                  <div className="sidebar-badges">
                    <span className="role-chip">{roleConfig.badge}</span>
                    {isGuest && <span className="guest-chip">MODE TAMU</span>}
                  </div>
                </div>
                <button type="button" className="btn-secondary sm" onClick={handleSignOut}>
                  <LogOut size={15} aria-hidden="true" /> Keluar
                </button>
              </div>
            </div>
          </aside>
        </>
      )}

      {/* Main Column */}
      <div className="app-main-col">
        <header className="app-header">
          <div className="app-header-left">
            <button
              type="button"
              ref={menuButtonRef}
              className="mobile-menu-btn"
              onClick={() => setDrawerOpen(true)}
              aria-label="Buka menu navigasi"
              aria-expanded={drawerOpen}
              aria-controls="mobile-navigation-drawer"
            >
              <Menu size={20} />
            </button>
            <div className="header-breadcrumb">
              <span className="crumb-group">{currentMeta.group}</span>
              <span className="crumb-sep" aria-hidden="true">/</span>
              <span className="crumb-current">{currentMeta.title}</span>
            </div>
          </div>

          <div className="app-header-right">
            {isGuest && (
              <span className="guest-pill" role="status">
                MODE TAMU
              </span>
            )}
            <span className="role-chip">{roleConfig.label}</span>
          </div>
        </header>

        <main id="main-content" className="app-content" tabIndex={-1}>
          {isGuest && (
            <div className="guest-banner" role="status">
              <strong>MODE TAMU:</strong> {t('guestBanner')}
            </div>
          )}
          <div className="content-container">
            <Outlet />
            <footer className="app-legal-footer">{t('legalFooter')}</footer>
          </div>
        </main>
      </div>
    </div>
  )
}
