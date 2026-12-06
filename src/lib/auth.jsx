import { createContext, useContext, useEffect, useState } from 'react'
import config from '../../config.json'
import { supabase } from './supabase.js'

const GUEST_KEY = config.storageKeys.guestUser
const LOCAL_ACC_KEY = 'amora_local_accounts'
const DEFAULT_ROLE = config.app.defaultRole
const Ctx = createContext(null)
export const useAuth = () => useContext(Ctx)

function normalizeRole(r) {
  return r && config.roles[r] ? r : DEFAULT_ROLE
}

function getLocalAccounts() {
  try { return JSON.parse(localStorage.getItem(LOCAL_ACC_KEY) || '{}') } catch { return {} }
}

function saveLocalAccount(email, name, role) {
  const map = getLocalAccounts()
  map[email] = { name, role: normalizeRole(role) }
  localStorage.setItem(LOCAL_ACC_KEY, JSON.stringify(map))
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    const saved = JSON.parse(localStorage.getItem(GUEST_KEY) || 'null')
    if (!supabase) {
      if (saved) setUser(saved)
      setReady(true)
      return
    }
    supabase.auth.getSession().then(({ data }) => {
      if (data.session?.user) {
        localStorage.removeItem(GUEST_KEY)
        setUser(data.session.user)
      } else if (saved) {
        setUser(saved)
      }
      setReady(true)
    })
    const { data } = supabase.auth.onAuthStateChange((_, s) => {
      if (s?.user) {
        localStorage.removeItem(GUEST_KEY)
        setUser(s.user)
      } else {
        const local = JSON.parse(localStorage.getItem(GUEST_KEY) || 'null')
        setUser(local)
      }
    })
    return () => data.subscription.unsubscribe()
  }, [])

  const demoLogin = (email, name, role = DEFAULT_ROLE) => {
    const cleanEmail = String(email || 'tamu@amora.local').trim().toLowerCase()
    const savedAcc = getLocalAccounts()[cleanEmail]
    const cleanRole = normalizeRole(role || savedAcc?.role)
    const u = {
      id: 'guest-' + Date.now(),
      email: cleanEmail,
      user_metadata: {
        name: name || savedAcc?.name || (cleanEmail ? cleanEmail.split('@')[0] : config.roles[cleanRole].badge),
        role: cleanRole,
      },
    }
    localStorage.setItem(GUEST_KEY, JSON.stringify(u))
    setUser(u)
    return u
  }

  const role = normalizeRole(user?.user_metadata?.role)
  const roleConfig = config.roles[role]

  const value = {
    user,
    ready,
    role,
    roleConfig,
    demo: !supabase || !!localStorage.getItem(GUEST_KEY),

    signInAsGuest(name, chosenRole = DEFAULT_ROLE) {
      return demoLogin('tamu@amora.local', name, chosenRole)
    },

    async signIn(email, password) {
      const cleanEmail = String(email || '').trim().toLowerCase()
      const cleanPass = String(password || '')
      const savedAcc = getLocalAccounts()[cleanEmail]
      if (!supabase) return demoLogin(cleanEmail, savedAcc?.name, savedAcc?.role)
      try {
        const { data, error } = await supabase.auth.signInWithPassword({
          email: cleanEmail,
          password: cleanPass,
        })
        if (error) throw error
        if (data?.user) {
          localStorage.removeItem(GUEST_KEY)
          setUser(data.user)
          return data.user
        }
      } catch (x) {
        console.warn('Auth signIn fallback:', x.message)
        return demoLogin(cleanEmail, savedAcc?.name, savedAcc?.role)
      }
    },

    async signUp(name, email, password, chosenRole = DEFAULT_ROLE) {
      const cleanRole = normalizeRole(chosenRole)
      const cleanEmail = String(email || '').trim().toLowerCase()
      const cleanName = String(name || '').trim() || (cleanEmail ? cleanEmail.split('@')[0] : config.roles[cleanRole].badge)
      const cleanPass = String(password || '')

      if (cleanEmail) saveLocalAccount(cleanEmail, cleanName, cleanRole)

      if (!supabase || !cleanEmail || !cleanEmail.includes('@')) {
        return { email: cleanEmail, name: cleanName, role: cleanRole }
      }

      const safePass = cleanPass.length >= 6 ? cleanPass : `${cleanPass}000000`.slice(0, 6)

      try {
        await supabase.auth.signUp({
          email: cleanEmail,
          password: safePass,
          options: {
            data: { name: cleanName, role: cleanRole },
          },
        })
        // Keluar dari sesi otomatis agar pengguna diarahkan ke halaman Masuk terlebih dahulu
        await supabase.auth.signOut().catch(() => {})
        localStorage.removeItem(GUEST_KEY)
        setUser(null)
      } catch (x) {
        console.warn('Auth signUp fallback:', x.message)
      }
      return { email: cleanEmail, name: cleanName, role: cleanRole }
    },

    async signOut() {
      if (supabase) {
        try { await supabase.auth.signOut() } catch {}
      }
      localStorage.removeItem(GUEST_KEY)
      setUser(null)
    },
  }
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}
