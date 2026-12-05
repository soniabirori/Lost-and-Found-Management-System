import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { api, onSessionChange, refreshSession, setAccessToken } from './api'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [ready, setReady] = useState(false)
  const queryClient = useQueryClient()

  // On page load: one request to see if the secure cookie still holds a session.
  useEffect(() => {
    onSessionChange((data) => setUser(data ? data.user : null))
    refreshSession().finally(() => setReady(true))
  }, [])

  const applySession = useCallback((auth) => {
    setAccessToken(auth.accessToken)
    setUser(auth.user)
  }, [])

  const login = useCallback(async (email, password, mfaCode) => {
    const result = await api.post('/api/auth/login', { email, password, mfaCode: mfaCode || null })
    if (result.mfaRequired) return { mfaRequired: true }
    applySession(result)
    return { mfaRequired: false }
  }, [applySession])

  const register = useCallback(async (data) => {
    applySession(await api.post('/api/auth/register', data))
  }, [applySession])

  const logout = useCallback(async () => {
    try {
      await api.post('/api/auth/logout')
    } catch {
      /* signed out locally anyway */
    }
    setAccessToken(null)
    setUser(null)
    queryClient.clear()
  }, [queryClient])

  return (
    <AuthContext.Provider value={{ user, ready, login, register, logout, applySession, setUser }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  return useContext(AuthContext)
}
