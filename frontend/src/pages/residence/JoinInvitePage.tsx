import { useState } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router-dom'
import { Button, ButtonLink } from '../../components/Button'
import { Contours, Waves } from '../../components/Decor'
import { Icon } from '../../components/Icon'
import { VerifiedBadge } from '../../components/Residence'
import { ErrorNotice, Loading } from '../../components/States'
import { env } from '../../config/env'
import { useToast } from '../../context/ToastProvider'
import { useAuth } from '../../hooks'
import { useFetch } from '../../hooks/useFetch'
import { getErrorMessage } from '../../lib/api'
import { plural } from '../../lib/format'
import { paths } from '../../routes/paths'
import { residenceService } from '../../services'
import { LogoBadge } from '../../components/Logo'
import { EDGE, ScreenEdges } from '../../components/ScreenEdges'

// works logged out too
export default function JoinInvitePage() {
  const { code = '' } = useParams()
  const navigate = useNavigate()
  const location = useLocation()
  const notify = useToast()
  const { user, membership, initializing, isSuperuser, applySession } = useAuth()
  const preview = useFetch(() => residenceService.previewInvite(code), [code])
  const [joining, setJoining] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function join() {
    setJoining(true)
    setError(null)
    try {
      applySession(await residenceService.joinWithInvite(code))
      notify(`Welcome to ${preview.data?.name ?? 'your residence'}!`)
      navigate(paths.home, { replace: true })
    } catch (err) {
      setError(getErrorMessage(err))
      setJoining(false)
    }
  }

  const r = preview.data
  const alreadyHere = membership && r && membership.residence._id === r._id

  return (
    <main className="band relative flex min-h-lvh flex-col items-center justify-center overflow-hidden px-5 pt-[max(3rem,env(safe-area-inset-top))] pb-[max(3rem,env(safe-area-inset-bottom))]">
      <ScreenEdges top={EDGE.band} bottom={EDGE.band} className="" />
      <Contours cx={320} cy={60} rings={8} gap={26} seed={2} opacity={0.2} />
      <Contours cx={40} cy={280} rings={6} gap={28} seed={5} color="#52C294" opacity={0.16} />
      <Waves />

      <div className="relative flex w-full max-w-md flex-col items-center gap-5">
        <span className="flex items-center gap-2.5 text-white">
          <LogoBadge className="size-9" />
          <span className="font-display text-xl font-bold tracking-tight">{env.appName}</span>
        </span>

        <div className="w-full animate-rise rounded-[26px] bg-gradient-to-b from-white via-paper to-mint-50 p-6 shadow-[0_12px_32px_rgb(0_0_0/0.25)]">
          {preview.loading || initializing ? (
            <Loading label="Opening invite…" />
          ) : preview.error || !r ? (
            <div className="flex flex-col gap-4">
              <ErrorNotice message={preview.error ?? 'This invite link is not valid.'} />
              <ButtonLink to={user ? paths.residenceStart : paths.login} variant="soft" size="md">
                {user ? 'Find another residence' : 'Go to EcoTrack'}
              </ButtonLink>
            </div>
          ) : (
            <div className="flex flex-col gap-4">
              <span className="text-[11px] font-bold tracking-[0.08em] text-forest-650 uppercase">You&rsquo;re invited to join</span>
              <div className="flex items-start gap-3">
                <span className="flex size-14 shrink-0 items-center justify-center rounded-2xl bg-forest-800 text-leaf-400">
                  <Icon name="home" size={26} stroke={1.8} />
                </span>
                <div className="flex min-w-0 flex-col gap-1">
                  <h1 className="font-display text-2xl leading-tight font-extrabold tracking-tight text-forest-800">{r.name}</h1>
                  <span className="flex flex-wrap items-center gap-2 text-[13px] text-muted">
                    {plural(r.residentCount, 'resident')}
                    {r.verified && <VerifiedBadge />}
                  </span>
                </div>
              </div>
              {r.description && <p className="text-sm leading-relaxed text-ink/90">{r.description}</p>}

              {error && <ErrorNotice message={error} />}

              {!user ? (
                <>
                  <p className="text-[13px] text-muted">Log in or create an account to join.</p>
                  <div className="grid grid-cols-2 gap-2.5">
                    <ButtonLink to={paths.login} state={{ from: location }} variant="soft">
                      Log in
                    </ButtonLink>
                    <ButtonLink to={paths.register} state={{ from: location }}>
                      Sign up
                    </ButtonLink>
                  </div>
                </>
              ) : isSuperuser ? (
                <>
                  <p className="text-[13px] leading-relaxed text-muted">
                    Your account doesn&rsquo;t join residences, but you can open this one and look after it.
                  </p>
                  <ButtonLink to={paths.consoleResidence(r._id)} variant="soft">
                    Open residence
                  </ButtonLink>
                </>
              ) : alreadyHere ? (
                <>
                  <p className="text-sm font-semibold text-forest-650">You already live here.</p>
                  <ButtonLink to={paths.home}>Go to {r.name}</ButtonLink>
                </>
              ) : membership ? (
                <>
                  <p className="text-[13px] leading-relaxed text-muted">
                    You&rsquo;re a resident of <strong className="text-forest-800">{membership.residence.name}</strong>. You can only belong to one residence at a time, so leave it first from your Account page.
                  </p>
                  <ButtonLink to={paths.account} variant="soft">
                    Go to Account
                  </ButtonLink>
                </>
              ) : (
                <Button onClick={join} loading={joining}>
                  <Icon name="check" size={18} stroke={2.4} />
                  Join {r.name}
                </Button>
              )}
            </div>
          )}
        </div>
      </div>
    </main>
  )
}
