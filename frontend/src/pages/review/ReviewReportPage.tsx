import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Button } from '../../components/Button'
import { CharCount, TextArea } from '../../components/Field'
import { Icon } from '../../components/Icon'
import { ActionBar, Container, Eyebrow, HeaderIconLink, PageHeader } from '../../components/PageHeader'
import { ReportPhoto } from '../../components/ReportParts'
import { ErrorNotice, Loading } from '../../components/States'
import { StatusPill, statusTone } from '../../components/StatusPill'
import { useToast } from '../../context/ToastProvider'
import { useMeta } from '../../hooks'
import { useFetch } from '../../hooks/useFetch'
import { getErrorMessage } from '../../lib/api'
import { timeAgo } from '../../lib/format'
import { paths } from '../../routes/paths'
import { reportService } from '../../services'
import type { ReportStatus } from '../../types'

export default function ReviewReportPage() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const notify = useToast()
  const { meta } = useMeta()

  const report = useFetch(() => reportService.get(id), [id])
  const [status, setStatus] = useState<ReportStatus | null>(null)
  const [note, setNote] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (report.data) setStatus(report.data.status)
  }, [report.data])

  const header = (
    <PageHeader narrow>
      <div className="flex items-center gap-3">
        <HeaderIconLink to={paths.review} label="Back to review" />
        <div className="flex flex-col">
          <Eyebrow>Review</Eyebrow>
          <h1 className="font-display text-[22px] font-extrabold tracking-tight md:text-[26px]">Review report</h1>
        </div>
      </div>
    </PageHeader>
  )

  if (report.loading) return <>{header}<Loading /></>
  if (report.error || !report.data) {
    return (
      <>
        {header}
        <Container narrow className="mt-6">
          <ErrorNotice message={report.error ?? 'Report not found'} onRetry={report.reload} />
        </Container>
      </>
    )
  }

  const r = report.data
  const changed = status !== r.status

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    if (!status) return
    if (!changed && !note.trim()) {
      setError('Choose a new status or write a progress note.')
      return
    }
    setSaving(true)
    try {
      if (changed) await reportService.updateStatus(r._id, { status, note: note.trim() || undefined })
      else await reportService.addNote(r._id, note.trim())
      notify(changed ? 'Status updated' : 'Progress note added')
      navigate(paths.review)
    } catch (err) {
      setError(getErrorMessage(err))
      setSaving(false)
    }
  }

  return (
    <>
      {header}
      <Container narrow className="mt-5">
        <form onSubmit={handleSubmit} className="flex animate-rise flex-col gap-[18px]">
          <Link to={paths.report(r._id)} className="card lift flex items-center gap-3 rounded-2xl p-3">
            <ReportPhoto report={r} className="size-[68px] shrink-0 rounded-xl [&>span]:hidden" />
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <span className="text-[15px] leading-snug font-bold text-forest-800">{r.title}</span>
              <span className="text-xs text-muted">
                {r.category.name} · by {r.reporter.name} · {timeAgo(r.createdAt)}
              </span>
              <span className="line-clamp-2 text-xs text-ink/80">{r.description}</span>
            </div>
            <StatusPill status={r.status} className="hidden sm:inline-flex" />
          </Link>

          <fieldset>
            <legend className="mb-2.5 text-[13px] font-bold text-forest-800">Set status</legend>
            <div role="radiogroup" aria-label="Status" className="card divide-y divide-line overflow-hidden rounded-2xl shadow-none">
              {meta?.statuses.map((s) => {
                const active = status === s.value
                // only moves the workflow allows
                const allowed = s.value === r.status || (meta.statusTransitions[r.status] ?? []).includes(s.value)
                return (
                  <button
                    key={s.value}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    disabled={!allowed}
                    onClick={() => setStatus(s.value)}
                    className={`flex min-h-[58px] w-full items-center justify-between gap-3 px-4 py-2.5 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-45 ${
                      active ? 'bg-leaf-400/25' : 'bg-white enabled:hover:bg-mint-50'
                    }`}
                  >
                    <span className="flex items-center gap-3">
                      <span className={`size-3 shrink-0 rounded ${statusTone[s.value].dot} ${s.value === 'verified' ? 'ring-1 ring-forest-600/30' : ''}`} />
                      <span className="flex flex-col gap-0.5">
                        <span className="text-sm font-bold text-forest-800">
                          {s.label}
                          {s.value === r.status && <span className="ml-2 text-[11px] font-semibold text-muted">(current)</span>}
                        </span>
                        <span className="text-xs text-muted">
                          {allowed ? s.description : `Not available from ${meta.statuses.find((x) => x.value === r.status)?.label ?? r.status}`}
                        </span>
                      </span>
                    </span>
                    <span
                      className={`size-[22px] shrink-0 rounded-full bg-white transition-all ${
                        active ? 'border-[7px] border-forest-800' : 'border-2 border-[#7C867C]'
                      }`}
                    />
                  </button>
                )
              })}
            </div>
          </fieldset>

          <TextArea
            label="Progress note"
            placeholder="Visible to residents in the status history"
            rows={3}
            value={note}
            maxLength={meta?.limits.noteMax}
            onChange={(e) => setNote(e.target.value)}
            aside={meta && note.length > 0 && <CharCount value={note} max={meta.limits.noteMax} />}
          />

          {error && <ErrorNotice message={error} />}

          <ActionBar>
            <Button type="submit" loading={saving} className="mx-auto w-full max-w-2xl">
              <Icon name="check" size={18} stroke={2.4} />
              {changed || !note.trim() ? 'Save status' : 'Add note'}
            </Button>
          </ActionBar>
        </form>
      </Container>
    </>
  )
}
