import { ButtonLink } from '../components/Button'
import { Contours } from '../components/Decor'
import { useAuth } from '../hooks'
import { paths } from '../routes/paths'
import { LogoBadge } from '../components/Logo'
import { EDGE, ScreenEdges } from '../components/ScreenEdges'

export default function NotFoundPage() {
  const { user } = useAuth()
  const home = user ? paths.home : paths.login

  return (
    <main className="band relative flex min-h-lvh flex-col items-center justify-center gap-4 overflow-hidden px-6 text-center text-white">
      <ScreenEdges top={EDGE.band} bottom={EDGE.band} className="" />
      <Contours cx={195} cy={150} rings={9} gap={24} seed={3} opacity={0.22} />
      <LogoBadge className="relative size-16 animate-rise" />
      <h1 className="relative font-display text-4xl font-extrabold tracking-tight">Nothing grows here</h1>
      <p className="relative max-w-xs text-mint-100">The page you were looking for doesn&rsquo;t exist or has moved.</p>
      <ButtonLink to={home} variant="gold" className="relative mt-2">
        Take me back
      </ButtonLink>
    </main>
  )
}
