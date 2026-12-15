import { createContext, useContext, useEffect, useState } from 'react'
import config from '../../config.json'
import { supabase } from './supabase.js'
import { validatePassword, generateSecureHex } from './security.js'
import { getOrCreateSigningKey, registerPublicKeyInSupabase } from './keystore.js'
import AuthTransitionOverlay from '../components/AuthTransitionOverlay.jsx'
import {
  isDemoAccountEmail,
  trackLogin,
  trackLoginFailed,
  trackLogout,
  trackRegister,
} from './monitor.js'

const GUEST_KEY = config.storageKeys.guestUser
const DEFAULT_ROLE = config.app.defaultRole
const Ctx = createContext(null)
export const useAuth = () => useContext(Ctx)

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

/**
 * Hapus seluruh cache & penyimpanan sementara sisi klien saat logout:
 * - sessionStorage & localStorage (termasuk token sesi & cache aplikasi)
 * - Cache Storage API (termasuk cache Service Worker / PWA)
 * - Cookie non-HttpOnly pada origin saat ini
 */
export async function clearAllClientCaches() {
  try {
    sessionStorage.clear()
  } catch {}
  try {
    localStorage.clear()
  } catch {}
  try {
    if (typeof navigator !== 'undefined' && navigator.serviceWorker?.getRegistrations) {
      const regs = await navigator.serviceWorker.getRegistrations()
      await Promise.all(regs.map((reg) => reg.unregister().catch(() => false)))
    }
  } catch {}
  try {
    if (typeof caches !== 'undefined' && typeof caches.keys === 'function') {
      const names = await caches.keys()
      await Promise.all(names.map((name) => caches.delete(name).catch(() => false)))
    }
  } catch {}
  try {
    if (typeof document !== 'undefined' && document.cookie) {
      document.cookie.split(';').forEach((c) => {
        const name = c.split('=')[0]?.trim()
        if (name) {
          document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/`
        }
      })
    }
  } catch {}
}

function normalizeRole(r) {
  return r && config.roles[r] ? r : DEFAULT_ROLE
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [serverRole, setServerRole] = useState(null)
  const [ready, setReady] = useState(false)
  const [transitionState, setTransitionState] = useState(null)

  const syncProfileRole = async (authUser) => {
    if (!supabase || !authUser?.id) {
      setServerRole(null)
      return null
    }
    try {
      const { data } = await supabase
        .from(config.supabase.tables.profiles)
        .select('role, name')
        .eq('id', authUser.id)
        .maybeSingle()
      const resolved = normalizeRole(data?.role || DEFAULT_ROLE)
      setServerRole(resolved)
      // Pastikan kunci ECDSA persisten terdaftar di user_keys
      getOrCreateSigningKey()
        .then((rec) => registerPublicKeyInSupabase(supabase, authUser.id, rec))
        .catch(() => {})
      return resolved
    } catch {
      setServerRole(DEFAULT_ROLE)
      return DEFAULT_ROLE
    }
  }

  useEffect(() => {
    const savedGuest = (() => {
      try {
        return JSON.parse(localStorage.getItem(GUEST_KEY) || 'null')
      } catch {
        return null
      }
    })()

    if (!supabase) {
      if (savedGuest) setUser(savedGuest)
      setReady(true)
      return
    }

    supabase.auth.getSession().then(async ({ data }) => {
      if (data.session?.user) {
        localStorage.removeItem(GUEST_KEY)
        setUser(data.session.user)
        await syncProfileRole(data.session.user)
      } else if (savedGuest) {
        setUser(savedGuest)
        setServerRole(null)
      }
      setReady(true)
    })

    const { data } = supabase.auth.onAuthStateChange(async (_, s) => {
      if (s?.user) {
        localStorage.removeItem(GUEST_KEY)
        setUser(s.user)
        await syncProfileRole(s.user)
      } else {
        setServerRole(null)
        const localGuest = (() => {
          try {
            return JSON.parse(localStorage.getItem(GUEST_KEY) || 'null')
          } catch {
            return null
          }
        })()
        setUser(localGuest)
      }
    })
    return () => data.subscription.unsubscribe()
  }, [])

  const isGuest = Boolean(user?.is_guest || (!supabase && user) || localStorage.getItem(GUEST_KEY))
  // Peran akun cloud selalu berasal dari tabel profiles di server (bukan metadata klien yang bisa diubah)
  const role = isGuest
    ? normalizeRole(user?.user_metadata?.role || DEFAULT_ROLE)
    : normalizeRole(serverRole || DEFAULT_ROLE)
  const roleConfig = config.roles[role]

  const value = {
    user,
    ready,
    role,
    roleConfig,
    isGuest,
    demo: isGuest,

    // Mode lokal (fallback saat server autentikasi belum dikonfigurasi, mis. CI/offline)
    signInAsGuest(name = 'Tamu', requestedRole = DEFAULT_ROLE, options = {}) {
      const normalizedRole = normalizeRole(requestedRole)
      const u = {
        id: `guest-${generateSecureHex(8)}`,
        email: options.email || 'tamu@amora.local',
        is_guest: true,
        user_metadata: {
          name: String(name || 'Tamu').trim() || 'Tamu',
          role: normalizedRole,
        },
      }
      localStorage.setItem(GUEST_KEY, JSON.stringify(u))
      setServerRole(null)
      setUser(u)
      trackLogin({
        userId: u.id,
        email: u.email,
        name: u.user_metadata.name,
        role: normalizedRole,
        accountType: options.isDemo ? 'demo' : 'guest',
        method: options.isDemo ? 'demo_quick_local' : 'guest',
      })
      return u
    },

    // Sandi salah = DITOLAK. TIDAK ADA fallback ke demoLogin.
    async signIn(email, password, options = {}) {
      const cleanEmail = String(email || '').trim().toLowerCase()
      const cleanPass = String(password || '')
      if (!cleanEmail || !cleanPass) {
        throw new Error('Email dan kata sandi wajib diisi.')
      }
      if (!supabase) {
        throw new Error('Layanan autentikasi server belum dikonfigurasi.')
      }
      setTransitionState({
        type: 'login',
        title: 'Membuka Ruang Kerja…',
        subtitle: 'Memverifikasi kredensial dan menyelaraskan peran keamanan Anda.',
      })
      const started = Date.now()
      try {
        const { data, error } = await supabase.auth.signInWithPassword({
          email: cleanEmail,
          password: cleanPass,
        })
        if (error) {
          trackLoginFailed({
            email: cleanEmail,
            reason: 'Email atau kata sandi salah',
            method: options.isDemo ? 'demo_quick' : 'password',
          })
          throw new Error('Email atau kata sandi salah. Akses ditolak.')
        }
        if (!data?.user) {
          throw new Error('Gagal memulai sesi autentikasi.')
        }
        localStorage.removeItem(GUEST_KEY)
        setUser(data.user)
        const resolvedRole = await syncProfileRole(data.user)
        const isDemo = Boolean(options.isDemo || isDemoAccountEmail(cleanEmail))
        trackLogin({
          userId: data.user.id,
          email: cleanEmail,
          name: options.name || data.user.user_metadata?.name || cleanEmail.split('@')[0],
          role: resolvedRole || DEFAULT_ROLE,
          accountType: isDemo ? 'demo' : 'registered',
          method: options.isDemo ? 'demo_quick' : 'password',
        })
        const elapsed = Date.now() - started
        if (elapsed < 650) await sleep(650 - elapsed)
        setTimeout(() => setTransitionState(null), 180)
        return data.user
      } catch (err) {
        setTransitionState(null)
        throw err
      }
    },

    // Pendaftaran publik HANYA membuat peran 'korban'.
    // Peran 'pendamping' atau 'penyidik' HANYA dapat diperoleh via kode undangan sekali pakai (redeem_invite).
    async signUp(name, email, password, inviteCode = '') {
      const cleanEmail = String(email || '').trim().toLowerCase()
      const cleanName = String(name || '').trim() || (cleanEmail ? cleanEmail.split('@')[0] : 'Pelapor')
      const cleanPass = String(password || '')
      const cleanInvite = String(inviteCode || '').trim()

      if (!cleanEmail || !cleanEmail.includes('@')) {
        throw new Error('Alamat email tidak valid.')
      }

      const pwCheck = validatePassword(cleanPass)
      if (!pwCheck.valid) {
        throw new Error(pwCheck.reason)
      }

      if (!supabase) {
        throw new Error('Layanan pendaftaran server belum dikonfigurasi. Gunakan tombol Mode Tamu untuk penggunaan lokal.')
      }

      const { data, error } = await supabase.auth.signUp({
        email: cleanEmail,
        password: cleanPass,
        options: {
          data: { name: cleanName },
        },
      })
      if (error) {
        throw new Error(error.message || 'Pendaftaran gagal.')
      }

      // Jika ada kode undangan dan sesi langsung aktif, tukarkan di server melalui RPC redeem_invite
      let redeemedRole = DEFAULT_ROLE
      if (cleanInvite && data?.session) {
        const { data: rpcData, error: rpcErr } = await supabase.rpc('redeem_invite', {
          p_code: cleanInvite,
        })
        if (rpcErr) {
          await supabase.auth.signOut().catch(() => {})
          throw new Error(`Akun dibuat sebagai Pelapor, namun kode undangan ditolak: ${rpcErr.message}`)
        }
        redeemedRole = normalizeRole(rpcData?.role || DEFAULT_ROLE)
      }

      // Keluar dari sesi otomatis agar pengguna masuk secara eksplisit
      trackRegister({ email: cleanEmail, name: cleanName, role: redeemedRole })
      await supabase.auth.signOut().catch(() => {})
      localStorage.removeItem(GUEST_KEY)
      setUser(null)
      setServerRole(null)

      return { email: cleanEmail, name: cleanName, role: redeemedRole }
    },

    async redeemInviteCode(code) {
      const clean = String(code || '').trim()
      if (!clean) throw new Error('Masukkan kode undangan lembaga.')
      if (!supabase || isGuest) {
        throw new Error('Penukaran kode undangan hanya tersedia untuk akun terdaftar.')
      }
      const { data, error } = await supabase.rpc('redeem_invite', { p_code: clean })
      if (error) throw new Error(error.message || 'Kode undangan tidak valid atau sudah digunakan.')
      if (user) await syncProfileRole(user)
      return data
    },

    async refreshRole() {
      if (user && !isGuest) return syncProfileRole(user)
      return role
    },

    async signOut(onBeforeClear) {
      trackLogout({
        email: user?.email || null,
        name: user?.user_metadata?.name || null,
        role,
        accountType: isDemoAccountEmail(user?.email) ? 'demo' : isGuest ? 'guest' : 'registered',
      })
      setTransitionState({
        type: 'logout',
        title: 'Menutup Sesi dengan Aman…',
        subtitle: 'Menghapus seluruh cache lokal, sesi, dan data sementara.',
      })
      const started = Date.now()
      try {
        if (supabase) {
          try {
            await supabase.auth.signOut()
          } catch {}
        }
        await clearAllClientCaches()
        const elapsed = Date.now() - started
        if (elapsed < 650) await sleep(650 - elapsed)
        if (typeof onBeforeClear === 'function') {
          onBeforeClear()
        }
        setServerRole(null)
        setUser(null)
      } finally {
        setTimeout(() => setTransitionState(null), 200)
      }
    },
  }

  return (
    <Ctx.Provider value={value}>
      {children}
      <AuthTransitionOverlay state={transitionState} />
    </Ctx.Provider>
  )
}
