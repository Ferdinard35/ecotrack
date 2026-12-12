import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { setNoResidenceHandler, setUnauthorizedHandler } from '../lib/api'
import { tokenStorage } from '../lib/tokenStorage'
import { authService } from '../services'
import type { AuthResponse, Membership, PendingRequest, Session, User } from '../types'
import { AuthContext, type AuthContextValue } from './contexts'

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [membership, setMembership] = useState<Membership | null>(null)
  const [pendingRequest, setPendingRequest] = useState<PendingRequest | null>(null)
  const [initializing, setInitializing] = useState(() => Boolean(tokenStorage.get()))

  const applySession = useCallback((session: Session) => {
    setMembership(session.membership)
    setPendingRequest(session.pendingRequest)
  }, [])

  const clear = useCallback(() => {
    setUser(null)
    setMembership(null)
    setPendingRequest(null)
  }, [])

  const refresh = useCallback(async () => {
    const me = await authService.me()
    setUser(me.user)
    applySession(me)
  }, [applySession])

  // restore the session from the saved token
  useEffect(() => {
    if (!tokenStorage.get()) return
    refresh()
      .catch(() => tokenStorage.clear())
      .finally(() => setInitializing(false))
  }, [refresh])

  useEffect(() => {
    setUnauthorizedHandler(clear)
    // e.g. we got removed from the residence
    setNoResidenceHandler(() => void refresh().catch(() => {}))
    return () => {
      setUnauthorizedHandler(null)
      setNoResidenceHandler(null)
    }
  }, [clear, refresh])

  const signIn = useCallback(
    (res: AuthResponse) => {
      tokenStorage.set(res.token)
      setUser(res.user)
      applySession(res)
      return res.user
    },
    [applySession],
  )

  const login = useCallback(
    async (email: string, password: string) => signIn(await authService.login({ email, password })),
    [signIn],
  )

  const register = useCallback(async (name: string, email: string, password: string) => {
    const res = await authService.register({ name, email, password })
    return { email: res.email }
  }, [])

  const verifyEmail = useCallback(
    async (email: string, code: string) => signIn(await authService.verifyEmail({ email, code })),
    [signIn],
  )

  const logout = useCallback(async () => {
    try {
      await authService.logout()
    } catch {
      /* the token is discarded locally either way */
    }
    tokenStorage.clear()
    clear()
  }, [clear])

  const changePassword = useCallback(
    async (currentPassword: string, newPassword: string) => {
      signIn(await authService.changePassword({ currentPassword, newPassword }))
    },
    [signIn],
  )

  const value = useMemo<AuthContextValue>(() => {
    const residenceRole = membership?.role ?? null
    return {
      user,
      membership,
      pendingRequest,
      initializing,
      isSuperuser: user?.systemRole === 'superuser',
      residenceRole,
      isResidenceAdmin: residenceRole === 'owner' || residenceRole === 'admin',
      isOwner: residenceRole === 'owner',
      login,
      register,
      verifyEmail,
      logout,
      changePassword,
      applySession,
      refresh,
    }
  }, [user, membership, pendingRequest, initializing, login, register, verifyEmail, logout, changePassword, applySession, refresh])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
