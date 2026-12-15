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
  const dataLabel = el.getAttribute('data-track-label')
  if (dataLabel && dataLabel.trim()) return dataLabel.trim().slice(0, 100)

  const text = (el.innerText || el.textContent || '').replace(/\s+/g, ' ').trim()
  if (text) return text.slice(0, 100)

  const aria = el.getAttribute('aria-label') || el.getAttribute('title') || el.getAttribute('placeholder')
  if (aria && aria.trim()) return aria.trim().slice(0, 100)

  const id = el.getAttribute('id') || el.getAttribute('name')
  if (id) return id.slice(0, 80)

  return ''
}

export default function ActivityTracker() {
  const location = useLocation()
  const { user, role, isGuest, ready } = useAuth()
  const lastTrackedPathRef = useRef('')
  const lastActionRef = useRef({ key: '', ts: 0 })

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
      if (scrollHeight <= clientHeight + 10) return
      const pct = Math.min(100, Math.round(((scrollTop + clientHeight) / scrollHeight) * 100))
      if (pct >= 15) {
        trackScroll(location.pathname, pct)
      }
    }

    const onScroll = () => {
      if (timer) return
      timer = setTimeout(() => {
        timer = null
        measureScroll()
      }, 500)
    }

    window.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      window.removeEventListener('scroll', onScroll)
      if (timer) clearTimeout(timer)
    }
  }, [location.pathname])

  // Catat SEMUA aksi interaksi: klik tombol, tautan, tab, switch, menu, checkbox, select, file, form
  useEffect(() => {
    if (isMonitorRoute(location.pathname)) return

    const emitDeduped = (feature, label, meta) => {
      const dedupeKey = `${feature}::${label}`
      const now = Date.now()
      if (lastActionRef.current.key === dedupeKey && now - lastActionRef.current.ts < 350) {
        return
      }
      lastActionRef.current = { key: dedupeKey, ts: now }
      trackFeatureUse(feature, label, meta)
    }

    const onClick = (ev) => {
      const target = ev.target?.closest?.(
        'button, a[href], [role="button"], [role="tab"], [role="switch"], [role="menuitem"], [role="option"], summary, [data-track-feature], label.dropzone'
      )
      if (!target) return
      if (target.closest?.('[data-no-track]')) return

      const label = getClickableLabel(target)
      if (!label) return

      const feature = target.getAttribute('data-track-feature') || resolveFeatureName(location.pathname)
      const tag = target.tagName?.toLowerCase() || 'el'
      const href = tag === 'a' ? target.getAttribute('href') : null
      const roleAttr = target.getAttribute('role')

      let prefix = 'Klik tombol'
      if (tag === 'a') prefix = 'Buka tautan'
      else if (roleAttr === 'tab') prefix = 'Pilih tab'
      else if (roleAttr === 'switch') prefix = 'Ubah sakelar'
      else if (tag === 'summary') prefix = 'Buka bagian'

      emitDeduped(feature, `${prefix} "${label}"`, {
        element: tag,
        role: roleAttr || null,
        href: href ? href.slice(0, 140) : null,
      })
    }

    const onChange = (ev) => {
      const target = ev.target
      if (!target || target.closest?.('[data-no-track]')) return
      const tag = target.tagName?.toLowerCase()
      const feature = resolveFeatureName(location.pathname)

      if (tag === 'input' && target.type === 'file') {
        const count = target.files?.length || 0
        if (count > 0) {
          emitDeduped(feature, `Memilih ${count} berkas di ${feature}`, { element: 'file_input', count })
        }
        return
      }

      if (tag === 'input' && (target.type === 'checkbox' || target.type === 'radio')) {
        const labelEl = target.id ? document.querySelector(`label[for="${target.id}"]`) : target.closest('label')
        const lbl = getClickableLabel(labelEl) || target.name || 'opsi'
        emitDeduped(feature, `${target.checked ? 'Centang' : 'Hapus centang'} "${lbl}"`, {
          element: target.type,
          checked: Boolean(target.checked),
        })
        return
      }

      if (tag === 'select') {
        const selectedText = target.options?.[target.selectedIndex]?.text || target.value || ''
        const lbl = target.getAttribute('aria-label') || target.name || 'pilihan'
        if (selectedText) {
          emitDeduped(feature, `Pilih ${lbl}: "${selectedText.slice(0, 60)}"`, { element: 'select' })
        }
      }
    }

    const onFormSubmit = (ev) => {
      const form = ev.target
      if (!form || form.tagName?.toLowerCase() !== 'form') return
      if (form.closest?.('[data-no-track]')) return
      const feature = resolveFeatureName(location.pathname)
      const label =
        form.getAttribute('data-track-label') ||
        form.getAttribute('aria-label') ||
        `Kirim formulir di ${feature}`
      emitDeduped(feature, label, { element: 'form_submit' })
    }

    document.addEventListener('click', onClick, true)
    document.addEventListener('change', onChange, true)
    document.addEventListener('submit', onFormSubmit, true)
    return () => {
      document.removeEventListener('click', onClick, true)
      document.removeEventListener('change', onChange, true)
      document.removeEventListener('submit', onFormSubmit, true)
    }
  }, [location.pathname])

  return null
}
