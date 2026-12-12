import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useToast } from '../context/ToastProvider'
import { useAuth } from '../hooks'
import { getErrorMessage } from '../lib/api'
import { initials } from '../lib/format'
import { paths } from '../routes/paths'
import { reportService } from '../services'
import type { Report } from '../types'
import { Icon } from './Icon'

// photo, or a little drawing if there isn't one
export function ReportPhoto({ report, className = '' }: { report: Pick<Report, 'photo' | 'title'>; className?: string }) {
  if (report.photo) {
    return (
      <div className={`relative overflow-hidden bg-mint-100 ${className}`}>
        <img src={report.photo.url} alt={`Photo for: ${report.title}`} loading="lazy" className="absolute inset-0 size-full object-cover" />
      </div>
    )
  }
  return (
    <div className={`relative overflow-hidden ${className}`}>
      <svg aria-hidden="true" viewBox="0 0 390 240" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 size-full">
        <defs>
          <linearGradient id="scene-sky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#CFE9D8" />
            <stop offset="1" stopColor="#F6F8F6" />
          </linearGradient>
        </defs>
        <rect width="390" height="240" fill="url(#scene-sky)" />
        <circle cx="308" cy="62" r="26" fill="#F2B73C" />
        <path d="M0 150C60 108 120 120 190 140S320 118 390 134V240H0Z" fill="#75B98A" />
        <path d="M0 176C80 150 160 166 240 160S350 150 390 166V240H0Z" fill="#398A67" />
        <path d="M0 206C100 190 200 200 390 192V240H0Z" fill="#245C43" />
        <path d="M40 120c0-30 20-48 40-52 0 28-16 48-40 52z" fill="#245C43" opacity="0.55" />
      </svg>
      <span className="absolute right-2.5 bottom-2.5 flex items-center gap-1.5 rounded-full bg-forest-800/90 px-2.5 py-1 text-[11px] font-semibold text-paper">
        <Icon name="camera" size={13} />
        No photo yet
      </span>
    </div>
  )
}

export function CategoryTag({ category, className = '' }: { category: Report['category']; className?: string }) {
  return (
    <span className={`flex min-w-0 items-center gap-1.5 text-[11px] font-bold tracking-[0.05em] text-forest-650 uppercase ${className}`}>
      <Icon name={category.icon} size={14} stroke={2} className="shrink-0" />
      <span className="truncate">{category.name}</span>
    </span>
  )
}

export function Avatar({ name, className = 'size-7 text-[11px]' }: { name: string; className?: string }) {
  return (
    <span aria-hidden="true" className={`flex shrink-0 items-center justify-center rounded-full bg-forest-650 font-bold text-white ${className}`}>
      {initials(name)}
    </span>
  )
}

type Votable = Pick<Report, '_id' | 'upvoteCount' | 'hasUpvoted'>

// optimistic upvote, used on lists and the details page
export function useUpvote(report: Votable, onChange?: (next: Votable) => void) {
  const { user } = useAuth()
  const navigate = useNavigate()
  const notify = useToast()
  const [count, setCount] = useState(report.upvoteCount)
  const [voted, setVoted] = useState(report.hasUpvoted)
  const [busy, setBusy] = useState(false)
  const [bump, setBump] = useState(0)

  useEffect(() => {
    setCount(report.upvoteCount)
    setVoted(report.hasUpvoted)
  }, [report.upvoteCount, report.hasUpvoted])

  async function toggle() {
    if (!user) return navigate(paths.login)
    if (busy) return
    const wasVoted = voted
    setBusy(true)
    setVoted(!wasVoted)
    setCount((n) => n + (wasVoted ? -1 : 1))
    if (!wasVoted) setBump((n) => n + 1)
    try {
      const res = wasVoted ? await reportService.removeUpvote(report._id) : await reportService.upvote(report._id)
      setCount(res.upvoteCount)
      setVoted(res.hasUpvoted)
      onChange?.({ _id: report._id, upvoteCount: res.upvoteCount, hasUpvoted: res.hasUpvoted })
    } catch (err) {
      setVoted(wasVoted)
      setCount((n) => n + (wasVoted ? 1 : -1))
      notify(getErrorMessage(err), 'error')
    } finally {
      setBusy(false)
    }
  }

  const label = `${voted ? 'Remove upvote' : 'Upvote'}, ${count} ${count === 1 ? 'vote' : 'votes'}`
  return { count, voted, busy, bump, toggle, label }
}

export function VoteTile({ report, onChange }: { report: Votable; onChange?: (next: Votable) => void }) {
  const { count, voted, toggle, label, bump } = useUpvote(report, onChange)
  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={voted}
      aria-label={label}
      className={`btn-press flex h-[58px] w-[46px] shrink-0 flex-col items-center justify-center gap-0.5 rounded-xl text-[13px] font-bold ${
        voted ? 'border border-forest-800 bg-forest-800 text-white' : 'border border-line bg-leaf-400/25 text-forest-800'
      }`}
    >
      <Icon key={bump} name="upvote" size={16} stroke={2.2} className={bump ? 'animate-pop' : undefined} />
      <span className="tabular-nums">{count}</span>
    </button>
  )
}
