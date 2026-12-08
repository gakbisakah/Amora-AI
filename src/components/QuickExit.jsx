import { useEffect, useRef } from 'react'
import { useLocation } from 'react-router-dom'
import { LogOut } from 'lucide-react'
import config from '../../config.json'

/**
 * Keluar Cepat Aman (Non-Destruktif):
 * - Mengalihkan ke halaman publik netral (window.location.replace) agar tidak tertinggal di riwayat Back.
 * - Membersihkan sessionStorage sementara (mis. kasus aktif yang sedang dilihat).
 * - TIDAK menghapus bukti atau kunci kriptografi IndexedDB pengguna secara tidak terduga.
 */
export function quickExit(targetUrl = null) {
  const neutralUrl =
    targetUrl ||
    (typeof import.meta !== 'undefined' && import.meta.env?.VITE_QUICK_EXIT_URL) ||
    config.app.quickExitUrl ||
    'https://www.google.com'

  try {
    sessionStorage.clear()
  } catch {}

  if (typeof window !== 'undefined' && window.location) {
    window.location.replace(neutralUrl)
  }
  return { exited: true, neutralUrl }
}

// Tombol melayang + tekan Esc 2x dalam 0,7 detik → keluar cepat ke halaman netral tanpa menghapus kunci/bukti.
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
      onClick={() => quickExit()}
      title="Keluar cepat ke halaman netral tanpa menghapus bukti atau kunci (atau tekan Esc 2x)"
      aria-label="Keluar cepat ke halaman netral"
    >
      <LogOut size={15} aria-hidden="true" />
      <span>Keluar Cepat</span>
    </button>
  )
}
