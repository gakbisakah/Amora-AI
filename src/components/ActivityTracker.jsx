import { useEffect, useRef } from 'react'
import { useLocation } from 'react-router-dom'
import { useAuth } from '../lib/auth.jsx'
import {
  initMonitorSession,
  isMonitorRoute,
  resolveFeatureName,
  sendHeartbeat,
  setMonitorUser,
  trackFeatureUse,
  trackPageView,
  trackScroll,
  trackSessionEnd,
} from '../lib/monitor.js'

function getClickableLabel(el) {
  if (!el) return ''
  const explicit = el.getAttribute('data-track-label') || el.getAttribute('aria-label') || el.getAttribute('title')
  if (explicit && explicit.trim()) return explicit.trim().slice(0, 90)
  const text = (el.innerText || el.textContent || '').replace(/\s+/g, ' ').trim()
  return text.slice(0, 90)
}

export default function ActivityTracker() {
  const location = useLocation()
  const { user, role, isGuest, ready } = useAuth()
  const lastTrackedPathRef = useRef('')
  const lastClickRef = useRef({ key: '', ts: 0 })

  // Inisialisasi sesi + heartbeat + session end
  useEffect(() => {
    if (isMonitorRoute(location.pathname)) return
    initMonitorSession()

    const hb = setInterval(() => {
      sendHeartbeat()
    }, 15000)

    const onVisibility = () => sendHeartbeat()
    const onPageHide = () => trackSessionEnd()

    document.addEventListener('visibilitychange', onVisibility)
    window.addEventListener('pagehide', onPageHide)

    return () => {
      clearInterval(hb)
      document.removeEventListener('visibilitychange', onVisibility)
      window.removeEventListener('pagehide', onPageHide)
    }
  }, [location.pathname])

  // Sinkronisasi identitas pengguna saat login/logout/muat ulang
  useEffect(() => {
    if (!ready || isMonitorRoute(location.pathname)) return
    setMonitorUser(user, { role, isGuest })
  }, [user, role, isGuest, ready, location.pathname])

  // Catat perpindahan halaman (page view)
  useEffect(() => {
    if (isMonitorRoute(location.pathname)) return
    const fullPath = `${location.pathname}${location.search || ''}`
    if (lastTrackedPathRef.current === fullPath) return
    lastTrackedPathRef.current = fullPath
    initMonitorSession()
    trackPageView(location.pathname, location.search)
  }, [location.pathname, location.search])

  // Catat aktivitas scroll realtime (throttled)
  useEffect(() => {
    if (isMonitorRoute(location.pathname)) return
    let timer = null

    const measureScroll = () => {
      const doc = document.documentElement
      const scrollTop = window.scrollY || doc.scrollTop || 0
      const scrollHeight = Math.max(doc.scrollHeight, document.body?.scrollHeight || 0)
      const clientHeight = window.innerHeight || doc.clientHeight || 0
      if (scrollHeight <= clientHeight + 20) return
      const pct = Math.min(100, Math.round(((scrollTop + clientHeight) / scrollHeight) * 100))
      if (pct >= 10) {
        trackScroll(location.pathname, pct)
      }
    }

    const onScroll = () => {
      if (timer) return
      timer = setTimeout(() => {
        timer = null
        measureScroll()
      }, 650)
    }

    window.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      window.removeEventListener('scroll', onScroll)
      if (timer) clearTimeout(timer)
    }
  }, [location.pathname])

  // Catat interaksi fitur / klik tombol & tautan penting
  useEffect(() => {
    if (isMonitorRoute(location.pathname)) return

    const onClick = (ev) => {
      const target = ev.target?.closest?.(
        'button, a[href], [role="tab"], [role="switch"], [data-track-feature], input[type="file"], label.dropzone'
      )
      if (!target) return
      // Jangan pernah log klik di dalam area input rahasia
      if (target.closest?.('[data-no-track]')) return

      const label = getClickableLabel(target)
      if (!label) return

      const feature = target.getAttribute('data-track-feature') || resolveFeatureName(location.pathname)
      const dedupeKey = `${feature}::${label}`
      const now = Date.now()
      if (lastClickRef.current.key === dedupeKey && now - lastClickRef.current.ts < 1200) {
        return
      }
      lastClickRef.current = { key: dedupeKey, ts: now }

      const tag = target.tagName?.toLowerCase() || 'el'
      const href = tag === 'a' ? target.getAttribute('href') : null

      trackFeatureUse(feature, `Klik "${label}"`, {
        element: tag,
        href: href ? href.slice(0, 140) : null,
      })
    }

    document.addEventListener('click', onClick, true)
    return () => document.removeEventListener('click', onClick, true)
  }, [location.pathname])

  return null
}
