'use client'

import React, { createContext, useContext, useEffect, useState, useCallback, useMemo } from 'react'
import { Settings, getSettings, updateSettings as updateSettingsService } from '@/lib/services/settings.service'

interface SettingsContextValue {
  settings: Settings | null
  loading: boolean
  error: string | null
  updateSettings: (settings: Partial<Settings>) => Promise<{ success: boolean; error: string | null }>
  refreshSettings: () => Promise<void>
}

const SettingsContext = createContext<SettingsContextValue | undefined>(undefined)

// Memory + localStorage SWR cache (10 minutes TTL — settings rarely change)
let settingsCache: Settings | null = null
let cacheTimestamp = 0
const CACHE_TTL = 10 * 60 * 1000 // 10 minutes
const STORAGE_KEY = 'jaspel_settings_cache_v1'

function readPersistedSettings(): { data: Settings; ts: number } | null {
  if (typeof window === 'undefined') return null
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw)
    if (parsed?.data && typeof parsed.ts === 'number') {
      return parsed
    }
  } catch {
    // ignore storage errors
  }
  return null
}

function writePersistedSettings(data: Settings) {
  if (typeof window === 'undefined') return
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ data, ts: Date.now() }))
  } catch {
    // ignore quota errors
  }
}

export function SettingsProvider({ children }: { children: React.ReactNode }) {
  const [settings, setSettings] = useState<Settings | null>(() => settingsCache)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const loadSettings = useCallback(async (forceRefresh = false, silent = false) => {
    try {
      if (!forceRefresh && settingsCache && Date.now() - cacheTimestamp < CACHE_TTL) {
        setSettings(settingsCache)
        return
      }

      if (!silent) setLoading(true)
      const { data, error: fetchError } = await getSettings()

      if (data && !fetchError) {
        settingsCache = data
        cacheTimestamp = Date.now()
        writePersistedSettings(data)
        setSettings(data)
      }
    } catch (err) {
      console.warn('Settings load failed (non-critical):', err)
    } finally {
      if (!silent) setLoading(false)
    }
  }, [])

  const updateSettings = useCallback(async (newSettings: Partial<Settings>) => {
    try {
      setLoading(true)
      const result = await updateSettingsService(newSettings)

      if (result.success) {
        settingsCache = null
        cacheTimestamp = 0
        await loadSettings(true)
        return { success: true, error: null }
      } else {
        setError(result.error)
        return { success: false, error: result.error }
      }
    } catch (err: any) {
      const errorMessage = err.message || 'Gagal memperbarui pengaturan'
      setError(errorMessage)
      return { success: false, error: errorMessage }
    } finally {
      setLoading(false)
    }
  }, [loadSettings])

  const refreshSettings = useCallback(async () => {
    settingsCache = null
    cacheTimestamp = 0
    await loadSettings(true, true)
  }, [loadSettings])

  // Hydrate immediately from localStorage (0ms) and revalidate silently if stale
  useEffect(() => {
    if (typeof window === 'undefined') return

    const persisted = readPersistedSettings()
    if (persisted) {
      settingsCache = persisted.data
      cacheTimestamp = persisted.ts
      setSettings(persisted.data)
      if (Date.now() - persisted.ts >= CACHE_TTL) {
        loadSettings(true, true)
      }
    } else if (!settingsCache) {
      loadSettings(false, true)
    }

    const handleSidebarRefresh = () => {
      settingsCache = null
      cacheTimestamp = 0
      try { localStorage.removeItem(STORAGE_KEY) } catch {}
      loadSettings(true, true)
    }
    window.addEventListener('sidebar-refresh', handleSidebarRefresh)
    return () => window.removeEventListener('sidebar-refresh', handleSidebarRefresh)
  }, [loadSettings])

  const value = useMemo<SettingsContextValue>(() => ({
    settings,
    loading,
    error,
    updateSettings,
    refreshSettings
  }), [settings, loading, error, updateSettings, refreshSettings])

  return (
    <SettingsContext.Provider value={value}>
      {children}
    </SettingsContext.Provider>
  )
}

export function useSettings() {
  const context = useContext(SettingsContext)

  if (context === undefined) {
    throw new Error('useSettings must be used within a SettingsProvider')
  }

  return context
}
