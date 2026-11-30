import { useEffect, useState } from 'react'

// Home and workspace share the same persisted preference and storage fallback.
export function useTheme() {
  const [dark, setDark] = useState(() => {
    try { return localStorage.getItem('blastradius-theme') === 'dark' }
    catch { return false }
  })
  useEffect(() => {
    try { localStorage.setItem('blastradius-theme', dark ? 'dark' : 'light') }
    catch { /* Preferences remain usable without storage. */ }
  }, [dark])
  return [dark, setDark] as const
}
