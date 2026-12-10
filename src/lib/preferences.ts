import { useCallback, useEffect, useState } from 'react'
import type { Visibility } from './store'

export type AppPreferences = {
  notificationsEnabled: boolean
  defaultVisibility: Visibility
}

const PREFS_KEY = 'lokara.prefs.v1'
const PREFS_EVENT = 'lokara:prefs-changed'

const DEFAULT_PREFS: AppPreferences = {
  notificationsEnabled: true,
  defaultVisibility: 'PUBLIC',
}

export function loadPreferences(): AppPreferences {
  try {
    const raw = localStorage.getItem(PREFS_KEY)
    if (!raw) return DEFAULT_PREFS
    const parsed = JSON.parse(raw) as Partial<AppPreferences>
    return {
      notificationsEnabled:
        typeof parsed.notificationsEnabled === 'boolean' ? parsed.notificationsEnabled : DEFAULT_PREFS.notificationsEnabled,
      defaultVisibility:
        parsed.defaultVisibility === 'PUBLIC' ||
        parsed.defaultVisibility === 'GENERALIZED' ||
        parsed.defaultVisibility === 'RESTRICTED'
          ? parsed.defaultVisibility
          : DEFAULT_PREFS.defaultVisibility,
    }
  } catch {
    return DEFAULT_PREFS
  }
}

export function savePreferences(next: AppPreferences): void {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(next))
    window.dispatchEvent(new CustomEvent(PREFS_EVENT))
  } catch {
    /* abaikan error penyimpanan */
  }
}

export function usePreferences() {
  const [prefs, setPrefs] = useState<AppPreferences>(loadPreferences)

  useEffect(() => {
    const sync = () => setPrefs(loadPreferences())
    window.addEventListener(PREFS_EVENT, sync)
    window.addEventListener('storage', sync)
    return () => {
      window.removeEventListener(PREFS_EVENT, sync)
      window.removeEventListener('storage', sync)
    }
  }, [])

  const updatePreferences = useCallback((patch: Partial<AppPreferences>) => {
    const updated = { ...loadPreferences(), ...patch }
    savePreferences(updated)
    setPrefs(updated)
  }, [])

  return { prefs, updatePreferences }
}
