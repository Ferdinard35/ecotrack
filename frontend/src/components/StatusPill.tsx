import { useMeta } from '../hooks'
import type { ReportStatus } from '../types'

// labels come from /meta
export const statusTone: Record<ReportStatus, { pill: string; dot: string }> = {
  pending: { pill: 'bg-gold text-forest-900', dot: 'bg-gold' },
  verified: { pill: 'bg-mint-100 text-forest-800', dot: 'bg-mint-100' },
  in_progress: { pill: 'bg-teal text-forest-900', dot: 'bg-teal' },
  resolved: { pill: 'bg-forest-650 text-white', dot: 'bg-leaf-400' },
  rejected: { pill: 'bg-danger-soft text-danger', dot: 'bg-ember' },
}

export function StatusPill({ status, className = '' }: { status: ReportStatus; className?: string }) {
  const { statusInfo } = useMeta()
  const label = statusInfo(status)?.label ?? status
  return (
    <span
      className={`inline-flex shrink-0 items-center rounded-full px-2.5 py-1 text-[11px] font-bold shadow-[inset_0_0_0_1px_rgb(27_74_53/0.14)] ${statusTone[status].pill} ${className}`}
    >
      {label}
    </span>
  )
}
