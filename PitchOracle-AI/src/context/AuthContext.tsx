import React, { createContext, useContext, useEffect, useState } from 'react'
import { storage } from '../lib/storage'
import { TOKEN_KEY, USER_KEY, type User } from '../lib/api'

type AuthState = {
  user: User | null
  token: string | null
  loading: boolean // true while restoring the saved session
  login: (user: User, token: string) => Promise<void>
  logout: () => Promise<void>
}

const AuthContext = createContext<AuthState | null>(null)

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [token, setToken] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    ;(async () => {
      try {
        const [t, u] = await Promise.all([storage.get(TOKEN_KEY), storage.get(USER_KEY)])
        if (t && u) { setToken(t); setUser(JSON.parse(u)) }
      } finally {
        setLoading(false)
      }
    })()
  }, [])

  const login = async (u: User, t: string) => {
    await storage.set(TOKEN_KEY, t)
    await storage.set(USER_KEY, JSON.stringify(u))
    setUser(u); setToken(t)
  }

  const logout = async () => {
    await storage.remove(TOKEN_KEY)
    await storage.remove(USER_KEY)
    setUser(null); setToken(null)
  }

  return (
    <AuthContext.Provider value={{ user, token, loading, login, logout }}>
      {children}
    </AuthContext.Provider>
  )
}

export const useAuth = () => {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>')
  return ctx
}