import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { getErrorMessage } from '../lib/api'
import { metaService } from '../services'
import type { Meta } from '../types'
import { MetaContext, type MetaContextValue } from './contexts'

// statuses, limits etc. come from the API, loaded once
export function MetaProvider({ children }: { children: ReactNode }) {
  const [meta, setMeta] = useState<Meta | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let cancelled = false
    metaService
      .get()
      .then((m) => {
        if (cancelled) return
        setMeta(m)
        setError(null)
      })
      .catch((e) => !cancelled && setError(getErrorMessage(e)))
      .finally(() => !cancelled && setLoading(false))
    return () => {
      cancelled = true
    }
  }, [attempt])

  const reload = useCallback(() => {
    setLoading(true)
    setAttempt((n) => n + 1)
  }, [])

  const value = useMemo<MetaContextValue>(
    () => ({
      meta,
      loading,
      error,
      reload,
      statusInfo: (v) => meta?.statuses.find((s) => s.value === v),
    }),
    [meta, loading, error, reload],
  )

  return <MetaContext.Provider value={value}>{children}</MetaContext.Provider>
}
