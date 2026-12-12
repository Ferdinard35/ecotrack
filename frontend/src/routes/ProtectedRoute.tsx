import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { Loading } from '../components/States'
import { useAuth } from '../hooks'
import { paths } from './paths'

function FullScreenLoading() {
  return (
    <div className="page-bg flex min-h-dvh items-center justify-center">
      <Loading />
    </div>
  )
}

export function ProtectedRoute() {
  const { user, initializing } = useAuth()
  const location = useLocation()

  if (initializing) return <FullScreenLoading />
  if (!user) {
    // intro for the home page, login for deep links
    const to = location.pathname === paths.home ? paths.welcome : paths.login
    return <Navigate to={to} replace state={{ from: location }} />
  }
  return <Outlet />
}

// the platform account never joins a residence, it goes to the residence list instead
export function NotForPlatform() {
  const { isSuperuser } = useAuth()
  if (isSuperuser) return <Navigate to={paths.console} replace />
  return <Outlet />
}

export function RequireResidence() {
  const { membership, isSuperuser } = useAuth()
  if (isSuperuser) return <Navigate to={paths.console} replace />
  if (!membership) return <Navigate to={paths.residenceStart} replace />
  return <Outlet />
}

export function RequireResidenceAdmin() {
  const { membership, isResidenceAdmin } = useAuth()
  if (!membership) return <Navigate to={paths.residenceStart} replace />
  if (!isResidenceAdmin) return <Navigate to={paths.home} replace />
  return <Outlet />
}

export function RequireSuperuser() {
  const { isSuperuser } = useAuth()
  if (!isSuperuser) return <Navigate to={paths.home} replace />
  return <Outlet />
}

export function GuestRoute() {
  const { user, initializing } = useAuth()
  const location = useLocation()
  if (initializing) return <FullScreenLoading />
  // back to where they came from (e.g. an invite link)
  const from = (location.state as { from?: { pathname: string } } | null)?.from?.pathname
  return user ? <Navigate to={from ?? paths.home} replace /> : <Outlet />
}
