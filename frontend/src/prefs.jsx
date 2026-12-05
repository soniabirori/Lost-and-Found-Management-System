import { createContext, useContext, useEffect, useRef, useState } from 'react'
import { api } from './api'
import { useAuth } from './auth'

// Accessibility preferences: theme (light / dark / high contrast) and text size.
// Saved in the browser for everyone, and on the account when signed in.
const PrefsContext = createContext(null)
const STORAGE_KEY = 'lf-prefs'
const DEFAULTS = { theme: 'light', textScale: 100 }

function loadPrefs() {
  try {
    return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}') }
  } catch {
    return DEFAULTS
  }
}

export function PrefsProvider({ children }) {
  const { user, setUser } = useAuth()
  const [prefs, setPrefs] = useState(loadPrefs)
  const saveTimer = useRef(null)

  useEffect(() => {
    document.documentElement.dataset.theme = prefs.theme
    document.documentElement.style.fontSize = `${prefs.textScale}%`
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs))
    } catch {
      /* private mode: ignore */
    }
  }, [prefs])

  // When someone signs in, use the preferences saved on their account.
  useEffect(() => {
    if (user) setPrefs({ theme: user.theme || 'light', textScale: user.textScale || 100 })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id])

  function update(changes) {
    const next = { ...prefs, ...changes }
    next.textScale = Math.min(160, Math.max(80, next.textScale))
    setPrefs(next)
    if (user) {
      clearTimeout(saveTimer.current)
      saveTimer.current = setTimeout(() => {
        api.put('/api/auth/me/preferences', next).then(setUser).catch(() => {})
      }, 700)
    }
  }

  return <PrefsContext.Provider value={{ prefs, update }}>{children}</PrefsContext.Provider>
}

export function usePrefs() {
  return useContext(PrefsContext)
}
