import { useEffect, useRef } from 'react'
import { useLocation } from 'react-router-dom'
import config from '../../config.json'
import { supabase } from '../lib/supabase.js'
import { panicWipe } from '../lib/security.js'

export async function quickExit() {
  return panicWipe({ supabaseClient: supabase, redirect: true })
}

// Tombol melayang + tekan Esc 2x dalam 0,7 detik → Panic Wipe penuh + redirect ke situs netral (<1 detik)
export default function QuickExit() {
  const { pathname } = useLocation()
  const isLanding = pathname === config.app.quickExitPath
  const last = useRef(0)

  useEffect(() => {
    const onKey = (e) => {
      if (e.key !== 'Escape') return
      const now = Date.now()
      if (now - last.current < config.app.quickExitEscWindowMs) {
        quickExit()
      }
      last.current = now
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  if (isLanding) return null
  return (
    <button
      type="button"
      className="quick-exit"
      onClick={quickExit}
      title="Keluar cepat & bersihkan data lokal (atau tekan Esc dua kali dalam 0,7 detik)"
      aria-label="Keluar cepat dan hapus data sesi lokal"
    >
      Keluar cepat
    </button>
  )
}
