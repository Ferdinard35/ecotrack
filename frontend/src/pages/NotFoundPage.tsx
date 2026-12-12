import { ButtonLink } from '../components/Button'
import { Contours } from '../components/Decor'
import { Icon } from '../components/Icon'
import { useAuth } from '../hooks'
import { paths } from '../routes/paths'

export default function NotFoundPage() {
  const { user } = useAuth()
  const home = user ? paths.home : paths.welcome

  return (
    <main className="band relative flex min-h-dvh flex-col items-center justify-center gap-4 overflow-hidden px-6 text-center text-white">
      <Contours cx={195} cy={150} rings={9} gap={24} seed={3} opacity={0.22} />
      <span className="relative flex size-16 animate-rise items-center justify-center rounded-2xl bg-gradient-to-br from-leaf-300 to-leaf-400 text-forest-900">
        <Icon name="leaf" size={32} />
      </span>
      <h1 className="relative font-display text-4xl font-extrabold tracking-tight">Nothing grows here</h1>
      <p className="relative max-w-xs text-mint-100">The page you were looking for doesn&rsquo;t exist or has moved.</p>
      <ButtonLink to={home} variant="gold" className="relative mt-2">
        Take me back
      </ButtonLink>
    </main>
  )
}
