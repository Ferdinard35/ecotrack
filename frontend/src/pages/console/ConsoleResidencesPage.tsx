import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Button, ButtonLink } from '../../components/Button'
import { Icon } from '../../components/Icon'
import { Container, PageHeader, PageTitle } from '../../components/PageHeader'
import { VerifiedBadge } from '../../components/Residence'
import { EmptyState, ErrorNotice, SkeletonList } from '../../components/States'
import { useFetch } from '../../hooks/useFetch'
import { plural } from '../../lib/format'
import { paths } from '../../routes/paths'
import { consoleService } from '../../services'

type Filter = 'all' | 'unverified' | 'verified'
const FILTERS: { value: Filter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'unverified', label: 'Unverified' },
  { value: 'verified', label: 'Verified' },
]

const dateFormat = new Intl.DateTimeFormat('en', { day: 'numeric', month: 'short', year: 'numeric' })

export default function ConsoleResidencesPage() {
  const [params, setParams] = useSearchParams()
  const filter = (FILTERS.find((f) => f.value === params.get('filter'))?.value ?? 'all') as Filter
  const [search, setSearch] = useState(params.get('q') ?? '')
  const [q, setQ] = useState(search.trim())
  const [page, setPage] = useState(1)

  // debounce
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setQ(search.trim())
      setPage(1)
    }, 350)
    return () => window.clearTimeout(timer)
  }, [search])

  const verified = filter === 'all' ? undefined : filter === 'verified'
  const list = useFetch(() => consoleService.residences({ verified, q, page }), [verified, q, page])
  const dupes = useFetch(() => consoleService.duplicates(), [])

  function selectFilter(value: Filter) {
    setPage(1)
    setParams(value === 'all' ? {} : { filter: value }, { replace: true })
  }

  return (
    <>
      <PageHeader>
        <div className="flex items-end justify-between gap-3">
          <div className="flex flex-col gap-1">
            <PageTitle>Residences</PageTitle>
          </div>
          <ButtonLink to={paths.consoleCategories} variant="ghost-light" size="sm" className="h-[38px]">
            <Icon name="tag" size={16} />
            Categories
          </ButtonLink>
        </div>
        <div className="relative">
          <Icon name="search" size={18} className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-forest-650" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name"
            aria-label="Search residences"
            className="field h-12 pl-11 text-sm"
          />
        </div>
        <div className="flex gap-2" role="tablist" aria-label="Filter">
          {FILTERS.map((f) => (
            <button
              key={f.value}
              type="button"
              role="tab"
              aria-selected={filter === f.value}
              onClick={() => selectFilter(f.value)}
              className={`btn-press h-9 rounded-full px-4 text-[13px] font-bold ${
                filter === f.value ? 'bg-white text-forest-800' : 'bg-white/10 text-mint-100'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </PageHeader>

      <Container className="mt-5 flex flex-col gap-6">
        {dupes.data && dupes.data.length > 0 && (
          <section className="flex flex-col gap-2.5 rounded-2xl border border-gold/60 bg-gold/15 p-4">
            <h2 className="flex items-center gap-2 text-sm font-bold text-forest-800">
              <Icon name="alert" size={16} />
              Possible duplicates
            </h2>
            <p className="text-xs text-muted">These residences are less than 200 m apart. Check them and delete the extra one.</p>
            <ul className="flex flex-col gap-2">
              {dupes.data.map((d) => (
                <li key={`${d.a._id}-${d.b._id}`} className="flex flex-wrap items-center gap-x-2 gap-y-1 rounded-xl bg-white px-3 py-2.5 text-sm">
                  <Link to={paths.consoleResidence(d.a._id)} className="font-bold text-forest-800 underline-offset-2 hover:underline">
                    {d.a.name}
                  </Link>
                  <span className="text-muted">and</span>
                  <Link to={paths.consoleResidence(d.b._id)} className="font-bold text-forest-800 underline-offset-2 hover:underline">
                    {d.b.name}
                  </Link>
                  <span className="text-xs text-muted">· {d.distanceMeters} m apart</span>
                </li>
              ))}
            </ul>
          </section>
        )}
        {dupes.error && <ErrorNotice message={dupes.error} onRetry={dupes.reload} />}

        <section className="flex flex-col gap-3" aria-label="Residences">
          {list.error ? (
            <ErrorNotice message={list.error} onRetry={list.reload} />
          ) : list.loading && !list.data ? (
            <SkeletonList count={4} height="h-[84px]" />
          ) : !list.data || list.data.items.length === 0 ? (
            <EmptyState icon="home" title={q ? 'No residence matches that name' : filter === 'unverified' ? 'Nothing waiting for verification' : 'No residences yet'}>
              {filter === 'unverified' && !q ? 'Every residence on EcoTrack has been verified.' : undefined}
            </EmptyState>
          ) : (
            <>
              <p className="text-[13px] text-muted">{plural(list.data.total, 'residence')}</p>
              <ul className={`grid grid-cols-1 gap-2.5 md:grid-cols-2 ${list.loading ? 'opacity-60' : ''}`}>
                {list.data.items.map((r, i) => (
                  <li key={r._id} className="animate-rise" style={{ animationDelay: `${i * 40}ms` }}>
                    <Link to={paths.consoleResidence(r._id)} className="card lift flex h-full flex-col gap-2 rounded-2xl p-4 shadow-none">
                      <span className="flex flex-wrap items-center gap-2">
                        <span className="text-[15px] font-bold text-forest-800">{r.name}</span>
                        {r.verified ? (
                          <VerifiedBadge />
                        ) : (
                          <span className="rounded-full bg-gold/30 px-2 py-0.5 text-[11px] font-bold text-forest-900">Unverified</span>
                        )}
                      </span>
                      <span className="text-xs text-muted">
                        Owner: {r.owner ? r.owner.name : 'none'} · created {dateFormat.format(new Date(r.createdAt))}
                      </span>
                      <span className="flex gap-4 text-xs font-semibold text-forest-650">
                        <span className="flex items-center gap-1">
                          <Icon name="user" size={14} />
                          {plural(r.residentCount, 'resident')}
                        </span>
                        <span className="flex items-center gap-1">
                          <Icon name="list" size={14} />
                          {plural(r.reportCount, 'report')}
                        </span>
                      </span>
                    </Link>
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
        </section>
      </Container>
    </>
  )
}
