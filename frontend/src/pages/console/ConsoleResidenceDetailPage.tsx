import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Button } from '../../components/Button'
import { Icon } from '../../components/Icon'
import { Container, Eyebrow, HeaderIconLink, PageHeader, PageTitle } from '../../components/PageHeader'
import { ResidenceRow, RoleBadge, VerifiedBadge } from '../../components/Residence'
import { ConfirmSheet } from '../../components/Sheet'
import { EmptyState, ErrorNotice, Loading, SkeletonList } from '../../components/States'
import { useToast } from '../../context/ToastProvider'
import { useFetch } from '../../hooks/useFetch'
import { getErrorMessage } from '../../lib/api'
import { plural, timeAgo } from '../../lib/format'
import { paths } from '../../routes/paths'
import { consoleService } from '../../services'
import type { Resident } from '../../types'

const dateFormat = new Intl.DateTimeFormat('en', { day: 'numeric', month: 'long', year: 'numeric' })

function Fact({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="flex flex-col gap-0.5 rounded-xl bg-mint-50 px-3 py-2.5">
      <span className="text-[11px] font-bold tracking-wide text-muted uppercase">{label}</span>
      <span className="text-sm font-bold break-words text-forest-800">{value}</span>
    </div>
  )
}

type ResidentAction = { kind: 'owner' | 'remove'; resident: Resident }

// residents and join requests of one residence, managed from here
function ManageResidents({ residenceId, onChanged }: { residenceId: string; onChanged: () => void }) {
  const notify = useToast()
  const data = useFetch(() => consoleService.residents(residenceId), [residenceId])
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [action, setAction] = useState<ResidentAction | null>(null)
  const [actionBusy, setActionBusy] = useState(false)
  const [actionError, setActionError] = useState<string | null>(null)

  async function run(key: string, work: () => Promise<unknown>, done: string) {
    setBusy(key)
    setError(null)
    try {
      await work()
      notify(done)
      data.reload()
      onChanged()
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setBusy(null)
    }
  }

  async function confirm() {
    if (!action) return
    setActionBusy(true)
    setActionError(null)
    try {
      const m = action.resident
      if (action.kind === 'owner') {
        await consoleService.setResidentRole(residenceId, m._id, 'owner')
        notify(`${m.user.name} is now the owner`)
      } else {
        await consoleService.removeResident(residenceId, m._id)
        notify(`${m.user.name} was removed`)
      }
      setAction(null)
      data.reload()
      onChanged()
    } catch (err) {
      setActionError(getErrorMessage(err))
    } finally {
      setActionBusy(false)
    }
  }

  const residents = data.data?.residents ?? []
  const requests = data.data?.requests ?? []

  return (
    <section className="flex flex-col gap-3">
      <h2 className="font-display text-[19px] font-bold text-forest-800">Residents</h2>
      {error && <ErrorNotice message={error} />}
      {data.error ? (
        <ErrorNotice message={data.error} onRetry={data.reload} />
      ) : data.loading && !data.data ? (
        <SkeletonList count={3} height="h-16" />
      ) : residents.length === 0 ? (
        <EmptyState icon="user" title="No residents yet">
          Share the invite code, or approve a request below. You can make someone the owner once they&rsquo;ve joined.
        </EmptyState>
      ) : (
        <ul className="flex flex-col gap-2">
          {residents.map((m) => (
            <li key={m._id} className="card flex flex-col gap-3 rounded-2xl p-3.5 shadow-none sm:flex-row sm:items-center">
              <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="flex flex-wrap items-center gap-2">
                  <span className="truncate text-[15px] font-bold text-forest-800">{m.user.name}</span>
                  <RoleBadge role={m.role} />
                </span>
                <span className="truncate text-xs text-muted">{m.user.email}</span>
              </div>
              {m.role !== 'owner' && (
                <div className="flex flex-wrap gap-2 sm:justify-end">
                  <Button
                    size="sm"
                    variant="soft"
                    className="h-9"
                    loading={busy === m._id}
                    onClick={() =>
                      run(
                        m._id,
                        () => consoleService.setResidentRole(residenceId, m._id, m.role === 'admin' ? 'resident' : 'admin'),
                        m.role === 'admin' ? `${m.user.name} is now a resident` : `${m.user.name} is now an admin`,
                      )
                    }
                  >
                    {m.role === 'admin' ? 'Make resident' : 'Make admin'}
                  </Button>
                  <Button size="sm" variant="soft" className="h-9" onClick={() => setAction({ kind: 'owner', resident: m })}>
                    Make owner
                  </Button>
                  <Button size="sm" variant="danger-outline" className="h-9" onClick={() => setAction({ kind: 'remove', resident: m })}>
                    Remove
                  </Button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}

      {requests.length > 0 && (
        <>
          <h3 className="mt-2 text-sm font-bold text-forest-800">Waiting to join</h3>
          <ul className="flex flex-col gap-2">
            {requests.map((q) => (
              <li key={q._id} className="card flex flex-col gap-3 rounded-2xl p-3.5 shadow-none sm:flex-row sm:items-center">
                <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="truncate text-[15px] font-bold text-forest-800">{q.user.name}</span>
                  <span className="truncate text-xs text-muted">
                    {q.user.email} · asked {timeAgo(q.requestedAt)}
                  </span>
                </div>
                <div className="flex gap-2 sm:justify-end">
                  <Button
                    size="sm"
                    className="h-9"
                    loading={busy === q._id}
                    onClick={() => run(q._id, () => consoleService.approve(residenceId, q._id), `${q.user.name} joined`)}
                  >
                    Approve
                  </Button>
                  <Button
                    size="sm"
                    variant="danger-outline"
                    className="h-9"
                    disabled={busy === q._id}
                    onClick={() => run(q._id, () => consoleService.reject(residenceId, q._id), `Request from ${q.user.name} declined`)}
                  >
                    Decline
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}

      <ConfirmSheet
        open={action?.kind === 'owner'}
        title={`Make ${action?.resident.user.name ?? 'them'} the owner?`}
        message="There's one owner per residence. If someone owns it now, they become an admin."
        confirmLabel="Make owner"
        tone="neutral"
        icon="user"
        busy={actionBusy}
        error={actionError}
        onConfirm={confirm}
        onClose={() => setAction(null)}
      />
      <ConfirmSheet
        open={action?.kind === 'remove'}
        title={`Remove ${action?.resident.user.name ?? 'resident'}?`}
        message="They lose access straight away. Their reports and comments stay."
        confirmLabel="Remove resident"
        busy={actionBusy}
        error={actionError}
        onConfirm={confirm}
        onClose={() => setAction(null)}
      />
    </section>
  )
}

export default function ConsoleResidenceDetailPage() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const notify = useToast()
  const detail = useFetch(() => consoleService.residence(id), [id])

  const [toggling, setToggling] = useState(false)
  const [toggleError, setToggleError] = useState<string | null>(null)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [confirmName, setConfirmName] = useState('')
  const [deleting, setDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState<string | null>(null)

  const header = (title: string) => (
    <PageHeader narrow>
      <div className="flex items-center gap-3">
        <HeaderIconLink to={paths.console} label="Back to residences" />
        <div className="flex min-w-0 flex-col gap-1">
          <Eyebrow>Residence</Eyebrow>
          <PageTitle className="text-[26px] md:text-3xl">{title}</PageTitle>
        </div>
      </div>
    </PageHeader>
  )

  if (detail.loading) return <>{header('Residence')}<Loading /></>
  if (detail.error || !detail.data) {
    return (
      <>
        {header('Residence')}
        <Container narrow className="mt-6">
          <ErrorNotice message={detail.error ?? 'Residence not found'} onRetry={detail.reload} />
        </Container>
      </>
    )
  }

  const d = detail.data
  const r = d.residence
  const nameMatches = confirmName.trim().toLowerCase() === r.name.toLowerCase()

  async function toggleVerified() {
    setToggling(true)
    setToggleError(null)
    try {
      const res = await consoleService.setVerified(r._id, !r.verified)
      detail.setData((cur) => cur && { ...cur, residence: { ...cur.residence, verified: res.verified } })
      notify(res.verified ? `${r.name} is verified` : `${r.name} is no longer verified`)
    } catch (err) {
      setToggleError(getErrorMessage(err))
    } finally {
      setToggling(false)
    }
  }

  async function remove() {
    setDeleting(true)
    setDeleteError(null)
    try {
      await consoleService.remove(r._id, confirmName.trim())
      notify(`${r.name} was deleted`)
      navigate(paths.console, { replace: true })
    } catch (err) {
      setDeleteError(getErrorMessage(err))
      setDeleting(false)
    }
  }

  return (
    <>
      {header(r.name)}
      <Container narrow className="mt-5 flex flex-col gap-4">
        <section className="card flex flex-col gap-4 p-4 shadow-none">
          <div className="flex flex-wrap items-center gap-2">
            {r.verified ? (
              <VerifiedBadge />
            ) : (
              <span className="rounded-full bg-gold/30 px-2 py-0.5 text-[11px] font-bold text-forest-900">Unverified</span>
            )}
            <span className="text-xs text-muted">Created {dateFormat.format(new Date(r.createdAt))}</span>
          </div>
          {r.description && <p className="text-sm leading-relaxed text-ink">{r.description}</p>}
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            <Fact label="Owner" value={d.owner ? d.owner.name : 'None'} />
            <Fact label="Residents" value={d.residentCount} />
            <Fact label="Reports" value={d.reportCount} />
            <Fact label="Requests" value={d.pendingCount} />
            <Fact label="Radius" value={`${r.radiusMeters} m`} />
            <Fact label="Invite code" value={r.inviteCode} />
          </div>
          {d.owner && <p className="text-xs text-muted">Owner email: {d.owner.email}</p>}
          {d.admins.length > 0 && <p className="text-xs text-muted">Admins: {d.admins.join(', ')}</p>}
          <a
            href={`https://www.openstreetmap.org/?mlat=${r.location.lat}&mlon=${r.location.lng}#map=16/${r.location.lat}/${r.location.lng}`}
            target="_blank"
            rel="noreferrer"
            className="flex items-center gap-1.5 self-start text-sm font-semibold text-forest-650 underline-offset-2 hover:underline"
          >
            <Icon name="pin" size={15} />
            View on map
          </a>
        </section>

        {toggleError && <ErrorNotice message={toggleError} />}
        <Button variant={r.verified ? 'soft' : 'primary'} loading={toggling} onClick={toggleVerified}>
          <Icon name={r.verified ? 'close' : 'check'} size={18} stroke={2.4} />
          {r.verified ? 'Remove verified badge' : 'Verify residence'}
        </Button>

        <ManageResidents
          residenceId={r._id}
          onChanged={() => void consoleService.residence(id).then(detail.setData).catch(() => {})}
        />

        {d.duplicates.length > 0 && (
          <section className="flex flex-col gap-2.5 rounded-2xl border border-gold/60 bg-gold/15 p-4">
            <h2 className="flex items-center gap-2 text-sm font-bold text-forest-800">
              <Icon name="alert" size={16} />
              Possible duplicates of this residence
            </h2>
            <ul className="flex flex-col gap-2">
              {d.duplicates.map((x) => (
                <ResidenceRow
                  key={x._id}
                  residence={x}
                  action={
                    <Link to={paths.consoleResidence(x._id)} className="text-sm font-bold text-forest-650 underline-offset-2 hover:underline">
                      Open
                    </Link>
                  }
                />
              ))}
            </ul>
          </section>
        )}

        <section className="mt-2 flex flex-col gap-2 rounded-2xl border border-danger/25 bg-danger-soft/40 p-4">
          <h2 className="text-sm font-bold text-danger">Delete residence</h2>
          <p className="text-xs leading-relaxed text-muted">
            Removes the residence, its {plural(d.residentCount, 'resident')}, {plural(d.reportCount, 'report')}, their votes, comments, history and photos. This can&rsquo;t be undone.
          </p>
          <Button
            variant="danger"
            size="md"
            className="self-start"
            onClick={() => {
              setConfirmName('')
              setDeleteError(null)
              setDeleteOpen(true)
            }}
          >
            <Icon name="trash" size={16} />
            Delete residence
          </Button>
        </section>
      </Container>

      <ConfirmSheet
        open={deleteOpen}
        title={`Delete ${r.name}?`}
        message={
          <>
            Everything in this residence is deleted for good: {plural(d.reportCount, 'report')}, photos and {plural(d.residentCount, 'resident')}. Type the residence&rsquo;s name to confirm.
          </>
        }
        confirmLabel="Delete for good"
        busy={deleting}
        error={deleteError}
        confirmDisabled={!nameMatches}
        onConfirm={remove}
        onClose={() => setDeleteOpen(false)}
      >
        <input
          value={confirmName}
          onChange={(e) => setConfirmName(e.target.value)}
          placeholder={r.name}
          aria-label="Residence name"
          className="field h-12 text-sm"
          autoComplete="off"
        />
      </ConfirmSheet>
    </>
  )
}
