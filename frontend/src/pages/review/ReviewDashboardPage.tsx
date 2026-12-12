import { useEffect, useState } from 'react'
import { ButtonLink } from '../../components/Button'
import { Icon } from '../../components/Icon'
import { Container, Eyebrow, PageHeader, PageTitle } from '../../components/PageHeader'
import { ReportRow } from '../../components/ReportCards'
import { EmptyState, ErrorNotice, SkeletonList } from '../../components/States'
import { statusTone } from '../../components/StatusPill'
import { Link } from 'react-router-dom'
import { useAuth, useMeta } from '../../hooks'
import { useFetch } from '../../hooks/useFetch'
import { plural, timeAgo } from '../../lib/format'
import { paths } from '../../routes/paths'
import { currentResidenceService, reportService, statsService } from '../../services'
import type { ResidenceAdminStats, Stats } from '../../types'

export default function ReviewDashboardPage() {
  const { membership } = useAuth()
  const stats = useFetch(() => statsService.get(), [])
  const people = useFetch(() => currentResidenceService.stats(), [])
  const queue = useFetch(() => reportService.list({ status: 'pending', sort: 'oldest', limit: 10 }), [])

  function refresh() {
    stats.reload()
    people.reload()
    queue.reload()
  }

  return (
    <>
      <PageHeader>
        <div className="flex items-end justify-between gap-3">
          <div className="flex min-w-0 flex-col gap-1">
            <Eyebrow>{membership?.residence.name ?? 'Residence'}</Eyebrow>
            <PageTitle>Review</PageTitle>
          </div>
          <button
            type="button"
            onClick={refresh}
            className="btn-press flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 text-xs font-semibold text-mint-100"
            aria-label="Refresh dashboard"
          >
            <Icon name="refresh" size={14} stroke={2} className={stats.loading ? 'animate-spin' : undefined} />
            {stats.data ? plural(stats.data.total, 'report') : 'Refresh'}
          </button>
        </div>
        {stats.error ? (
          <ErrorNotice message={stats.error} onRetry={stats.reload} />
        ) : stats.data ? (
          <StatGrid stats={stats.data} />
        ) : (
          <div className="grid grid-cols-2 gap-2.5 md:grid-cols-4">
            {[0, 1, 2, 3].map((i) => <div key={i} className="glass h-[106px] animate-pulse rounded-2xl" />)}
          </div>
        )}
      </PageHeader>

      <Container className="mt-6 flex flex-col gap-6">
        {people.data && <PeopleStrip stats={people.data} />}

        <section className="flex flex-col gap-3">
          <div className="flex items-baseline justify-between">
            <h2 className="font-display text-[19px] font-bold text-forest-800">Needs review</h2>
            <span className="text-[13px] text-muted">Oldest first</span>
          </div>
          {queue.error ? (
            <ErrorNotice message={queue.error} onRetry={queue.reload} />
          ) : queue.loading ? (
            <SkeletonList count={3} height="h-[70px]" />
          ) : queue.data && queue.data.items.length > 0 ? (
            <>
              <ul className="card divide-y divide-line overflow-hidden">
                {queue.data.items.map((r, i) => (
                  <li key={r._id} className="animate-rise" style={{ animationDelay: `${i * 50}ms` }}>
                    <ReportRow
                      report={r}
                      href={paths.reviewReport(r._id)}
                      meta={`${r.category.name} · ${plural(r.upvoteCount, 'upvote')} · ${timeAgo(r.createdAt)}`}
                      right={
                        <ButtonLink to={paths.reviewReport(r._id)} size="sm" className="h-[38px] rounded-[10px] text-[13px]">
                          Review
                        </ButtonLink>
                      }
                    />
                  </li>
                ))}
              </ul>
              {queue.data.total > queue.data.items.length && (
                <ButtonLink to={`${paths.explore}?status=pending&sort=oldest`} variant="soft" size="md" className="self-center">
                  See all {queue.data.total} waiting
                </ButtonLink>
              )}
            </>
          ) : (
            <EmptyState icon="check" title="All caught up">
              There are no reports waiting for review.
            </EmptyState>
          )}
        </section>
      </Container>
    </>
  )
}

// links into settings
function PeopleStrip({ stats }: { stats: ResidenceAdminStats }) {
  const { isOwner } = useAuth()
  const items = [
    { label: 'Residents', value: stats.residents, to: `${paths.residenceSettings}?tab=residents` },
    { label: 'Admins', value: stats.admins, to: `${paths.residenceSettings}?tab=residents` },
    { label: 'Join requests', value: stats.pendingRequests, to: `${paths.residenceSettings}?tab=requests`, highlight: stats.pendingRequests > 0 },
  ]
  // only the owner approves categories, so only they see this tile
  if (isOwner) {
    items.push({
      label: 'New categories',
      value: stats.pendingCategories,
      to: `${paths.residenceSettings}?tab=categories`,
      highlight: stats.pendingCategories > 0,
    })
  }
  return (
    <section aria-label="People" className={`grid gap-2.5 ${isOwner ? 'grid-cols-2 sm:grid-cols-4' : 'grid-cols-3'}`}>
      {items.map((item) => (
        <Link
          key={item.label}
          to={item.to}
          className={`card lift flex flex-col gap-1 rounded-2xl p-3.5 shadow-none ${item.highlight ? 'border-gold/70 bg-gold/15' : ''}`}
        >
          <span className="font-display text-2xl leading-none font-extrabold text-forest-800">{item.value}</span>
          <span className="text-xs font-semibold text-muted">{item.label}</span>
        </Link>
      ))}
    </section>
  )
}

function StatGrid({ stats }: { stats: Stats }) {
  const { meta } = useMeta()
  const [ready, setReady] = useState(false)
  useEffect(() => {
    const id = requestAnimationFrame(() => setReady(true))
    return () => cancelAnimationFrame(id)
  }, [])

  const statuses = (meta?.statuses ?? []).filter((s) => s.value !== 'rejected' || stats.byStatus.rejected > 0)

  return (
    <section aria-label="Totals" className="grid grid-cols-2 gap-2.5 md:grid-cols-4 lg:grid-cols-5">
      {statuses.map((s, i) => {
        const count = stats.byStatus[s.value]
        const share = stats.total ? (count / stats.total) * 100 : 0
        const highlight = s.value === 'pending'
        return (
          <div
            key={s.value}
            className={`flex animate-rise flex-col gap-1.5 rounded-2xl p-3.5 ${highlight ? 'border border-gold/55 bg-gold/15' : 'glass'}`}
            style={{ animationDelay: `${i * 70}ms` }}
          >
            <span className="text-xs font-semibold text-mint-100">{highlight ? `${s.label} review` : s.label}</span>
            <span className="font-display text-[32px] leading-none font-extrabold tracking-tight">{count}</span>
            <span className="mt-1 flex h-1.5 overflow-hidden rounded-full bg-white/15">
              <span
                className={statusTone[s.value].dot}
                style={{ width: ready ? `${share}%` : 0, transition: 'width 1s cubic-bezier(0.2, 0.8, 0.2, 1)' }}
              />
            </span>
          </div>
        )
      })}
    </section>
  )
}
