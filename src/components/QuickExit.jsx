import { useEffect, useRef } from 'react'
import { useLocation } from 'react-router-dom'
import config from '../../config.json'

export function quickExit() {
  try { sessionStorage.clear() } catch {}
  window.location.replace(config.app.quickExitPath)
}

// Tombol melayang + tekan Esc 2x di halaman selain landing page
export default function QuickExit() {
  const { pathname } = useLocation()
  const isLanding = pathname === config.app.quickExitPath
  const last = useRef(0)

  useEffect(() => {
    if (isLanding) return
    const onKey = (e) => {
      if (e.key !== 'Escape') return
      const now = Date.now()
      if (now - last.current < config.app.quickExitEscWindowMs) quickExit()
      last.current = now
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [isLanding])

  if (isLanding) return null
  return (
    <button className="quick-exit" onClick={quickExit} title="Keluar cepat (atau tekan Esc dua kali)">
      Keluar cepat
    </button>
  )
}
