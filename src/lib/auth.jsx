import { createContext, useContext, useEffect, useState } from 'react'
import config from '../../config.json'
import { supabase } from './supabase.js'

const GUEST_KEY = config.storageKeys.guestUser
const Ctx = createContext(null)
export const useAuth = () => useContext(Ctx)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    const saved = JSON.parse(localStorage.getItem(GUEST_KEY) || 'null')
    if (saved) {
      setUser(saved)
      setReady(true)
      return
    }
    if (!supabase) {
      setReady(true)
      return
    }
    supabase.auth.getSession().then(({ data }) => {
      if (data.session?.user) {
        setUser(data.session.user)
      }
      setReady(true)
    })
    const { data } = supabase.auth.onAuthStateChange((_, s) => {
      if (s?.user) {
        setUser(s.user)
      } else {
        const local = JSON.parse(localStorage.getItem(GUEST_KEY) || 'null')
        setUser(local)
      }
    })
    return () => data.subscription.unsubscribe()
  }, [])

  const demoLogin = (email, name) => {
    const u = {
      id: 'guest-' + Date.now(),
      email: email || 'tamu@armora.ai',
      user_metadata: { name: name || (email ? email.split('@')[0] : 'Tamu (Tanpa Akun)') }
    }
    localStorage.setItem(GUEST_KEY, JSON.stringify(u))
    setUser(u)
    return u
  }

  const value = {
    user,
    ready,
    demo: !supabase || !!localStorage.getItem(GUEST_KEY),
    signInAsGuest(name) {
      return demoLogin('tamu@armora.ai', name || 'Tamu (Tanpa Akun)')
    },
    async signIn(email, password) {
      if (!supabase) return demoLogin(email)
      try {
        const { error } = await supabase.auth.signInWithPassword({ email, password })
        if (error) throw error
      } catch (x) {
        console.warn('Supabase auth error, falling back to demo mode:', x.message)
        return demoLogin(email)
      }
    },
    async signUp(name, email, password) {
      if (!supabase) return demoLogin(email, name)
      try {
        const { error } = await supabase.auth.signUp({ email, password, options: { data: { name } } })
        if (error) throw error
      } catch (x) {
        console.warn('Supabase auth error, falling back to demo mode:', x.message)
        return demoLogin(email, name)
      }
    },
    async signOut() {
      if (supabase) {
        try { await supabase.auth.signOut() } catch (e) { /* ignore */ }
      }
      localStorage.removeItem(GUEST_KEY)
      setUser(null)
    },
  }
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

