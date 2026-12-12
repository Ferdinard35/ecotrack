import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Button, ButtonLink } from '../components/Button'
import { Icon } from '../components/Icon'
import { Container, Eyebrow, PageHeader, PageTitle } from '../components/PageHeader'
import { ReportListCard } from '../components/ReportCards'
import { EmptyState, ErrorNotice, SkeletonList } from '../components/States'
import { useAuth, useMeta } from '../hooks'
import { useFetch } from '../hooks/useFetch'
import { getErrorMessage } from '../lib/api'
import { plural } from '../lib/format'
import { paths } from '../routes/paths'
import { categoryService, reportService } from '../services'
import type { Report, ReportSort, ReportStatus } from '../types'

const SORT_LABELS: Record<ReportSort, string> = {
  upvotes: 'Most upvoted',
  recent: 'Newest',
  oldest: 'Oldest',
}

const chip = (active: boolean) =>
  `btn-press h-[38px] shrink-0 rounded-full px-4 text-[13px] ${
    active
      ? 'border border-[#A8DDB8] bg-gradient-to-br from-leaf-300 to-leaf-400 font-bold text-forest-900 shadow-[0_4px_12px_rgb(57_168_120/0.45)]'
      : 'glass font-medium text-white'
  }`

export default function ExploreReportsPage() {
  const { meta } = useMeta()
  const { membership } = useAuth()
  const [params, setParams] = useSearchParams()

  const q = params.get('q') ?? ''
  const category = params.get('category') ?? ''
  const status = (params.get('status') ?? '') as ReportStatus | ''
  const location = params.get('location') ?? ''
  const sort = (params.get('sort') ?? 'upvotes') as ReportSort

  const [search, setSearch] = useState(q)
  const [showFilters, setShowFilters] = useState(Boolean(status || location))
  const [loadingMore, setLoadingMore] = useState(false)
  const [moreError, setMoreError] = useState<string | null>(null)

  function update(key: string, value: string) {
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev)
        if (value) next.set(key, value)
        else next.delete(key)
        return next
      },
      { replace: true },
    )
  }

  // debounce search
  useEffect(() => {
    const id = window.setTimeout(() => {
      if (search.trim() !== q) update('q', search.trim())
    }, 350)
    return () => window.clearTimeout(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search])

  const categories = useFetch(() => categoryService.list(), [])
  const reports = useFetch(
    () => reportService.list({ q, category, status: status || undefined, location, sort }),
    [q, category, status, location, sort],
  )

  async function loadMore() {
    if (!reports.data) return
    setLoadingMore(true)
    setMoreError(null)
    try {
      const next = await reportService.list({ q, category, status: status || undefined, location, sort, page: reports.data.page + 1 })
      reports.setData({ ...next, items: [...reports.data.items, ...next.items] })
    } catch (err) {
      setMoreError(getErrorMessage(err))
    } finally {
      setLoadingMore(false)
    }
  }

  function patchReport(next: Pick<Report, '_id' | 'upvoteCount' | 'hasUpvoted'>) {
    reports.setData((data) =>
      data ? { ...data, items: data.items.map((r) => (r._id === next._id ? { ...r, ...next } : r)) } : data,
    )
  }

  const activeFilters = [status, location].filter(Boolean).length
  const items = reports.data?.items ?? []
  const filtered = Boolean(q || category || status || location)

  return (
    <>
      <PageHeader>
        <div className="flex flex-col gap-1">
          {membership && <Eyebrow>{membership.residence.name}</Eyebrow>}
          <PageTitle>Explore reports</PageTitle>
        </div>

        <div className="flex gap-2.5">
          <label className="flex h-12 flex-1 items-center gap-2.5 rounded-xl bg-white px-3.5 text-muted focus-within:outline-3 focus-within:outline-offset-2 focus-within:outline-gold">
            <Icon name="search" size={18} />
            <span className="sr-only">Search reports</span>
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by title or location"
              className="min-w-0 flex-1 bg-transparent text-sm text-ink outline-none"
            />
          </label>
          <button
            type="button"
            onClick={() => setShowFilters((s) => !s)}
            aria-expanded={showFilters}
            aria-controls="explore-filters"
            aria-label="Filters"
            className="btn-press relative flex size-12 items-center justify-center rounded-xl bg-gradient-to-br from-forest-500 to-[#276448] text-white"
          >
            <Icon name={showFilters ? 'close' : 'filter'} size={18} stroke={2} />
            {activeFilters > 0 && !showFilters && (
              <span className="absolute -top-1 -right-1 flex size-5 items-center justify-center rounded-full bg-gold text-[11px] font-bold text-forest-900">
                {activeFilters}
              </span>
            )}
          </button>
        </div>

        {showFilters && (
          <div id="explore-filters" className="glass flex animate-rise flex-col gap-3 rounded-2xl p-3.5">
            <div className="flex flex-wrap gap-2" role="group" aria-label="Status">
              <button type="button" aria-pressed={!status} className={chip(!status)} onClick={() => update('status', '')}>
                Any status
              </button>
              {meta?.statuses.map((s) => (
                <button key={s.value} type="button" aria-pressed={status === s.value} className={chip(status === s.value)} onClick={() => update('status', s.value)}>
                  {s.label}
                </button>
              ))}
            </div>
            <label className="flex h-11 items-center gap-2.5 rounded-xl bg-white px-3.5 text-forest-650 focus-within:outline-3 focus-within:outline-offset-2 focus-within:outline-gold">
              <Icon name="pin" size={17} />
              <span className="sr-only">Filter by location</span>
              <input
                defaultValue={location}
                onBlur={(e) => update('location', e.target.value.trim())}
                onKeyDown={(e) => e.key === 'Enter' && update('location', e.currentTarget.value.trim())}
                placeholder="Location, e.g. a hall or building"
                className="min-w-0 flex-1 bg-transparent text-sm text-ink outline-none"
              />
            </label>
          </div>
        )}

        <div className="no-scrollbar -mr-5 flex gap-2 overflow-x-auto pr-5 md:mr-0 md:flex-wrap md:pr-0" role="group" aria-label="Category">
          <button type="button" aria-pressed={!category} className={chip(!category)} onClick={() => update('category', '')}>
            All
          </button>
          {categories.data?.map((c) => (
            <button key={c._id} type="button" aria-pressed={category === c._id} className={chip(category === c._id)} onClick={() => update('category', c._id)}>
              {c.name}
            </button>
          ))}
        </div>
      </PageHeader>

      <Container className="mt-5 flex flex-col gap-3">
        <div className="flex items-center justify-between text-[13px] text-muted">
          <span className="font-semibold" aria-live="polite">
            {reports.data ? plural(reports.data.total, 'report') : ' '}
          </span>
          <label className="relative flex items-center gap-1 font-bold text-forest-800">
            <span className="sr-only">Sort by</span>
            <select
              value={sort}
              onChange={(e) => update('sort', e.target.value)}
              className="cursor-pointer appearance-none bg-transparent pr-5 outline-none"
            >
              {(meta?.sorts ?? (Object.keys(SORT_LABELS) as ReportSort[])).map((s) => (
                <option key={s} value={s}>
                  {SORT_LABELS[s] ?? s}
                </option>
              ))}
            </select>
            <Icon name="chevronDown" size={14} stroke={2} className="pointer-events-none absolute right-0" />
          </label>
        </div>

        {reports.error ? (
          <ErrorNotice message={reports.error} onRetry={reports.reload} />
        ) : reports.loading ? (
          <SkeletonList count={4} height="h-[104px]" />
        ) : items.length === 0 ? (
          <EmptyState
            title={filtered ? 'No reports match these filters' : 'No reports yet'}
            action={
              !filtered && (
                <ButtonLink to={paths.newReport} variant="primary" size="sm">
                  <Icon name="plus" size={16} stroke={2.4} />
                  Report an issue
                </ButtonLink>
              )
            }
          >
            {filtered ? 'Try another category or clear your search.' : 'Spotted something? Add the first one.'}
          </EmptyState>
        ) : (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {items.map((r, i) => (
              <ReportListCard key={r._id} report={r} onVoteChange={patchReport} style={{ animationDelay: `${Math.min(i, 8) * 50}ms` }} />
            ))}
          </div>
        )}

        {moreError && <ErrorNotice message={moreError} onRetry={loadMore} />}
        {reports.data && reports.data.page < reports.data.totalPages && (
          <Button variant="soft" size="md" onClick={loadMore} loading={loadingMore} className="mx-auto mt-2">
            Show more
          </Button>
        )}
      </Container>
    </>
  )
}
