import { useEffect, useRef } from 'react'
import { useLocation } from 'react-router-dom'
import config from '../../config.json'
import { supabase } from '../lib/supabase.js'
import { panicWipe } from '../lib/security.js'

export async function quickExit() {
  return panicWipe({ supabaseClient: supabase, redirect: true })
}

// Tombol melayang + tekan Esc 2x dalam 0,7 detik → Panic Wipe penuh + redirect ke situs netral (<1 detik)
// Hanya tampil di dalam ruang kerja aplikasi (/app/*), tidak muncul di landing page atau halaman publik.
export default function QuickExit() {
  const { pathname } = useLocation()
  const isAppRoute = pathname.startsWith('/app')
  const last = useRef(0)

  useEffect(() => {
    if (!isAppRoute) return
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
  }, [isAppRoute])

  if (!isAppRoute) return null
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
