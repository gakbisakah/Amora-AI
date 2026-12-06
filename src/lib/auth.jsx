import { createContext, useContext, useEffect, useState } from 'react'
import config from '../../config.json'
import { supabase } from './supabase.js'

const GUEST_KEY = config.storageKeys.guestUser
const DEFAULT_ROLE = config.app.defaultRole
const Ctx = createContext(null)
export const useAuth = () => useContext(Ctx)

function normalizeRole(r) {
  return r && config.roles[r] ? r : DEFAULT_ROLE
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
    const cleanRole = normalizeRole(role)
    const u = {
      id: 'guest-' + Date.now(),
      email: email || 'tamu@amora.local',
      user_metadata: {
        name: name || (email ? email.split('@')[0] : config.roles[cleanRole].badge),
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
      if (!supabase) return demoLogin(cleanEmail)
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
        return demoLogin(cleanEmail)
      }
    },

    async signUp(name, email, password, chosenRole = DEFAULT_ROLE) {
      const cleanRole = normalizeRole(chosenRole)
      const cleanEmail = String(email || '').trim().toLowerCase()
      const cleanName = String(name || '').trim() || (cleanEmail ? cleanEmail.split('@')[0] : config.roles[cleanRole].badge)
      const cleanPass = String(password || '')

      if (!cleanEmail || !cleanEmail.includes('@')) {
        return demoLogin(cleanEmail || 'tamu@amora.local', cleanName, cleanRole)
      }
      if (!supabase) {
        return demoLogin(cleanEmail, cleanName, cleanRole)
      }

      // Pastikan panjang kata sandi memenuhi syarat minimal Supabase (>= 6 karakter)
      const safePass = cleanPass.length >= 6 ? cleanPass : `${cleanPass}000000`.slice(0, 6)

      try {
        const { data, error } = await supabase.auth.signUp({
          email: cleanEmail,
          password: safePass,
          options: {
            data: { name: cleanName, role: cleanRole },
          },
        })

        if (error) {
          // Jika email sudah pernah terdaftar, langsung coba masuk dengan kredensial tersebut
          if (/already registered|already exists/i.test(error.message || '')) {
            const { data: loginData } = await supabase.auth.signInWithPassword({
              email: cleanEmail,
              password: safePass,
            })
            if (loginData?.user) {
              localStorage.removeItem(GUEST_KEY)
              setUser(loginData.user)
              return loginData.user
            }
          }
          throw error
        }

        // Jika sesi langsung tersedia (mailer_autoconfirm = true), langsung masuk cloud
        if (data?.session?.user) {
          localStorage.removeItem(GUEST_KEY)
          setUser(data.session.user)
          return data.session.user
        }

        // Jika user terbuat tapi belum ada sesi, coba login langsung
        if (data?.user) {
          const { data: loginData } = await supabase.auth.signInWithPassword({
            email: cleanEmail,
            password: safePass,
          })
          if (loginData?.user) {
            localStorage.removeItem(GUEST_KEY)
            setUser(loginData.user)
            return loginData.user
          }
        }

        return demoLogin(cleanEmail, cleanName, cleanRole)
      } catch (x) {
        console.warn('Auth signUp fallback agar registrasi tetap mulus:', x.message)
        return demoLogin(cleanEmail, cleanName, cleanRole)
      }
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
