import { useRef, useState, type FormEvent } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router-dom'
import { Button, ButtonLink } from '../components/Button'
import { Contours } from '../components/Decor'
import { Icon } from '../components/Icon'
import { RoleBadge } from '../components/Residence'
import { Avatar, CategoryTag, ReportPhoto, useUpvote } from '../components/ReportParts'
import { ErrorNotice, Loading } from '../components/States'
import { StatusPill, statusTone } from '../components/StatusPill'
import { useToast } from '../context/ToastProvider'
import { useAuth, useMeta } from '../hooks'
import { useFetch } from '../hooks/useFetch'
import { getErrorMessage } from '../lib/api'
import { plural, timeAgo } from '../lib/format'
import { paths } from '../routes/paths'
import { commentService, reportService } from '../services'
import type { Comment, Report, StatusHistoryEntry } from '../types'

export default function ReportDetailsPage() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const location = useLocation()
  const commentsRef = useRef<HTMLElement>(null)

  const report = useFetch(() => reportService.get(id), [id])
  const history = useFetch(() => reportService.history(id), [id])
  const comments = useFetch(() => commentService.list(id), [id])

  // "default" = opened directly, nothing to go back to
  const goBack = () => (location.key !== 'default' ? navigate(-1) : navigate(paths.explore))

  if (report.loading) return <Loading label="Loading report…" />
  if (report.error || !report.data) {
    return (
      <div className="mx-auto max-w-2xl px-5 pt-16">
        <ErrorNotice message={report.error ?? 'Report not found'} onRetry={report.reload} />
        <ButtonLink to={paths.explore} variant="soft" size="md" className="mt-4">
          Back to reports
        </ButtonLink>
      </div>
    )
  }

  const r = report.data
  const pending = r.category.status === 'pending'

  return (
    <>
      <div className="mx-auto max-w-3xl md:px-8 md:pt-6">
        <div className="relative">
          <ReportPhoto report={r} className="h-[236px] md:h-[320px] md:rounded-[26px]" />
          <button
            type="button"
            onClick={goBack}
            aria-label="Back"
            className="btn-press absolute top-[max(3rem,env(safe-area-inset-top))] left-4 flex size-11 items-center justify-center rounded-xl bg-white text-forest-800 shadow-[0_4px_12px_rgb(0_0_0/0.2)] md:top-4"
          >
            <Icon name="back" size={20} stroke={2} />
          </button>
        </div>

        <div className="page-bg relative isolate -mt-[26px] flex flex-col gap-4 overflow-hidden rounded-t-[26px] px-5 pt-[22px] pb-6 shadow-[0_-8px_24px_rgb(27_74_53/0.18)] md:mt-5 md:rounded-[26px] md:bg-none md:bg-transparent md:px-0 md:shadow-none">
          <Contours cx={340} cy={60} rings={6} gap={26} seed={5} color="#21865B" opacity={0.14} className="-z-10 md:hidden" />

          <div className="flex items-center justify-between gap-3">
            <CategoryTag category={r.category} />
            <StatusPill status={r.status} />
          </div>

          <div className="flex flex-col gap-2">
            <h1 className="font-display text-[25px] leading-tight font-extrabold tracking-tight text-forest-800 md:text-3xl">{r.title}</h1>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-muted">
              <Avatar name={r.reporter.name} className="size-[26px] text-[11px]" />
              <span>
                Reported by {r.reporter.name} · {timeAgo(r.createdAt)}
              </span>
            </div>
            <p className="flex items-center gap-1.5 text-[13px] font-medium text-forest-650">
              <Icon name="pin" size={15} />
              {r.location}
            </p>
          </div>

          <p className="card rounded-[14px] p-3.5 text-sm leading-relaxed whitespace-pre-line shadow-none">{r.description}</p>

          {pending ? (
            <PendingNotice />
          ) : (
          <div className="flex gap-2.5">
            <UpvoteWide report={r} onChange={(next) => report.setData({ ...r, ...next })} />
            <Button
              variant="outline"
              size="md"
              className="flex-1"
              onClick={() => commentsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
            >
              <Icon name="chat" size={16} />
              {plural(comments.data?.length ?? r.commentCount, 'comment')}
            </Button>
          </div>
          )}

          {!pending && <OwnerActions report={r} />}

          <StatusTimeline entries={history.data} error={history.error} onRetry={history.reload} />

          <section ref={commentsRef} aria-labelledby="comments-title" className="flex scroll-mt-6 flex-col gap-3">
            <h2 id="comments-title" className="font-display text-[19px] font-bold text-forest-800">
              Comments
            </h2>
            {comments.error ? (
              <ErrorNotice message={comments.error} onRetry={comments.reload} />
            ) : comments.loading ? (
              <Loading label="Loading comments…" />
            ) : comments.data && comments.data.length > 0 ? (
              <ul className="flex flex-col gap-2.5">
                {comments.data.map((c) => (
                  <CommentItem
                    key={c._id}
                    comment={c}
                    onDeleted={() => comments.setData((list) => list?.filter((x) => x._id !== c._id) ?? null)}
                  />
                ))}
              </ul>
            ) : (
              <p className="rounded-2xl bg-leaf-400/20 px-4 py-5 text-center text-sm text-muted">
                No comments yet. Add details others might find useful.
              </p>
            )}
          </section>
        </div>
      </div>

      {!pending && <CommentForm reportId={r._id} onAdded={(c) => comments.setData((list) => [...(list ?? []), c])} />}
    </>
  )
}

// the report's category waits for the owner, so nobody can vote or comment yet
function PendingNotice() {
  const { isOwner } = useAuth()
  return (
    <div className="flex flex-col gap-2.5 rounded-2xl border border-gold/60 bg-gold/15 p-3.5 text-sm leading-relaxed text-forest-800">
      <p>
        <strong>Waiting for the owner.</strong> This report uses a new category. Upvotes and comments open once the owner approves it.
      </p>
      {isOwner && (
        <ButtonLink to={`${paths.residenceSettings}?tab=categories`} variant="dark" size="sm" className="self-start">
          Review new categories
        </ButtonLink>
      )}
    </div>
  )
}

function UpvoteWide({ report, onChange }: { report: Report; onChange: (next: Pick<Report, '_id' | 'upvoteCount' | 'hasUpvoted'>) => void }) {
  const { count, voted, toggle, label, bump } = useUpvote(report, onChange)
  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={voted}
      aria-label={label}
      className={`btn-press flex h-12 flex-1 items-center justify-center gap-2 rounded-xl text-sm font-bold ${
        voted
          ? 'border-[1.5px] border-forest-600 bg-gradient-to-br from-forest-500 to-[#276448] text-white'
          : 'border-[1.5px] border-forest-800 bg-leaf-400/25 text-forest-800'
      }`}
    >
      <Icon key={bump} name="upvote" size={16} stroke={2.2} className={bump ? 'animate-pop' : undefined} />
      {voted ? 'Upvoted' : 'Upvote'} · <span className="tabular-nums">{count}</span>
    </button>
  )
}

function OwnerActions({ report }: { report: Report }) {
  const { user, isResidenceAdmin } = useAuth()
  const { meta } = useMeta()
  const isOwner = user?._id === report.reporter._id
  const locked = meta?.lockedStatuses.includes(report.status) ?? false

  if (!isResidenceAdmin && !isOwner) return null
  return (
    <div className="flex flex-wrap gap-2.5">
      {isResidenceAdmin && (
        <ButtonLink to={paths.reviewReport(report._id)} variant="primary" size="md" className="flex-1">
          <Icon name="refresh" size={16} />
          Update status
        </ButtonLink>
      )}
      {isOwner && !locked && (
        <ButtonLink to={paths.editReport(report._id)} variant="soft" size="md" className="flex-1">
          <Icon name="edit" size={16} />
          Edit report
        </ButtonLink>
      )}
    </div>
  )
}

function StatusTimeline({ entries, error, onRetry }: { entries: StatusHistoryEntry[] | null; error: string | null; onRetry: () => void }) {
  const { statusInfo } = useMeta()
  const newestFirst = entries ? [...entries].reverse() : []

  return (
    <section className="band relative isolate flex flex-col gap-3.5 overflow-hidden rounded-[20px] p-[18px] text-white">
      <Contours cx={330} cy={40} rings={6} gap={24} seed={2} opacity={0.2} className="-z-10" />
      <h2 className="font-display text-[17px] font-bold">Status history</h2>
      {error ? (
        <ErrorNotice message={error} onRetry={onRetry} />
      ) : !entries ? (
        <Loading light />
      ) : (
        <ol className="flex flex-col">
          {newestFirst.map((e, i) => {
            const last = i === newestFirst.length - 1
            const isNote = e.fromStatus === e.toStatus
            return (
              <li key={e._id} className="flex animate-rise gap-3" style={{ animationDelay: `${i * 80}ms` }}>
                <div className="flex w-3.5 flex-col items-center pt-[3px]">
                  <span
                    className={`size-3.5 shrink-0 rounded-full ${isNote ? 'border-2 border-mint-100 bg-transparent' : statusTone[e.toStatus].dot} ${
                      i === 0 ? 'shadow-[0_0_0_4px_rgb(255_255_255/0.18)]' : ''
                    }`}
                  />
                  {!last && <span className="mt-0.5 w-0.5 flex-1 bg-line/80" />}
                </div>
                <div className={`flex flex-col gap-0.5 ${last ? '' : 'pb-4'}`}>
                  <span className="text-sm font-bold">{isNote ? 'Progress note' : statusInfo(e.toStatus)?.label ?? e.toStatus}</span>
                  <span className="text-xs leading-relaxed text-mint-100">
                    {e.note && <>{e.note} · </>}
                    {timeAgo(e.createdAt)}
                    {e.changedBy && <> · {e.changedBy.name}</>}
                  </span>
                </div>
              </li>
            )
          })}
        </ol>
      )}
    </section>
  )
}

function CommentItem({ comment, onDeleted }: { comment: Comment; onDeleted: () => void }) {
  const { user, isResidenceAdmin } = useAuth()
  const notify = useToast()
  const [deleting, setDeleting] = useState(false)
  const canDelete = isResidenceAdmin || user?._id === comment.author._id

  async function remove() {
    setDeleting(true)
    try {
      await commentService.remove(comment._id)
      onDeleted()
    } catch (err) {
      notify(getErrorMessage(err), 'error')
      setDeleting(false)
    }
  }

  return (
    <li className="card flex animate-rise gap-3 rounded-2xl p-3.5 shadow-none">
      <Avatar name={comment.author.name} className="size-8 text-xs" />
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div className="flex flex-wrap items-center gap-x-2 text-[13px]">
          <span className="font-bold text-forest-800">{comment.author.name}</span>
          {comment.author.role !== 'resident' && <RoleBadge role={comment.author.role} className="!px-2 !py-0.5 !text-[10px]" />}
          <span className="text-muted">{timeAgo(comment.createdAt)}</span>
        </div>
        <p className="text-sm leading-relaxed break-words whitespace-pre-line">{comment.body}</p>
      </div>
      {canDelete && (
        <button
          type="button"
          onClick={remove}
          disabled={deleting}
          aria-label="Delete comment"
          className="btn-press flex size-9 shrink-0 items-center justify-center rounded-lg text-muted hover:bg-danger-soft hover:text-danger disabled:opacity-50"
        >
          <Icon name="trash" size={16} />
        </button>
      )}
    </li>
  )
}

function CommentForm({ reportId, onAdded }: { reportId: string; onAdded: (c: Comment) => void }) {
  const { meta } = useMeta()
  const notify = useToast()
  const [body, setBody] = useState('')
  const [sending, setSending] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!body.trim()) return
    setSending(true)
    try {
      onAdded(await commentService.add(reportId, body.trim()))
      setBody('')
    } catch (err) {
      notify(getErrorMessage(err), 'error')
    } finally {
      setSending(false)
    }
  }

  return (
    // bottom bar on phones
    <div className="sticky bottom-0 z-20 -mb-8 border-t border-sage/35 bg-[#F3F8F4] bg-gradient-to-b from-white/95 to-[#f3f8f4] px-4 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] backdrop-blur md:bottom-4 md:mx-auto md:mb-0 md:max-w-3xl md:border-0 md:bg-none md:bg-transparent md:px-8 md:pb-0 md:backdrop-blur-none">
      <form onSubmit={submit} className="flex gap-2.5 md:rounded-2xl md:border md:border-line md:bg-white md:p-2.5 md:shadow-[var(--shadow-card)]">
        <label htmlFor="comment" className="sr-only">
          Add a comment
        </label>
        <input
          id="comment"
          value={body}
          onChange={(e) => setBody(e.target.value)}
          maxLength={meta?.limits.commentMax}
          placeholder="Add a comment…"
          className="field h-[46px] min-w-0 flex-1 text-sm"
        />
        <button
          type="submit"
          aria-label="Send comment"
          disabled={!body.trim() || sending}
          className="btn-press flex size-[46px] shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-leaf-300 to-leaf-400 text-forest-900 disabled:opacity-50"
        >
          <Icon name="send" size={18} stroke={2.2} />
        </button>
      </form>
    </div>
  )
}
