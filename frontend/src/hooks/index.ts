import { useContext } from 'react'
import { AuthContext, MetaContext } from '../context/contexts'

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>')
  return ctx
}

export function useMeta() {
  const ctx = useContext(MetaContext)
  if (!ctx) throw new Error('useMeta must be used inside <MetaProvider>')
  return ctx
}
