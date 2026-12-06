import { useEffect, useRef } from 'react'
export function quickExit() {
  try { sessionStorage.clear() } catch {}
  window.location.replace('/')
}
// Tombol melayang + tekan Esc 2x (dalam 700 ms) di halaman mana pun
export default function QuickExit() {
  const last = useRef(0)
  useEffect(() => {
    const onKey = (e) => {
      if (e.key !== 'Escape') return
      const now = Date.now()
      if (now - last.current < 700) quickExit()
      last.current = now
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
  return <button className="quick-exit" onClick={quickExit} title="Keluar cepat (atau tekan Esc dua kali)">Keluar cepat</button>
}
