import axios from 'axios'
import { useEffect, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { Button } from '../../components/Button'
import { CharCount, TextArea, TextField } from '../../components/Field'
import { Icon } from '../../components/Icon'
import { ActionBar, Container, Eyebrow, HeaderIconLink, PageHeader, PageTitle } from '../../components/PageHeader'
import { PrivacyNote, ResidenceRow } from '../../components/Residence'
import { Sheet } from '../../components/Sheet'
import { ErrorNotice, Loading } from '../../components/States'
import { useToast } from '../../context/ToastProvider'
import { useAuth, useMeta } from '../../hooks'
import { useGeolocation } from '../../hooks/useGeolocation'
import { getErrorMessage, getFieldErrors } from '../../lib/api'
import { paths } from '../../routes/paths'
import { residenceService } from '../../services'
import type { ResidenceListItem } from '../../types'

// a 409 from the API lists the residences that already exist
function duplicatesFrom(err: unknown): ResidenceListItem[] | null {
  if (!axios.isAxiosError(err) || err.response?.status !== 409) return null
  const details = err.response.data?.details as { code?: string; duplicates?: ResidenceListItem[] } | undefined
  return details?.code === 'DUPLICATE_RESIDENCE' ? (details.duplicates ?? []) : null
}

function radiusText(m: number) {
  return m < 1000 ? `${m} m` : `${(m / 1000).toFixed(m % 1000 ? 1 : 0)} km`
}

export default function CreateResidencePage() {
  const { meta } = useMeta()
  const { applySession } = useAuth()
  const navigate = useNavigate()
  const notify = useToast()
  const geo = useGeolocation()

  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [radius, setRadius] = useState<number | null>(null)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  // live check while typing
  const [similar, setSimilar] = useState<ResidenceListItem[]>([])
  // set when the server refuses a duplicate
  const [blocked, setBlocked] = useState<ResidenceListItem[] | null>(null)
  const [joiningId, setJoiningId] = useState<string | null>(null)
  const [joinError, setJoinError] = useState<string | null>(null)

  const limits = meta?.residence
  const radiusValue = radius ?? limits?.radiusDefault ?? 0
  const lng = geo.coords?.lng
  const lat = geo.coords?.lat

  useEffect(() => {
    const trimmed = name.trim()
    if (!limits || trimmed.length < limits.nameMin) {
      setSimilar([])
      return
    }
    let active = true
    const timer = window.setTimeout(() => {
      residenceService
        .checkDuplicates({ name: trimmed, ...(lng !== undefined && lat !== undefined ? { lng, lat } : {}) })
        .then((items) => active && setSimilar(items))
        .catch(() => active && setSimilar([]))
    }, 400)
    return () => {
      active = false
      window.clearTimeout(timer)
    }
  }, [name, lng, lat, limits])

  if (!limits) return <Loading />

  function validate() {
    const next: Record<string, string> = {}
    const trimmed = name.trim()
    if (trimmed.length < limits!.nameMin) next.name = `Use at least ${limits!.nameMin} characters`
    else if (trimmed.length > limits!.nameMax) next.name = `Keep it under ${limits!.nameMax} characters`
    if (description.length > limits!.descriptionMax) next.description = `Keep it under ${limits!.descriptionMax} characters`
    if (!geo.coords) next.location = 'Stand inside the residence and tap “Use my location”'
    setErrors(next)
    return Object.keys(next).length === 0
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    setFormError(null)
    if (!validate() || !geo.coords) return
    setSaving(true)
    try {
      const session = await residenceService.create({
        name: name.trim(),
        description: description.trim() || undefined,
        radiusMeters: radiusValue,
        lng: geo.coords.lng,
        lat: geo.coords.lat,
      })
      applySession(session)
      notify(`${name.trim()} is ready. Invite your neighbours!`)
      navigate(paths.residenceSettings, { replace: true })
    } catch (err) {
      const dupes = duplicatesFrom(err)
      if (dupes) {
        setBlocked(dupes)
      } else {
        setErrors(getFieldErrors(err))
        setFormError(getErrorMessage(err))
      }
    } finally {
      setSaving(false)
    }
  }

  async function joinInstead(r: ResidenceListItem) {
    setJoiningId(r._id)
    setJoinError(null)
    try {
      const { joined, ...session } = await residenceService.requestToJoin(r._id, geo.coords ?? undefined)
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
      setJoiningId(null)
    }
  }

  return (
    <>
      <PageHeader narrow>
        <div className="flex items-center gap-3">
          <HeaderIconLink to={paths.residenceStart} label="Back" />
          <div className="flex flex-col gap-1">
            <Eyebrow>New residence</Eyebrow>
            <PageTitle className="text-[26px] md:text-3xl">Create a residence</PageTitle>
          </div>
        </div>
      </PageHeader>

      <Container narrow className="mt-5">
        <form onSubmit={submit} noValidate className="flex flex-col gap-5">
          {formError && <ErrorNotice message={formError} />}

          <TextField
            label="Name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Hall, hostel or estate name"
            maxLength={limits.nameMax}
            error={errors.name}
            aside={<CharCount value={name} max={limits.nameMax} />}
            autoComplete="off"
          />

          {similar.length > 0 && (
            <section className="flex animate-rise flex-col gap-2.5 rounded-2xl border border-gold/60 bg-gold/15 p-3.5">
              <p className="flex items-center gap-2 text-sm font-bold text-forest-800">
                <Icon name="alert" size={16} />
                Already on EcoTrack?
              </p>
              <p className="text-xs text-muted">Each residence can only exist once. If yours is listed, join it instead.</p>
              <ul className="flex flex-col gap-2">
                {similar.map((r) => (
                  <ResidenceRow
                    key={r._id}
                    residence={r}
                    action={
                      <Button size="sm" variant="dark" loading={joiningId === r._id} onClick={() => joinInstead(r)}>
                        Join
                      </Button>
                    }
                  />
                ))}
              </ul>
              {joinError && !blocked && <p className="text-[13px] font-medium text-danger">{joinError}</p>}
            </section>
          )}

          <TextArea
            label="Description (optional)"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Which buildings or streets does it cover?"
            rows={3}
            maxLength={limits.descriptionMax}
            error={errors.description}
            aside={<CharCount value={description} max={limits.descriptionMax} />}
          />

          <div className="flex flex-col gap-2">
            <span className="text-[13px] font-bold text-forest-800">Location</span>
            <div className="card flex flex-col gap-3 p-3.5 shadow-none sm:flex-row sm:items-center">
              <span className="flex min-w-0 flex-1 items-center gap-3">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-mint-100 text-forest-800">
                  <Icon name="pin" size={20} />
                </span>
                <span className="text-sm text-ink">
                  {geo.status === 'ready' && geo.coords
                    ? `Centre set (accurate to about ${geo.coords.accuracy} m)`
                    : geo.status === 'locating'
                      ? 'Finding you…'
                      : geo.status === 'denied'
                        ? 'Location permission was blocked. Allow it in your browser settings and try again.'
                        : geo.status === 'unavailable'
                          ? 'Could not get your location. Try again outside or near a window.'
                          : 'Stand in the middle of the residence, then use your location.'}
                </span>
              </span>
              <Button
                size="sm"
                variant={geo.status === 'ready' ? 'soft' : 'dark'}
                loading={geo.status === 'locating'}
                onClick={() => void geo.locate()}
              >
                <Icon name="pin" size={16} />
                {geo.status === 'ready' ? 'Update' : 'Use my location'}
              </Button>
            </div>
            {errors.location && <p className="text-[13px] font-medium text-danger">{errors.location}</p>}
            <PrivacyNote>
              This point becomes the centre of the residence so neighbours can find it. Your own position isn&rsquo;t saved to your account.
            </PrivacyNote>
          </div>

          <div className="flex flex-col gap-2">
            <div className="flex items-baseline justify-between">
              <label htmlFor="radius" className="text-[13px] font-bold text-forest-800">
                Area covered
              </label>
              <span className="text-sm font-bold text-forest-650 tabular-nums">{radiusText(radiusValue)} radius</span>
            </div>
            <input
              id="radius"
              type="range"
              min={limits.radiusMin}
              max={limits.radiusMax}
              step={50}
              value={radiusValue}
              onChange={(e) => setRadius(Number(e.target.value))}
              className="w-full accent-forest-500"
            />
            <div className="flex justify-between text-xs text-muted">
              <span>{radiusText(limits.radiusMin)}</span>
              <span>{radiusText(limits.radiusMax)}</span>
            </div>
            <p className="text-xs text-muted">People inside this circle can join straight away. Everyone else sends a request.</p>
          </div>

          <ActionBar>
            <Button type="submit" loading={saving} className="w-full">
              <Icon name="check" size={18} stroke={2.4} />
              Create residence
            </Button>
          </ActionBar>
        </form>
      </Container>

      <Sheet open={blocked !== null} onClose={() => setBlocked(null)} title="This residence already exists">
        <p className="-mt-1 text-sm leading-relaxed text-muted">
          Each residence can only be on EcoTrack once. Did you mean one of these? Join it instead.
        </p>
        <ul className="flex flex-col gap-2">
          {(blocked ?? []).map((r) => (
            <ResidenceRow
              key={r._id}
              residence={r}
              action={
                <Button size="sm" variant="dark" loading={joiningId === r._id} onClick={() => joinInstead(r)}>
                  Join it instead
                </Button>
              }
            />
          ))}
        </ul>
        {joinError && <p className="text-sm font-medium text-danger">{joinError}</p>}
        <Button variant="soft" onClick={() => setBlocked(null)}>
          Change the name
        </Button>
      </Sheet>
    </>
  )
}
