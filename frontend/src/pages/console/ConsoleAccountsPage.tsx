import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Button } from '../../components/Button'
import { Icon } from '../../components/Icon'
import { Container, PageHeader, PageTitle } from '../../components/PageHeader'
import { RoleBadge } from '../../components/Residence'
import { Avatar } from '../../components/ReportParts'
import { ConfirmSheet } from '../../components/Sheet'
import { EmptyState, ErrorNotice, SkeletonList } from '../../components/States'
import { useToast } from '../../context/ToastProvider'
import { useFetch } from '../../hooks/useFetch'
import { getErrorMessage } from '../../lib/api'
import { plural } from '../../lib/format'
import { paths } from '../../routes/paths'
import { consoleService } from '../../services'
import type { Account, AccountFilter } from '../../types'

const FILTERS: { value: AccountFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'active', label: 'Active' },
  { value: 'suspended', label: 'Suspended' },
  { value: 'unconfirmed', label: 'Unconfirmed' },
]

const dateFormat = new Intl.DateTimeFormat('en', { day: 'numeric', month: 'short', year: 'numeric' })

type Action = { kind: 'suspend' | 'restore' | 'delete' | 'confirm'; account: Account }

export default function ConsoleAccountsPage() {
  const notify = useToast()
  const [params, setParams] = useSearchParams()
  const filter = FILTERS.find((f) => f.value === params.get('filter'))?.value ?? 'all'
  const [search, setSearch] = useState('')
  const [q, setQ] = useState('')
  const [page, setPage] = useState(1)

  const [action, setAction] = useState<Action | null>(null)
  const [confirmEmail, setConfirmEmail] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // wait for typing to stop before searching
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setQ(search.trim())
      setPage(1)
    }, 350)
    return () => window.clearTimeout(timer)
  }, [search])

  const list = useFetch(() => consoleService.accounts({ q, filter, page }), [q, filter, page])

  function selectFilter(value: AccountFilter) {
    setPage(1)
    setParams(value === 'all' ? {} : { filter: value }, { replace: true })
  }

  function open(next: Action) {
    setAction(next)
    setConfirmEmail('')
    setError(null)
  }

  async function confirm() {
    if (!action) return
    const { kind, account } = action
    setBusy(true)
    setError(null)
    try {
      if (kind === 'confirm') {
        await consoleService.confirmEmail(account._id)
        notify(`${account.name}'s email is confirmed. They can log in now.`)
      } else if (kind === 'delete') {
        const { reportsRemoved } = await consoleService.deleteAccount(account._id, confirmEmail.trim())
        notify(reportsRemoved ? `${account.name} and ${plural(reportsRemoved, 'report')} deleted` : `${account.name} deleted`)
      } else {
        await consoleService.setSuspended(account._id, kind === 'suspend')
        notify(kind === 'suspend' ? `${account.name} is suspended` : `${account.name} can log in again`)
      }
      setAction(null)
      list.reload()
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  const emailMatches = action?.kind === 'delete' && confirmEmail.trim().toLowerCase() === action.account.email

  return (
    <>
      <PageHeader>
        <PageTitle>Accounts</PageTitle>
        <div className="relative">
          <Icon name="search" size={18} className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-forest-650" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name or email"
            aria-label="Search accounts"
            className="field h-12 pl-11 text-sm"
          />
        </div>
        <div className="flex flex-wrap gap-2" role="tablist" aria-label="Filter">
          {FILTERS.map((f) => (
            <button
              key={f.value}
              type="button"
              role="tab"
              aria-selected={filter === f.value}
              onClick={() => selectFilter(f.value)}
              className={`btn-press h-9 shrink-0 rounded-full px-4 text-[13px] font-bold ${
                filter === f.value ? 'bg-white text-forest-800' : 'bg-white/10 text-mint-100'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </PageHeader>

      <Container className="mt-5 flex flex-col gap-3">
        {list.error ? (
          <ErrorNotice message={list.error} onRetry={list.reload} />
        ) : list.loading && !list.data ? (
          <SkeletonList count={4} height="h-[120px]" />
        ) : !list.data || list.data.items.length === 0 ? (
          <EmptyState icon="users" title={q ? 'No account matches that search' : filter === 'all' ? 'No accounts yet' : 'Nobody here'}>
            {filter === 'all' && !q ? 'People appear here as soon as they sign up.' : undefined}
          </EmptyState>
        ) : (
          <>
            <p className="text-[13px] text-muted">{plural(list.data.total, 'account')}</p>
            <ul className={`grid grid-cols-1 gap-2.5 md:grid-cols-2 ${list.loading ? 'opacity-60' : ''}`}>
              {list.data.items.map((a, i) => (
                <li key={a._id} className="animate-rise" style={{ animationDelay: `${i * 40}ms` }}>
                  <AccountCard
                    account={a}
                    onSuspend={() => open({ kind: a.suspended ? 'restore' : 'suspend', account: a })}
                    onDelete={() => open({ kind: 'delete', account: a })}
                    onConfirmEmail={() => open({ kind: 'confirm', account: a })}
                  />
                </li>
              ))}
            </ul>
            {list.data.totalPages > 1 && (
              <div className="flex items-center justify-center gap-3">
                <Button size="sm" variant="soft" disabled={page <= 1 || list.loading} onClick={() => setPage((p) => p - 1)}>
                  Previous
                </Button>
                <span className="text-sm text-muted tabular-nums">
                  {list.data.page} / {list.data.totalPages}
                </span>
                <Button size="sm" variant="soft" disabled={page >= list.data.totalPages || list.loading} onClick={() => setPage((p) => p + 1)}>
                  Next
                </Button>
              </div>
            )}
          </>
        )}
      </Container>

      <ConfirmSheet
        open={action?.kind === 'suspend' || action?.kind === 'restore'}
        title={action?.kind === 'restore' ? `Let ${action.account.name} back in?` : `Suspend ${action?.account.name ?? 'this account'}?`}
        message={
          action?.kind === 'restore'
            ? 'They can log in again and everything they had is still there.'
            : 'They are logged out straight away and can’t log back in until you restore the account. Nothing is deleted.'
        }
        confirmLabel={action?.kind === 'restore' ? 'Restore account' : 'Suspend account'}
        tone={action?.kind === 'restore' ? 'neutral' : 'danger'}
        icon={action?.kind === 'restore' ? 'check' : 'lock'}
        busy={busy}
        error={error}
        onConfirm={confirm}
        onClose={() => setAction(null)}
      />

      <ConfirmSheet
        open={action?.kind === 'confirm'}
        title={`Confirm ${action?.account.name ?? 'this'}'s email?`}
        message={`Only do this if you know ${action?.account.email ?? 'the address'} belongs to them, for example when the code never arrived. They can log in straight away.`}
        confirmLabel="Confirm email"
        tone="neutral"
        icon="check"
        busy={busy}
        error={error}
        onConfirm={confirm}
        onClose={() => setAction(null)}
      />

      <ConfirmSheet
        open={action?.kind === 'delete'}
        title={`Delete ${action?.account.name ?? 'this account'}?`}
        message={
          <>
            Their reports, upvotes and comments are deleted for good
            {action?.account.residence?.role === 'owner' && <> and their residence goes to its next longest-serving resident</>}. Type
            their email to confirm.
          </>
        }
        confirmLabel="Delete for good"
        busy={busy}
        error={error}
        confirmDisabled={!emailMatches}
        onConfirm={confirm}
        onClose={() => setAction(null)}
      >
        <input
          value={confirmEmail}
          onChange={(e) => setConfirmEmail(e.target.value)}
          placeholder={action?.account.email}
          aria-label="Email address"
          className="field h-12 text-sm"
          autoComplete="off"
          inputMode="email"
        />
      </ConfirmSheet>
    </>
  )
}

function AccountCard({
  account: a,
  onSuspend,
  onDelete,
  onConfirmEmail,
}: {
  account: Account
  onSuspend: () => void
  onDelete: () => void
  onConfirmEmail: () => void
}) {
  return (
    <div className={`card flex h-full flex-col gap-3 rounded-2xl p-4 shadow-none ${a.suspended ? 'opacity-80' : ''}`}>
      <div className="flex min-w-0 items-start gap-3">
        <Avatar name={a.name} className="size-10 text-sm" />
        <div className="flex min-w-0 flex-col gap-0.5">
          <span className="flex flex-wrap items-center gap-2">
            <span className="truncate text-[15px] font-bold text-forest-800">{a.name}</span>
            {a.suspended && <span className="rounded-full bg-danger-soft px-2 py-0.5 text-[11px] font-bold text-danger">Suspended</span>}
            {!a.emailVerified && (
              <span className="rounded-full bg-gold/30 px-2 py-0.5 text-[11px] font-bold text-forest-900">Email not confirmed</span>
            )}
          </span>
          <span className="truncate text-xs text-muted">{a.email}</span>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-muted">
        {a.residence ? (
          <Link to={paths.consoleResidence(a.residence._id)} className="flex items-center gap-1.5 font-semibold text-forest-650 hover:underline">
            <Icon name="home" size={14} />
            {a.residence.name}
            <RoleBadge role={a.residence.role} className="ml-0.5" />
          </Link>
        ) : (
          <span>No residence</span>
        )}
        <span>· {plural(a.reportCount, 'report')}</span>
        <span>· joined {dateFormat.format(new Date(a.createdAt))}</span>
      </div>

      <div className={`mt-auto grid gap-2 ${a.emailVerified ? 'grid-cols-2 sm:flex' : 'grid-cols-2'}`}>
        {!a.emailVerified && (
          <Button size="sm" variant="dark" className="col-span-2" onClick={onConfirmEmail}>
            <Icon name="check" size={15} stroke={2.2} />
            Confirm email
          </Button>
        )}
        <Button size="sm" variant={a.suspended ? 'soft' : 'outline'} onClick={onSuspend}>
          <Icon name={a.suspended ? 'check' : 'lock'} size={15} />
          {a.suspended ? 'Restore' : 'Suspend'}
        </Button>
        <Button size="sm" variant="danger-outline" onClick={onDelete}>
          <Icon name="trash" size={15} />
          Delete
        </Button>
      </div>
    </div>
  )
}
