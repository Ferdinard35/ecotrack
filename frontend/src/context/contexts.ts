import { createContext } from 'react'
import type { Membership, Meta, PendingRequest, ResidenceRole, Session, StatusInfo, User } from '../types'

export interface AuthContextValue {
  user: User | null
  membership: Membership | null
  // waiting for approval
  pendingRequest: PendingRequest | null
  // checking the saved token on load
  initializing: boolean
  isSuperuser: boolean
  residenceRole: ResidenceRole | null
  isResidenceAdmin: boolean
  isOwner: boolean
  login: (email: string, password: string) => Promise<User>
  // emails a code, the account works once it's entered
  register: (name: string, email: string, password: string) => Promise<{ email: string }>
  verifyEmail: (email: string, code: string) => Promise<User>
  logout: () => Promise<void>
  // other devices get logged out
  changePassword: (currentPassword: string, newPassword: string) => Promise<void>
  // after a join / leave / create
  applySession: (session: Session) => void
  refresh: () => Promise<void>
}

export const AuthContext = createContext<AuthContextValue | null>(null)

export interface MetaContextValue {
  meta: Meta | null
  loading: boolean
  error: string | null
  statusInfo: (value: string) => StatusInfo | undefined
  reload: () => void
}

export const MetaContext = createContext<MetaContextValue | null>(null)
