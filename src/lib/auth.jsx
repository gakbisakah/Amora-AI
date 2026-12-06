import { createContext, useContext, useEffect, useState } from 'react'
import { supabase } from './supabase.js'

const Ctx = createContext(null)
export const useAuth = () => useContext(Ctx)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    const saved = JSON.parse(localStorage.getItem('sa_user') || 'null')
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
        const local = JSON.parse(localStorage.getItem('sa_user') || 'null')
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
    localStorage.setItem('sa_user', JSON.stringify(u))
    setUser(u)
    return u
  }

  const value = {
    user,
    ready,
    demo: !supabase || !!localStorage.getItem('sa_user'),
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
      localStorage.removeItem('sa_user')
      setUser(null)
    },
  }
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

