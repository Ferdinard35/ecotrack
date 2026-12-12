import { render } from '@testing-library/react'
import type { ReactNode } from 'react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { AuthContext, MetaContext, type AuthContextValue, type MetaContextValue } from '../src/context/contexts'
import type { Membership, Meta, ResidenceRole, User } from '../src/types'

export const person: User = { _id: 'u1', name: 'Kofi Mensah', email: 'kofi@test.dev', systemRole: 'user', createdAt: '2026-01-01T00:00:00Z' }
export const platformUser: User = { ...person, _id: 'p1', name: 'EcoTrack Admin', systemRole: 'superuser' }

export function membershipAs(role: ResidenceRole): Membership {
  return {
    _id: 'm1',
    role,
    joinedAt: '2026-01-02T00:00:00Z',
    residence: { _id: 'r1', name: 'Akuafo Hall', slug: 'akuafo-hall', description: '', verified: true, radiusMeters: 300 },
  } as Membership
}

const noop = async () => {}

// a signed-in (or signed-out) user without a real server behind it
export function authAs(user: User | null, membership: Membership | null = null, extra: Partial<AuthContextValue> = {}): AuthContextValue {
  const role = membership?.role ?? null
  return {
    user,
    membership,
    pendingRequest: null,
    initializing: false,
    isSuperuser: user?.systemRole === 'superuser',
    residenceRole: role,
    isResidenceAdmin: role === 'owner' || role === 'admin',
    isOwner: role === 'owner',
    login: async () => user!,
    register: async (_n, email) => ({ email }),
    verifyEmail: async () => user!,
    logout: noop,
    changePassword: noop,
    applySession: () => {},
    refresh: noop,
    ...extra,
  }
}

export function metaWith(upload: Meta['upload']): MetaContextValue {
  return {
    meta: { upload, limits: { passwordMin: 8 } } as unknown as Meta,
    loading: false,
    error: null,
    statusInfo: () => undefined,
    reload: () => {},
  }
}

const defaultMeta = metaWith({ enabled: true, maxSizeMb: 5, acceptedTypes: ['image/jpeg', 'image/png', 'image/webp'] })

interface Options {
  auth?: AuthContextValue
  meta?: MetaContextValue
  // where the router starts, plus optional state
  at?: string
  state?: unknown
  // extra routes so redirects have somewhere to land
  routes?: { path: string; element: ReactNode }[]
  path?: string
}

export function renderPage(ui: ReactNode, { auth = authAs(null), meta = defaultMeta, at = '/', state, routes = [], path = at }: Options = {}) {
  return render(
    <AuthContext.Provider value={auth}>
      <MetaContext.Provider value={meta}>
        <MemoryRouter initialEntries={[{ pathname: at, state }]}>
          <Routes>
            <Route path={path} element={ui} />
            {routes.map((r) => (
              <Route key={r.path} path={r.path} element={r.element} />
            ))}
          </Routes>
        </MemoryRouter>
      </MetaContext.Provider>
    </AuthContext.Provider>,
  )
}
