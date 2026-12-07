import { useEffect, useRef, useState } from 'react'
import config from '../../config.json'
import { sha256Text } from '../lib/crypto.js'

const PREF_KEY = config.storageKeys.securityPrefs

export function getSecurityPrefs() {
  try {
    return JSON.parse(localStorage.getItem(PREF_KEY) || '{}')
  } catch {
    return {}
  }
}

export function saveSecurityPrefs(patch) {
  const next = { ...getSecurityPrefs(), ...patch }
  try {
    localStorage.setItem(PREF_KEY, JSON.stringify(next))
  } catch {}
  window.dispatchEvent(new Event('amora-security-prefs-changed'))
  return next
}

export async function verifyPin(pinInput, prefs) {
  if (!prefs?.pinHash || !prefs?.pinSalt) return false
  const digest = await sha256Text(`${prefs.pinSalt}|${String(pinInput || '')}`)
  return digest === prefs.pinHash
}

function safeEvalCalc(expr) {
  const cleaned = String(expr || '').replace(/[^0-9+\-*/.() ]/g, '')
  if (!cleaned) return '0'
  try {
    // Parser aritmatika sederhana tanpa eval()
    const tokens = cleaned.match(/\d+(?:\.\d+)?|[+\-*/]/g)
    if (!tokens || !tokens.length) return '0'
    let acc = parseFloat(tokens[0])
    if (Number.isNaN(acc)) return '0'
    for (let i = 1; i < tokens.length - 1; i += 2) {
      const op = tokens[i]
      const val = parseFloat(tokens[i + 1])
      if (Number.isNaN(val)) continue
      if (op === '+') acc += val
      else if (op === '-') acc -= val
      else if (op === '*') acc *= val
      else if (op === '/') acc = val === 0 ? 0 : acc / val
    }
    return Number.isFinite(acc) ? String(Number(acc.toFixed(8))) : '0'
  } catch {
    return '0'
  }
}

export default function DisguiseOverlay() {
  const [prefs, setPrefs] = useState(getSecurityPrefs)
  const [locked, setLocked] = useState(false)
  const [calcDisplay, setCalcDisplay] = useState('0')
  const [decoyNote, setDecoyNote] = useState('Daftar belanja:\n- Beras 5 kg\n- Telur 1 kg\n- Sayur bayam\n- Minyak goreng')
  const [noteUnlockInput, setNoteUnlockInput] = useState('')
  const timerRef = useRef(null)

  useEffect(() => {
    const sync = () => setPrefs(getSecurityPrefs())
    const onLockNow = () => setLocked(true)
    window.addEventListener('amora-security-prefs-changed', sync)
    window.addEventListener('amora-lock-now', onLockNow)
    return () => {
      window.removeEventListener('amora-security-prefs-changed', sync)
      window.removeEventListener('amora-lock-now', onLockNow)
    }
  }, [])

  // Auto-lock saat tidak ada aktivitas
  useEffect(() => {
    if (!prefs.disguiseEnabled || !prefs.pinHash) return
    const minutes = Math.max(1, Number(prefs.autoLockMinutes) || config.app.autoLockMinutes || 5)
    const ms = minutes * 60 * 1000

    const resetTimer = () => {
      if (timerRef.current) clearTimeout(timerRef.current)
      timerRef.current = setTimeout(() => setLocked(true), ms)
    }

    resetTimer()
    const events = ['mousemove', 'keydown', 'click', 'touchstart']
    events.forEach((ev) => window.addEventListener(ev, resetTimer, { passive: true }))
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current)
      events.forEach((ev) => window.removeEventListener(ev, resetTimer))
    }
  }, [prefs.disguiseEnabled, prefs.pinHash, prefs.autoLockMinutes])

  if (!locked) return null

  const mode = prefs.disguiseMode === 'notes' ? 'notes' : 'calculator'

  const pressCalc = async (key) => {
    if (key === 'C') {
      setCalcDisplay('0')
      return
    }
    if (key === '=') {
      if (await verifyPin(calcDisplay, prefs)) {
        setCalcDisplay('0')
        setLocked(false)
        return
      }
      setCalcDisplay(safeEvalCalc(calcDisplay))
      return
    }
    setCalcDisplay((prev) => (prev === '0' && /[0-9]/.test(key) ? key : prev + key))
  }

  const tryUnlockNotes = async (e) => {
    e.preventDefault()
    if (await verifyPin(noteUnlockInput, prefs)) {
      setNoteUnlockInput('')
      setLocked(false)
    } else {
      setNoteUnlockInput('')
    }
  }

  return (
    <div className="disguise-backdrop" role="dialog" aria-modal="true" aria-label={mode === 'calculator' ? 'Kalkulator' : 'Catatan'}>
      {mode === 'calculator' ? (
        <div className="calc-shell">
          <div className="calc-head">Kalkulator</div>
          <div className="calc-screen" aria-live="polite">{calcDisplay}</div>
          <div className="calc-grid">
            {['7', '8', '9', '/', '4', '5', '6', '*', '1', '2', '3', '-', 'C', '0', '.', '+', '='].map((k) => (
              <button
                key={k}
                type="button"
                className={`calc-key ${k === '=' ? 'eq' : ''} ${['/', '*', '-', '+'].includes(k) ? 'op' : ''}`}
                onClick={() => pressCalc(k)}
              >
                {k}
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div className="notes-shell">
          <div className="calc-head">Catatan Harian</div>
          <textarea
            rows={10}
            value={decoyNote}
            onChange={(e) => setDecoyNote(e.target.value)}
            aria-label="Isi catatan harian"
          />
          <form onSubmit={tryUnlockNotes} className="notes-search-bar">
            <input
              type="password"
              value={noteUnlockInput}
              onChange={(e) => setNoteUnlockInput(e.target.value)}
              placeholder="Cari catatan…"
              aria-label="Cari catatan"
            />
            <button type="submit" className="ghost sm">Cari</button>
          </form>
        </div>
      )}
    </div>
  )
}
