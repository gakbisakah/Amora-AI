import { createContext, useContext, useEffect, useState } from 'react'
import config from '../../config.json'

const PREF_KEY = config.storageKeys.localePrefs

const DICT = {
  id: {
    skipToContent: 'Langsung ke konten utama',
    quickExit: 'Keluar cepat',
    guestBanner: 'Mode Tamu Aktif (Lokal): data hanya tersimpan di peramban ini dan tidak disinkronkan ke server. Berkas bukti asli tidak pernah diunggah.',
    dataSaverOn: 'Mode Hemat Data aktif',
    langLabel: 'Bahasa',
    legalFooter: 'Amora AI adalah alat preservasi bukti pra-forensik untuk membuktikan integritas dan waktu keberadaan berkas, bukan pengganti pemeriksaan laboratorium forensik digital resmi Polri.',
  },
  'id-simple': {
    skipToContent: 'Langsung ke isi utama',
    quickExit: 'Keluar cepat',
    guestBanner: 'Anda memakai Mode Tamu. Catatan hanya ada di HP/komputer ini. Foto atau video asli Anda tidak pernah dikirim ke internet.',
    dataSaverOn: 'Hemat Kuota aktif',
    langLabel: 'Bahasa Sederhana',
    legalFooter: 'Amora AI membantu Anda menyimpan bukti dengan aman di perangkat sendiri agar siap saat melapor ke pendamping atau polisi.',
  },
  en: {
    skipToContent: 'Skip to main content',
    quickExit: 'Quick Exit',
    guestBanner: 'Guest Mode Active (Local): metadata is stored only in this browser. Original evidence files are never uploaded.',
    dataSaverOn: 'Data Saver active',
    langLabel: 'Language',
    legalFooter: 'Amora AI is a pre-forensic digital evidence preservation tool, not a replacement for official police digital forensics.',
  },
}

const I18nCtx = createContext(null)
export const useI18n = () => useContext(I18nCtx)

function readPrefs() {
  try {
    return JSON.parse(localStorage.getItem(PREF_KEY) || '{}')
  } catch {
    return {}
  }
}

export function I18nProvider({ children }) {
  const saved = readPrefs()
  const [locale, setLocaleState] = useState(saved.locale && DICT[saved.locale] ? saved.locale : 'id')
  const [dataSaver, setDataSaverState] = useState(Boolean(saved.dataSaver))

  useEffect(() => {
    try {
      localStorage.setItem(PREF_KEY, JSON.stringify({ locale, dataSaver }))
    } catch {}
    if (typeof document !== 'undefined') {
      document.documentElement.lang = locale === 'en' ? 'en' : 'id'
      document.documentElement.classList.toggle('data-saver', dataSaver)
    }
  }, [locale, dataSaver])

  const t = (key) => DICT[locale]?.[key] ?? DICT.id[key] ?? key

  return (
    <I18nCtx.Provider
      value={{
        locale,
        setLocale: (next) => DICT[next] && setLocaleState(next),
        dataSaver,
        setDataSaver: (v) => setDataSaverState(Boolean(v)),
        t,
      }}
    >
      {children}
    </I18nCtx.Provider>
  )
}
