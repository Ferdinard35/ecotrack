import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Button, ButtonLink } from '../components/Button'
import { ChangePasswordSheet } from '../components/ChangePasswordSheet'
import { TextField } from '../components/Field'
import { Icon, type IconName } from '../components/Icon'
import { Container, PageHeader, PageTitle } from '../components/PageHeader'
import { InviteLinkCard, RoleBadge, VerifiedBadge } from '../components/Residence'
import { Avatar } from '../components/ReportParts'
import { ConfirmSheet } from '../components/Sheet'
import { EmptyState, ErrorNotice, SkeletonList } from '../components/States'
import { StatusPill } from '../components/StatusPill'
import { useToast } from '../context/ToastProvider'
import { useAuth, useMeta } from '../hooks'
import { useFetch } from '../hooks/useFetch'
import { getErrorCode, getErrorMessage } from '../lib/api'
import { plural, timeAgo } from '../lib/format'
import { paths } from '../routes/paths'
import { currentResidenceService, reportService } from '../services'
import type { Report } from '../types'

export default function MyReportsPage() {
  const { user, logout, membership, isSuperuser } = useAuth()
  const { meta } = useMeta()
  const navigate = useNavigate()
  const notify = useToast()
  const pageSize = meta?.limits.pageSizeMax

  const residenceId = membership?.residence._id
  const reports = useFetch(
    () =>
      residenceId
        ? reportService.list({ mine: true, sort: 'recent', limit: pageSize })
        : Promise.resolve({ items: [], page: 1, limit: 0, total: 0, totalPages: 0 }),
    [pageSize, residenceId],
  )
  const [toDelete, setToDelete] = useState<Report | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState<string | null>(null)
  const [loggingOut, setLoggingOut] = useState(false)
  const [changingPassword, setChangingPassword] = useState(false)

  if (!user) return null

  const items = reports.data?.items ?? []
  const upvotes = items.reduce((sum, r) => sum + r.upvoteCount, 0)

  async function handleLogout() {
    setLoggingOut(true)
    await logout()
    navigate(paths.login, { replace: true })
  }

  async function handleDelete() {
    if (!toDelete) return
    setDeleting(true)
    setDeleteError(null)
    try {
      await reportService.remove(toDelete._id)
      reports.setData((data) =>
        data ? { ...data, total: data.total - 1, items: data.items.filter((r) => r._id !== toDelete._id) } : data,
      )
      notify('Report deleted')
      setToDelete(null)
    } catch (err) {
      setDeleteError(getErrorMessage(err))
    } finally {
      setDeleting(false)
    }
  }

  return (
    <>
      <PageHeader>
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            {isSuperuser ? (
              // platform account: email only, no name
              <>
                <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-leaf-300 to-leaf-400 text-forest-900">
                  <Icon name="user" size={22} />
                </span>
                <span className="truncate text-base font-bold">{user.email}</span>
              </>
            ) : (
              <>
                <Avatar name={user.name} className="size-12 bg-gradient-to-br from-leaf-300 to-leaf-400 font-display text-[17px] font-extrabold text-forest-900" />
                <div className="flex min-w-0 flex-col gap-0.5">
                  <span className="truncate text-base font-bold">{user.name}</span>
                  <span className="truncate text-xs text-mint-100">{user.email}</span>
                </div>
              </>
            )}
          </div>
          <div className="flex shrink-0 gap-2">
            <Button variant="ghost-light" size="sm" onClick={() => setChangingPassword(true)} className="h-[38px]" aria-label="Change password">
              <Icon name="lock" size={16} />
              <span className="hidden sm:inline">Password</span>
            </Button>
            <Button variant="ghost-light" size="sm" onClick={handleLogout} loading={loggingOut} className="h-[38px]">
              <Icon name="logout" size={16} />
              Log out
            </Button>
          </div>
        </div>
        <div className="flex flex-col gap-1">
          <PageTitle>Account</PageTitle>
          {membership && reports.data && (
            <span className="text-sm text-mint-100">
              {plural(reports.data.total, 'report')}
              {upvotes > 0 && <> · {plural(upvotes, 'upvote')} from other residents</>}
            </span>
          )}
        </div>
      </PageHeader>

      <Container className="mt-5 flex flex-col gap-6">
        <ResidenceSection />

        {membership && (
        <section aria-label="Your reports" className="flex flex-col gap-3">
          <h2 className="font-display text-[19px] font-bold text-forest-800">My reports</h2>
          {reports.error ? (
            <ErrorNotice message={reports.error} onRetry={reports.reload} />
          ) : reports.loading ? (
            <SkeletonList count={3} height="h-40" />
          ) : items.length === 0 ? (
            <EmptyState
              icon="leaf"
              title="You haven’t reported anything yet"
              action={
                <ButtonLink to={paths.newReport} variant="primary" size="sm">
                  <Icon name="plus" size={16} stroke={2.4} />
                  Report an issue
                </ButtonLink>
              }
            >
              When you report a problem, you can follow it here until it’s fixed.
            </EmptyState>
          ) : (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {items.map((r, i) => (
                <MyReportCard key={r._id} report={r} index={i} onDelete={() => setToDelete(r)} />
              ))}
            </div>
          )}
        </section>
        )}
      </Container>

      <ChangePasswordSheet open={changingPassword} onClose={() => setChangingPassword(false)} />

      <ConfirmSheet
        open={Boolean(toDelete)}
        title="Delete this report?"
        message="Its upvotes, comments and status history go with it. This can't be undone."
        confirmLabel="Delete report"
        cancelLabel="Keep it"
        busy={deleting}
        error={deleteError}
        onConfirm={handleDelete}
        onClose={() => {
          setToDelete(null)
          setDeleteError(null)
        }}
      />
    </>
  )
}

function ResidenceSection() {
  const { membership, pendingRequest, isResidenceAdmin, isOwner, isSuperuser, applySession } = useAuth()
  const navigate = useNavigate()
  const notify = useToast()
  const [leaving, setLeaving] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  // an owner can't just leave: hand it over, or close it when nobody else lives there
  const [ownerStep, setOwnerStep] = useState<'transfer' | 'close' | null>(null)
  const [confirmName, setConfirmName] = useState('')

  async function ownerLeave() {
    setBusy(true)
    setError(null)
    try {
      applySession(await currentResidenceService.leave())
      navigate(paths.residenceStart, { replace: true })
    } catch (err) {
      const code = getErrorCode(err)
      if (code === 'ONLY_RESIDENT') setOwnerStep('close')
      else if (code === 'TRANSFER_FIRST') setOwnerStep('transfer')
      else notify(getErrorMessage(err), 'error')
    } finally {
      setBusy(false)
    }
  }

  async function closeResidence() {
    setBusy(true)
    setError(null)
    try {
      applySession(await currentResidenceService.close(confirmName.trim()))
      notify('Residence closed. You can start or join another one.')
      navigate(paths.residenceStart, { replace: true })
    } catch (err) {
      setError(getErrorMessage(err))
      setBusy(false)
    }
  }

  async function leave() {
    setBusy(true)
    setError(null)
    try {
      applySession(await currentResidenceService.leave())
      notify('You left the residence')
      navigate(paths.residenceStart, { replace: true })
    } catch (err) {
      setError(getErrorMessage(err))
      setBusy(false)
    }
  }

  const links: ManageLink[] = []
  if (isResidenceAdmin) {
    links.push({ to: paths.residenceSettings, icon: 'filter', label: 'Residence settings' })
    links.push({ to: paths.review, icon: 'dashboard', label: 'Review reports' })
  }
  // the platform account has no residence, it manages all of them
  if (isSuperuser) {
    return (
      <section className="flex flex-col gap-2.5" aria-label="Manage">
        <h2 className="px-1 text-[11px] font-bold tracking-[0.08em] text-forest-650 uppercase">Manage</h2>
        <QuickLinks
          links={[
            { to: paths.console, icon: 'home', label: 'Residences' },
            { to: paths.consoleAccounts, icon: 'users', label: 'Accounts' },
            { to: paths.consoleCategories, icon: 'tag', label: 'Categories' },
          ]}
        />
      </section>
    )
  }

  if (!membership) {
    return (
      <section className="flex flex-col gap-3">
        <div className="card flex flex-col gap-3 p-4 shadow-none">
          <h2 className="text-base font-bold text-forest-800">You&rsquo;re not in a residence</h2>
          <p className="text-sm text-muted">
            {pendingRequest
              ? `Your request to join ${pendingRequest.residence.name} is waiting for approval.`
              : 'Join or create one to report issues and see what your neighbours report.'}
          </p>
          <ButtonLink to={paths.residenceStart} variant="dark" size="md" className="self-start">
            Join or create a residence
          </ButtonLink>
        </div>
        {links.length > 0 && <QuickLinks links={links} />}
      </section>
    )
  }

  const r = membership.residence
  return (
    <section className="flex flex-col gap-3" aria-label="Your residence">
      <div className="card flex flex-col gap-3 p-4 shadow-none">
        <div className="flex items-start gap-3">
          <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-forest-800 text-leaf-400">
            <Icon name="home" size={20} stroke={1.8} />
          </span>
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <span className="text-[11px] font-bold tracking-[0.08em] text-forest-650 uppercase">Your residence</span>
            <span className="flex flex-wrap items-center gap-2">
              <span className="text-base font-bold text-forest-800">{r.name}</span>
              {r.verified && <VerifiedBadge />}
            </span>
            <span className="flex items-center gap-2 text-xs text-muted">
              <RoleBadge role={membership.role} />
              {membership.joinedAt && `Joined ${timeAgo(membership.joinedAt)}`}
            </span>
          </div>
        </div>
        <Button
          variant="danger-outline"
          size="sm"
          className="self-start"
          loading={busy && isOwner && !ownerStep}
          onClick={() => {
            setError(null)
            if (isOwner) ownerLeave()
            else setLeaving(true)
          }}
        >
          <Icon name="logout" size={16} />
          Leave residence
        </Button>
      </div>

      {isResidenceAdmin && r.inviteCode && <InviteLinkCard code={r.inviteCode} />}
      {links.length > 0 && <QuickLinks links={links} />}

      {isOwner ? (
        <>
          <ConfirmSheet
            open={ownerStep === 'transfer'}
            title="Make someone else the owner first"
            message={`Other residents still live in ${r.name}. Make one of them the owner in Residence settings, then you can leave.`}
            confirmLabel="Open residents"
            tone="neutral"
            icon="user"
            onConfirm={() => navigate(`${paths.residenceSettings}?tab=residents`)}
            onClose={() => setOwnerStep(null)}
          />
          <ConfirmSheet
            open={ownerStep === 'close'}
            title={`Close ${r.name}?`}
            message="You're the only resident, so leaving closes the residence. Its reports, photos and history are deleted for good. Type its name to confirm."
            confirmLabel="Close and leave"
            cancelLabel="Keep it"
            icon="trash"
            busy={busy}
            error={error}
            confirmDisabled={confirmName.trim().toLowerCase() !== r.name.toLowerCase()}
            onConfirm={closeResidence}
            onClose={() => {
              setOwnerStep(null)
              setConfirmName('')
              setError(null)
            }}
          >
            <TextField label="Residence name" placeholder={r.name} value={confirmName} onChange={(e) => setConfirmName(e.target.value)} />
          </ConfirmSheet>
        </>
      ) : (
        <ConfirmSheet
          open={leaving}
          title={`Leave ${r.name}?`}
          message="You'll stop seeing its reports. Reports and comments you already posted stay. You can join again later."
          confirmLabel="Leave residence"
          cancelLabel="Stay"
          icon="logout"
          busy={busy}
          error={error}
          onConfirm={leave}
          onClose={() => setLeaving(false)}
        />
      )}
    </section>
  )
}

// shown on reports filed under a category the owner hasn't approved yet
function PendingCategoryNote() {
  return (
    <p className="flex items-start gap-2 rounded-[10px] bg-gold/15 px-3 py-2 text-xs leading-relaxed text-forest-800">
      <Icon name="eye" size={14} stroke={2} className="mt-px shrink-0" />
      Only you and the owner can see this until they approve the new category.
    </p>
  )
}

type ManageLink = { to: string; icon: IconName; label: string }

function QuickLinks({ links }: { links: ManageLink[] }) {
  return (
    <nav aria-label="Manage" className="card divide-y divide-line overflow-hidden shadow-none">
      {links.map((l) => (
        <Link key={l.to} to={l.to} className="flex items-center gap-3 px-4 py-3.5 text-sm font-bold text-forest-800 hover:bg-mint-50">
          <Icon name={l.icon} size={18} className="text-forest-650" />
          <span className="flex-1">{l.label}</span>
          <Icon name="back" size={16} className="rotate-180 text-muted" />
        </Link>
      ))}
    </nav>
  )
}

function MyReportCard({ report, index, onDelete }: { report: Report; index: number; onDelete: () => void }) {
  const { meta } = useMeta()
  const locked = meta?.lockedStatuses.includes(report.status) ?? false

  return (
    <article className="card flex animate-rise flex-col gap-2.5 p-4" style={{ animationDelay: `${Math.min(index, 8) * 60}ms` }}>
      <div className="flex items-center justify-between gap-3">
        <span className="truncate text-[11px] font-bold tracking-[0.05em] text-forest-650 uppercase">{report.category.name}</span>
        <StatusPill status={report.status} />
      </div>
      <Link to={paths.report(report._id)} className="text-base leading-snug font-bold text-forest-800 hover:underline">
        {report.title}
      </Link>
      {report.category.status === 'pending' && <PendingCategoryNote />}
      <span className="text-[13px] text-muted">
        {report.location} · {timeAgo(report.createdAt)} · {plural(report.upvoteCount, 'upvote')}
      </span>
      <div className="mt-auto pt-1">
        {locked ? (
          <p className="flex items-center gap-2 rounded-[10px] bg-sage/40 px-3 py-2 text-xs text-muted">
            <Icon name="lock" size={14} stroke={2} className="shrink-0" />
            {meta?.statuses.find((s) => s.value === report.status)?.label ?? 'Closed'} reports are kept as a record and can&rsquo;t be changed.
          </p>
        ) : (
          <div className="grid grid-cols-2 gap-2">
            <ButtonLink to={paths.editReport(report._id)} variant="dark" size="sm">
              <Icon name="edit" size={16} stroke={2} />
              Edit
            </ButtonLink>
            <Button variant="danger-outline" size="sm" onClick={onDelete}>
              <Icon name="trash" size={16} stroke={2} />
              Delete
            </Button>
          </div>
        )}
      </div>
    </article>
  )
}
