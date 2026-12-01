import { useCallback, useEffect, useState } from 'react'

// ============================================================================
// Tema (claro/escuro) — Vupia. A classe `.dark` é aplicada no <html>; o script
// inline em `index.html` aplica antes do paint (evita FOUC). Default: claro.
// ============================================================================

export type Theme = 'light' | 'dark'

const STORAGE_KEY = 'vupia-theme'

function readTheme(): Theme {
  if (typeof window === 'undefined') return 'light'
  return window.localStorage.getItem(STORAGE_KEY) === 'dark' ? 'dark' : 'light'
}

export function useTheme() {
  const [theme, setTheme] = useState<Theme>(readTheme)

  useEffect(() => {
    const root = document.documentElement
    root.classList.toggle('dark', theme === 'dark')
    window.localStorage.setItem(STORAGE_KEY, theme)
  }, [theme])

  const toggle = useCallback(() => setTheme((current) => (current === 'dark' ? 'light' : 'dark')), [])

  return { theme, toggle }
}
