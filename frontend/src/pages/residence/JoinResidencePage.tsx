import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Button, ButtonLink } from '../../components/Button'
import { Icon } from '../../components/Icon'
import { Container, Eyebrow, HeaderIconLink, PageHeader, PageTitle } from '../../components/PageHeader'
import { PrivacyNote, ResidenceRow } from '../../components/Residence'
import { EmptyState, ErrorNotice, SkeletonList } from '../../components/States'
import { useToast } from '../../context/ToastProvider'
import { useAuth } from '../../hooks'
import { useGeolocation } from '../../hooks/useGeolocation'
import { getErrorMessage } from '../../lib/api'
import { paths } from '../../routes/paths'
import { residenceService } from '../../services'
import type { ResidenceListItem } from '../../types'

interface ListState {
  items: ResidenceListItem[]
  loading: boolean
  error: string | null
}

const EMPTY: ListState = { items: [], loading: false, error: null }

export default function JoinResidencePage() {
  const { pendingRequest, applySession } = useAuth()
  const navigate = useNavigate()
  const notify = useToast()
  const geo = useGeolocation()

  const [nearby, setNearby] = useState<ListState>(EMPTY)
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<ListState>(EMPTY)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [joinError, setJoinError] = useState<string | null>(null)

  async function findNearby() {
    setJoinError(null)
    const coords = await geo.locate()
    if (!coords) return
    setNearby({ items: [], loading: true, error: null })
    try {
      setNearby({ items: await residenceService.nearby({ lng: coords.lng, lat: coords.lat }), loading: false, error: null })
    } catch (err) {
      setNearby({ items: [], loading: false, error: getErrorMessage(err) })
    }
  }

  // debounced search
  useEffect(() => {
    const q = query.trim()
    if (q.length < 2) {
      setResults(EMPTY)
      return
    }
    let active = true
    setResults((r) => ({ ...r, loading: true, error: null }))
    const timer = window.setTimeout(() => {
      residenceService
        .search(q)
        .then((items) => active && setResults({ items, loading: false, error: null }))
        .catch((err) => active && setResults({ items: [], loading: false, error: getErrorMessage(err) }))
    }, 350)
    return () => {
      active = false
      window.clearTimeout(timer)
    }
  }, [query])

  async function join(r: ResidenceListItem) {
    setBusyId(r._id)
    setJoinError(null)
    try {
      const point = geo.coords ? { lng: geo.coords.lng, lat: geo.coords.lat } : undefined
      const { joined, ...session } = await residenceService.requestToJoin(r._id, point)
      applySession(session)
      if (joined) {
        notify(`Welcome to ${r.name}!`)
        navigate(paths.home, { replace: true })
      } else {
        notify(`Request sent to ${r.name}`)
        navigate(paths.residenceStart, { replace: true })
      }
    } catch (err) {
      setJoinError(getErrorMessage(err))
    } finally {
      setBusyId(null)
    }
  }

  function actionFor(r: ResidenceListItem) {
    if (pendingRequest?.residence._id === r._id) {
      return (
        <Button size="sm" variant="soft" disabled>
          Requested
        </Button>
      )
    }
    return (
      <Button size="sm" variant={r.inside ? 'primary' : 'dark'} loading={busyId === r._id} onClick={() => join(r)}>
        {r.inside ? 'Join' : 'Request to join'}
      </Button>
    )
  }

  const searching = query.trim().length >= 2

  return (
    <>
      <PageHeader narrow>
        <div className="flex items-center gap-3">
          <HeaderIconLink to={paths.residenceStart} label="Back" />
          <div className="flex flex-col gap-1">
            <Eyebrow>Residences</Eyebrow>
            <PageTitle className="text-[26px] md:text-3xl">Join a residence</PageTitle>
          </div>
        </div>
        <div className="relative">
          <Icon name="search" size={18} className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-forest-650" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search residences by name"
            aria-label="Search residences by name"
            className="field h-12 pl-11 text-sm"
          />
        </div>
      </PageHeader>

      <Container narrow className="mt-5 flex flex-col gap-4">
        {joinError && <ErrorNotice message={joinError} />}

        {searching ? (
          <section className="flex flex-col gap-3">
            <h2 className="text-sm font-bold text-forest-800">Results for “{query.trim()}”</h2>
            {results.error ? (
              <ErrorNotice message={results.error} />
            ) : results.loading ? (
              <SkeletonList count={2} height="h-20" />
            ) : results.items.length === 0 ? (
              <EmptyState icon="search" title="No residence with that name" action={<ButtonLink to={paths.residenceCreate} size="sm" variant="dark">Create it</ButtonLink>}>
                Check the spelling, or create it if it isn&rsquo;t on EcoTrack yet.
              </EmptyState>
            ) : (
              <ul className="flex flex-col gap-2.5">
                {results.items.map((r) => (
                  <ResidenceRow key={r._id} residence={r} action={actionFor(r)} />
                ))}
              </ul>
            )}
            {!geo.coords && results.items.length > 0 && (
              <p className="text-xs text-muted">
                Without your location, joining sends a request to the residence&rsquo;s owner or admins.
              </p>
            )}
          </section>
        ) : (
          <section className="flex flex-col gap-3">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-sm font-bold text-forest-800">Residences near you</h2>
              {geo.status === 'ready' && (
                <Button size="sm" variant="soft" className="h-9" onClick={findNearby} loading={nearby.loading}>
                  <Icon name="refresh" size={15} />
                  Refresh
                </Button>
              )}
            </div>
            <PrivacyNote />

            {geo.status === 'idle' && (
              <Button variant="dark" onClick={findNearby}>
                <Icon name="pin" size={18} />
                Use my location
              </Button>
            )}
            {geo.status === 'locating' && <SkeletonList count={2} height="h-20" />}
            {(geo.status === 'denied' || geo.status === 'unavailable') && (
              <EmptyState
                icon="pin"
                title={geo.status === 'denied' ? 'Location is blocked' : 'Couldn’t find you'}
                action={<Button size="sm" variant="soft" onClick={findNearby}>Try again</Button>}
              >
                {geo.status === 'denied'
                  ? 'Allow location for this site in your browser, or search by name above and send a join request.'
                  : 'Try again near a window, or search by name above and send a join request.'}
              </EmptyState>
            )}
            {geo.status === 'ready' &&
              (nearby.error ? (
                <ErrorNotice message={nearby.error} onRetry={findNearby} />
              ) : nearby.loading ? (
                <SkeletonList count={2} height="h-20" />
              ) : nearby.items.length === 0 ? (
                <EmptyState icon="home" title="No residences near you yet" action={<ButtonLink to={paths.residenceCreate} size="sm" variant="dark">Create one</ButtonLink>}>
                  Be the first: create your residence and invite your neighbours.
                </EmptyState>
              ) : (
                <ul className="flex flex-col gap-2.5">
                  {nearby.items.map((r) => (
                    <ResidenceRow key={r._id} residence={r} action={actionFor(r)} />
                  ))}
                </ul>
              ))}
          </section>
        )}
      </Container>
    </>
  )
}
