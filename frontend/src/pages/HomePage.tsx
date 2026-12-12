import { Link } from 'react-router-dom'
import { ButtonLink } from '../components/Button'
import { ResidenceOverview } from '../components/ResidenceOverview'
import { Container, PageHeader } from '../components/PageHeader'
import { VerifiedBadge } from '../components/Residence'
import { FeaturedReportCard, ReportRow } from '../components/ReportCards'
import { Icon } from '../components/Icon'
import { Avatar } from '../components/ReportParts'
import { EmptyState, ErrorNotice, SkeletonList } from '../components/States'
import { useAuth } from '../hooks'
import { useFetch } from '../hooks/useFetch'
import { firstName, greeting, timeAgo } from '../lib/format'
import { paths } from '../routes/paths'
import { reportService, statsService } from '../services'

export default function HomePage() {
  const { user, membership } = useAuth()

  const stats = useFetch(() => statsService.get(), [])
  const top = useFetch(() => reportService.list({ sort: 'upvotes', limit: 1 }), [])
  const recent = useFetch(() => reportService.list({ sort: 'recent', limit: 5 }), [])

  if (!user || !membership) return null

  const featured = top.data?.items[0]
  const hasVotes = featured && featured.upvoteCount > 0

  return (
    <>
      <PageHeader>
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 flex-col gap-0.5">
            <span className="text-[13px] text-mint-100">{greeting()},</span>
            <h1 className="font-display text-[28px] font-extrabold tracking-tight md:text-4xl">{firstName(user.name)}</h1>
            <span className="mt-1 flex flex-wrap items-center gap-2 text-sm font-semibold text-mint-100">
              <span className="flex min-w-0 items-center gap-1.5">
                <Icon name="home" size={15} className="shrink-0 text-leaf-400" />
                <span className="truncate">{membership.residence.name}</span>
              </span>
              {membership.residence.verified && <VerifiedBadge light />}
            </span>
          </div>
          <Link
            to={paths.account}
            aria-label="Your account"
            className="btn-press shrink-0 rounded-full border border-sage/35 bg-white/10 p-1"
          >
            <Avatar name={user.name} className="size-10 bg-gradient-to-br from-leaf-300 to-leaf-400 text-sm text-forest-900" />
          </Link>
        </div>
        {stats.error ? (
          <ErrorNotice message={stats.error} onRetry={stats.reload} />
        ) : stats.data ? (
          <ResidenceOverview stats={stats.data} />
        ) : (
          <div className="glass h-[170px] animate-pulse rounded-[20px]" />
        )}
      </PageHeader>

      <Container className="mt-6 grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:items-start">
        <section className="flex flex-col gap-3">
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="font-display text-[19px] font-bold text-forest-800">Most upvoted</h2>
            <Link to={paths.explore} className="text-[13px] font-bold text-forest-650 hover:underline">
              See all
            </Link>
          </div>
          {top.error ? (
            <ErrorNotice message={top.error} onRetry={top.reload} />
          ) : top.loading ? (
            <SkeletonList count={1} height="h-64" />
          ) : featured && hasVotes ? (
            <FeaturedReportCard report={featured} />
          ) : (
            <EmptyState
              icon="upvote"
              title={featured ? 'No upvotes yet' : 'Nothing reported yet'}
              action={<ButtonLink to={featured ? paths.explore : paths.newReport} variant="primary" size="sm">{featured ? 'Explore reports' : 'Report an issue'}</ButtonLink>}
            >
              {featured
                ? 'Upvote reports that affect you so the biggest problems rise to the top.'
                : 'Spotted a problem around your residence? Be the first to report it.'}
            </EmptyState>
          )}
        </section>

        <section className="flex flex-col gap-3 rounded-[22px] bg-gradient-to-br from-mint-100/95 to-mint-100/55 p-4">
          <h2 className="font-display text-[19px] font-bold text-forest-800">Recent reports</h2>
          {recent.error ? (
            <ErrorNotice message={recent.error} onRetry={recent.reload} />
          ) : recent.loading ? (
            <SkeletonList count={3} height="h-[68px]" />
          ) : recent.data && recent.data.items.length > 0 ? (
            <ul className="flex flex-col gap-2.5">
              {recent.data.items.map((r, i) => (
                <li key={r._id} className="card lift animate-rise rounded-2xl !p-0" style={{ animationDelay: `${i * 60}ms` }}>
                  <ReportRow report={r} meta={`${r.category.name} · ${timeAgo(r.createdAt)}`} />
                </li>
              ))}
            </ul>
          ) : (
            <p className="py-6 text-center text-sm text-muted">New reports will show up here.</p>
          )}
        </section>
      </Container>
    </>
  )
}
