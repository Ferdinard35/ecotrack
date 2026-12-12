import { useEffect, useState, type FormEvent } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Button } from '../../components/Button'
import { CharCount, TextArea, TextField } from '../../components/Field'
import { Icon } from '../../components/Icon'
import { Container, Eyebrow, HeaderIconLink, PageHeader, PageTitle } from '../../components/PageHeader'
import { InviteLinkCard, RoleBadge, VerifiedBadge } from '../../components/Residence'
import { ConfirmSheet } from '../../components/Sheet'
import { EmptyState, ErrorNotice, Loading, SkeletonList } from '../../components/States'
import { useToast } from '../../context/ToastProvider'
import { useAuth, useMeta } from '../../hooks'
import { useFetch } from '../../hooks/useFetch'
import { getErrorMessage, getFieldErrors } from '../../lib/api'
import { initials, plural, timeAgo } from '../../lib/format'
import { paths } from '../../routes/paths'
import { currentResidenceService } from '../../services'
import type { CurrentResidence, Resident } from '../../types'
import { CategoriesTab } from './CategoriesTab'

type Tab = 'general' | 'residents' | 'requests' | 'categories'
const TABS: { value: Tab; label: string; ownerOnly?: boolean }[] = [
  { value: 'general', label: 'General' },
  { value: 'residents', label: 'Residents' },
  { value: 'requests', label: 'Requests' },
  { value: 'categories', label: 'Categories', ownerOnly: true },
]

function Avatar({ name }: { name: string }) {
  return (
    <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-forest-800 text-sm font-bold text-leaf-400">
      {initials(name)}
    </span>
  )
}


function GeneralTab({ current, onSaved }: { current: CurrentResidence; onSaved: (c: CurrentResidence) => void }) {
  const { meta } = useMeta()
  const { isOwner, refresh } = useAuth()
  const notify = useToast()
  const r = current.residence
  const [name, setName] = useState(r.name)
  const [description, setDescription] = useState(r.description)
  const [radius, setRadius] = useState(r.radiusMeters ?? meta?.residence.radiusDefault ?? 0)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const limits = meta?.residence

  const dirty = name.trim() !== r.name || description.trim() !== r.description || radius !== r.radiusMeters

  async function save(e: FormEvent) {
    e.preventDefault()
    if (!limits) return
    const trimmed = name.trim()
    if (trimmed.length < limits.nameMin || trimmed.length > limits.nameMax) {
      setErrors({ name: `Use ${limits.nameMin} to ${limits.nameMax} characters` })
      return
    }
    setSaving(true)
    setErrors({})
    setError(null)
    try {
      const updated = await currentResidenceService.update({
        ...(trimmed !== r.name ? { name: trimmed } : {}),
        ...(description.trim() !== r.description ? { description: description.trim() } : {}),
        ...(radius !== r.radiusMeters ? { radiusMeters: radius } : {}),
      })
      onSaved(updated)
      await refresh()
      notify('Residence updated')
    } catch (err) {
      setErrors(getFieldErrors(err))
      setError(getErrorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  async function regenerate() {
    const code = await currentResidenceService.regenerateInvite()
    onSaved({ ...current, residence: { ...r, inviteCode: code } })
    return code
  }

  return (
    <div className="flex flex-col gap-4">
      {r.inviteCode && <InviteLinkCard code={r.inviteCode} onRegenerate={regenerate} />}

      {isOwner && limits ? (
        <form onSubmit={save} noValidate className="card flex flex-col gap-4 p-4 shadow-none">
          <h3 className="text-sm font-bold text-forest-800">Details</h3>
          {error && <ErrorNotice message={error} />}
          <TextField
            label="Name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={limits.nameMax}
            error={errors.name}
            aside={<CharCount value={name} max={limits.nameMax} />}
          />
          <TextArea
            label="Description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={3}
            maxLength={limits.descriptionMax}
            error={errors.description}
            aside={<CharCount value={description} max={limits.descriptionMax} />}
          />
          <div className="flex flex-col gap-2">
            <div className="flex items-baseline justify-between">
              <label htmlFor="radius" className="text-[13px] font-bold text-forest-800">
                Area covered
              </label>
              <span className="text-sm font-bold text-forest-650 tabular-nums">{radius} m radius</span>
            </div>
            <input
              id="radius"
              type="range"
              min={limits.radiusMin}
              max={limits.radiusMax}
              step={50}
              value={radius}
              onChange={(e) => setRadius(Number(e.target.value))}
              className="w-full accent-forest-500"
            />
          </div>
          <Button type="submit" size="md" variant="dark" loading={saving} disabled={!dirty}>
            Save changes
          </Button>
        </form>
      ) : (
        <section className="card flex flex-col gap-2 p-4 shadow-none">
          <h3 className="text-sm font-bold text-forest-800">Details</h3>
          <p className="text-sm text-ink">{r.description || 'No description yet.'}</p>
          <p className="text-xs text-muted">
            {r.radiusMeters} m radius · Only the owner can change these.
          </p>
        </section>
      )}
    </div>
  )
}


type ResidentAction = { kind: 'remove' | 'transfer'; resident: Resident }

function ResidentsTab({ onChanged }: { onChanged: () => void }) {
  const { user, isOwner, refresh } = useAuth()
  const notify = useToast()
  const residents = useFetch(() => currentResidenceService.residents(), [])
  const [busyId, setBusyId] = useState<string | null>(null)
  const [rowError, setRowError] = useState<string | null>(null)
  const [action, setAction] = useState<ResidentAction | null>(null)
  const [actionBusy, setActionBusy] = useState(false)
  const [actionError, setActionError] = useState<string | null>(null)

  async function setRole(m: Resident, role: 'admin' | 'resident') {
    setBusyId(m._id)
    setRowError(null)
    try {
      await currentResidenceService.setRole(m._id, role)
      residents.setData((list) => list?.map((x) => (x._id === m._id ? { ...x, role } : x)) ?? null)
      notify(role === 'admin' ? `${m.user.name} is now an admin` : `${m.user.name} is now a resident`)
    } catch (err) {
      setRowError(getErrorMessage(err))
    } finally {
      setBusyId(null)
    }
  }

  async function confirmAction() {
    if (!action) return
    setActionBusy(true)
    setActionError(null)
    try {
      if (action.kind === 'remove') {
        await currentResidenceService.remove(action.resident._id)
        residents.setData((list) => list?.filter((x) => x._id !== action.resident._id) ?? null)
        notify(`${action.resident.user.name} was removed`)
        onChanged()
      } else {
        await currentResidenceService.transfer(action.resident._id)
        notify(`${action.resident.user.name} is now the owner`)
        // we're an admin now, reload
        await refresh()
        residents.reload()
      }
      setAction(null)
    } catch (err) {
      setActionError(getErrorMessage(err))
    } finally {
      setActionBusy(false)
    }
  }

  if (residents.loading) return <SkeletonList count={4} height="h-16" />
  if (residents.error) return <ErrorNotice message={residents.error} onRetry={residents.reload} />
  const list = residents.data ?? []

  return (
    <>
      {rowError && <ErrorNotice message={rowError} />}
      <ul className="flex flex-col gap-2.5">
        {list.map((m) => {
          const isMe = m.user._id === user?._id
          // admins can only remove residents
          const canRemove = !isMe && m.role !== 'owner' && (isOwner || m.role === 'resident')
          return (
            <li key={m._id} className="card flex flex-col gap-3 rounded-2xl p-3.5 shadow-none sm:flex-row sm:items-center">
              <div className="flex min-w-0 flex-1 items-center gap-3">
                <Avatar name={m.user.name} />
                <div className="flex min-w-0 flex-col gap-0.5">
                  <span className="flex flex-wrap items-center gap-2">
                    <span className="truncate text-[15px] font-bold text-forest-800">
                      {m.user.name}
                      {isMe && <span className="font-medium text-muted"> (you)</span>}
                    </span>
                    <RoleBadge role={m.role} />
                  </span>
                  <span className="truncate text-xs text-muted">
                    {m.user.email}
                    {m.joinedAt && ` · joined ${timeAgo(m.joinedAt)}`}
                  </span>
                </div>
              </div>
              {!isMe && (isOwner || canRemove) && m.role !== 'owner' && (
                <div className="flex flex-wrap gap-2 sm:justify-end">
                  {isOwner && (
                    <Button
                      size="sm"
                      variant="soft"
                      className="h-9"
                      loading={busyId === m._id}
                      onClick={() => setRole(m, m.role === 'admin' ? 'resident' : 'admin')}
                    >
                      {m.role === 'admin' ? 'Make resident' : 'Make admin'}
                    </Button>
                  )}
                  {isOwner && (
                    <Button size="sm" variant="soft" className="h-9" onClick={() => setAction({ kind: 'transfer', resident: m })}>
                      Make owner
                    </Button>
                  )}
                  {canRemove && (
                    <Button size="sm" variant="danger-outline" className="h-9" onClick={() => setAction({ kind: 'remove', resident: m })}>
                      Remove
                    </Button>
                  )}
                </div>
              )}
            </li>
          )
        })}
      </ul>

      <ConfirmSheet
        open={action?.kind === 'remove'}
        title={`Remove ${action?.resident.user.name ?? 'resident'}?`}
        message="They lose access to this residence straight away. Their past reports and comments stay."
        confirmLabel="Remove resident"
        busy={actionBusy}
        error={actionError}
        onConfirm={confirmAction}
        onClose={() => {
          setAction(null)
          setActionError(null)
        }}
      />
      <ConfirmSheet
        open={action?.kind === 'transfer'}
        title={`Make ${action?.resident.user.name ?? 'them'} the owner?`}
        message="There's only one owner. You'll become an admin and they'll control the residence, including your role."
        confirmLabel="Transfer ownership"
        tone="neutral"
        icon="user"
        busy={actionBusy}
        error={actionError}
        onConfirm={confirmAction}
        onClose={() => {
          setAction(null)
          setActionError(null)
        }}
      />
    </>
  )
}


function RequestsTab({ onChanged }: { onChanged: (approved: boolean) => void }) {
  const notify = useToast()
  const requests = useFetch(() => currentResidenceService.requests(), [])
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  async function decide(id: string, name: string, approve: boolean) {
    setBusy(id)
    setError(null)
    try {
      await (approve ? currentResidenceService.approve(id) : currentResidenceService.reject(id))
      requests.setData((list) => list?.filter((x) => x._id !== id) ?? null)
      notify(approve ? `${name} joined the residence` : `Request from ${name} declined`)
      onChanged(approve)
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setBusy(null)
    }
  }

  if (requests.loading) return <SkeletonList count={2} height="h-16" />
  if (requests.error) return <ErrorNotice message={requests.error} onRetry={requests.reload} />
  const list = requests.data ?? []
  if (list.length === 0) {
    return (
      <EmptyState icon="check" title="No requests waiting">
        People outside your residence&rsquo;s area who ask to join will show up here.
      </EmptyState>
    )
  }

  return (
    <>
      {error && <ErrorNotice message={error} />}
      <ul className="flex flex-col gap-2.5">
        {list.map((req) => (
          <li key={req._id} className="card flex flex-col gap-3 rounded-2xl p-3.5 shadow-none sm:flex-row sm:items-center">
            <div className="flex min-w-0 flex-1 items-center gap-3">
              <Avatar name={req.user.name} />
              <div className="flex min-w-0 flex-col gap-0.5">
                <span className="truncate text-[15px] font-bold text-forest-800">{req.user.name}</span>
                <span className="truncate text-xs text-muted">
                  {req.user.email} · asked {timeAgo(req.requestedAt)}
                </span>
              </div>
            </div>
            <div className="flex gap-2 sm:justify-end">
              <Button size="sm" variant="primary" className="h-9 flex-1 sm:flex-none" loading={busy === req._id} onClick={() => decide(req._id, req.user.name, true)}>
                <Icon name="check" size={15} stroke={2.4} />
                Approve
              </Button>
              <Button size="sm" variant="danger-outline" className="h-9 flex-1 sm:flex-none" disabled={busy === req._id} onClick={() => decide(req._id, req.user.name, false)}>
                Decline
              </Button>
            </div>
          </li>
        ))}
      </ul>
    </>
  )
}


export default function ResidenceSettingsPage() {
  const [params, setParams] = useSearchParams()
  const { isOwner } = useAuth()
  const tabs = TABS.filter((t) => isOwner || !t.ownerOnly)
  const tab = (tabs.find((t) => t.value === params.get('tab'))?.value ?? 'general') as Tab
  const current = useFetch(() => currentResidenceService.get(), [])
  const [counts, setCounts] = useState<{ residents: number; pending: number; categories: number } | null>(null)

  useEffect(() => {
    if (current.data) {
      setCounts({
        residents: current.data.residentCount,
        pending: current.data.pendingCount,
        categories: current.data.pendingCategoryCount ?? 0,
      })
    }
  }, [current.data])

  function selectTab(value: Tab) {
    setParams(value === 'general' ? {} : { tab: value }, { replace: true })
  }

  const r = current.data?.residence

  return (
    <>
      <PageHeader narrow>
        <div className="flex items-center gap-3">
          <HeaderIconLink to={paths.account} label="Back to account" />
          <div className="flex min-w-0 flex-col gap-1">
            <Eyebrow>Residence settings</Eyebrow>
            <PageTitle className="truncate text-[26px] md:text-3xl">{r?.name ?? 'Your residence'}</PageTitle>
          </div>
        </div>
        {r && (
          <div className="flex flex-wrap items-center gap-2 text-[13px] text-mint-100">
            {r.verified && <VerifiedBadge light />}
            {counts && <span>{plural(counts.residents, 'resident')}</span>}
          </div>
        )}
        <div
          role="tablist"
          aria-label="Settings sections"
          className={`grid gap-1 rounded-2xl bg-white/10 p-1 ${tabs.length === 4 ? 'grid-cols-2 sm:grid-cols-4' : 'grid-cols-3'}`}
        >
          {tabs.map((t) => (
            <button
              key={t.value}
              type="button"
              role="tab"
              aria-selected={tab === t.value}
              onClick={() => selectTab(t.value)}
              className={`btn-press flex h-10 min-w-0 items-center justify-center gap-1 rounded-xl px-1 text-[13px] font-bold sm:text-sm ${
                tab === t.value ? 'bg-white text-forest-800' : 'text-mint-100'
              }`}
            >
              <span className="truncate">{t.label}</span>
              {t.value === 'requests' && counts && counts.pending > 0 && (
                <span className="rounded-full bg-gold px-1.5 text-[11px] text-forest-900">{counts.pending}</span>
              )}
              {t.value === 'categories' && counts && counts.categories > 0 && (
                <span className="rounded-full bg-gold px-1.5 text-[11px] text-forest-900">{counts.categories}</span>
              )}
            </button>
          ))}
        </div>
      </PageHeader>

      <Container narrow className="mt-5 flex flex-col gap-3">
        {current.loading ? (
          <Loading />
        ) : current.error || !current.data ? (
          <ErrorNotice message={current.error ?? 'Could not load your residence.'} onRetry={current.reload} />
        ) : tab === 'general' ? (
          <GeneralTab current={current.data} onSaved={(c) => current.setData(c)} />
        ) : tab === 'residents' ? (
          <ResidentsTab onChanged={() => setCounts((c) => c && { ...c, residents: c.residents - 1 })} />
        ) : tab === 'categories' ? (
          <CategoriesTab onPendingChange={(n) => setCounts((c) => c && { ...c, categories: n })} />
        ) : (
          <RequestsTab
            onChanged={(approved) =>
              setCounts((c) => c && { ...c, residents: c.residents + (approved ? 1 : 0), pending: Math.max(0, c.pending - 1) })
            }
          />
        )}
      </Container>
    </>
  )
}
