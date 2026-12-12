import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { timeAgo } from '../lib/format'
import { paths } from '../routes/paths'
import type { Report } from '../types'
import { Icon } from './Icon'
import { CategoryTag, ReportPhoto, VoteTile } from './ReportParts'
import { StatusPill, statusTone } from './StatusPill'

// explore card
export function ReportListCard({ report, onVoteChange, style }: {
  report: Report
  onVoteChange?: (next: Pick<Report, '_id' | 'upvoteCount' | 'hasUpvoted'>) => void
  style?: React.CSSProperties
}) {
  return (
    <article className="card lift flex animate-rise gap-3.5 p-3.5" style={style}>
      <VoteTile report={report} onChange={onVoteChange} />
      <Link to={paths.report(report._id)} className="flex min-w-0 flex-1 flex-col gap-1.5 text-ink">
        <CategoryTag category={report.category} />
        <h3 className="text-[15px] leading-snug font-bold text-forest-800">{report.title}</h3>
        <div className="mt-0.5 flex items-center justify-between gap-3">
          <span className="truncate text-xs text-muted">
            {report.location} · {timeAgo(report.createdAt)}
          </span>
          <StatusPill status={report.status} />
        </div>
      </Link>
    </article>
  )
}

// big "most upvoted" card on Home
export function FeaturedReportCard({ report }: { report: Report }) {
  return (
    <Link to={paths.report(report._id)} className="card lift flex animate-rise flex-col overflow-hidden text-ink">
      <ReportPhoto report={report} className="h-36 md:h-44" />
      <div className="flex flex-col gap-2.5 px-4 pt-3.5 pb-4">
        <div className="flex items-center justify-between gap-3">
          <CategoryTag category={report.category} />
          <StatusPill status={report.status} />
        </div>
        <h3 className="text-base leading-snug font-bold text-forest-800">{report.title}</h3>
        <div className="flex items-center justify-between gap-3 text-[13px] text-muted">
          <span className="flex min-w-0 items-center gap-1.5">
            <Icon name="pin" size={15} className="shrink-0" />
            <span className="truncate">{report.location}</span>
          </span>
          <span className="flex items-center gap-1 rounded-full bg-leaf-400/25 px-2.5 py-1 font-bold text-forest-800">
            <Icon name="upvote" size={14} stroke={2.2} />
            {report.upvoteCount}
          </span>
        </div>
      </div>
    </Link>
  )
}

export function ReportRow({ report, meta, right, href = paths.report(report._id) }: {
  report: Report
  meta: ReactNode
  right?: ReactNode
  href?: string
}) {
  return (
    <div className="flex items-center gap-3 p-3.5">
      <Link to={href} className="flex min-w-0 flex-1 items-center gap-3 text-ink">
        <span className={`flex size-11 shrink-0 items-center justify-center rounded-xl text-forest-800 ${statusTone[report.status].dot}`}>
          <Icon name={report.category.icon} size={20} stroke={1.8} />
        </span>
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="truncate text-sm font-bold text-forest-800">{report.title}</span>
          <span className="truncate text-xs text-muted">{meta}</span>
        </span>
      </Link>
      {right ?? <StatusPill status={report.status} />}
    </div>
  )
}
