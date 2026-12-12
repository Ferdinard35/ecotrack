import { useEffect, useState } from 'react'
import { useMeta } from '../hooks'
import { plural } from '../lib/format'
import type { Stats } from '../types'
import { statusTone } from './StatusPill'

const RADIUS = 42
const CIRCUMFERENCE = 2 * Math.PI * RADIUS

// donut + legend + bar
export function ResidenceOverview({ stats }: { stats: Stats }) {
  const { meta } = useMeta()
  const [ready, setReady] = useState(false)

  // animate in after the first paint
  useEffect(() => {
    const id = requestAnimationFrame(() => setReady(true))
    return () => cancelAnimationFrame(id)
  }, [])

  const statuses = (meta?.statuses ?? []).filter((s) => s.value !== 'rejected' || stats.byStatus.rejected > 0)
  const resolved = stats.byStatus.resolved ?? 0
  const percent = stats.total ? Math.round((resolved / stats.total) * 100) : 0
  const resolvedLabel = meta?.statuses.find((s) => s.value === 'resolved')?.label.toLowerCase() ?? 'resolved'

  return (
    <section aria-label="Residence overview" className="glass flex flex-col gap-3.5 rounded-[20px] p-4 md:p-5">
      <div className="flex items-center gap-4">
        <div className="relative size-[104px] shrink-0">
          <svg viewBox="0 0 104 104" className="size-full -rotate-90" aria-hidden="true">
            <circle cx="52" cy="52" r={RADIUS} fill="none" stroke="rgb(244 243 235 / 0.14)" strokeWidth="10" />
            <circle
              cx="52"
              cy="52"
              r={RADIUS}
              fill="none"
              stroke="#8CCB9E"
              strokeWidth="10"
              strokeLinecap="round"
              strokeDasharray={CIRCUMFERENCE}
              strokeDashoffset={ready ? CIRCUMFERENCE * (1 - percent / 100) : CIRCUMFERENCE}
              style={{ transition: 'stroke-dashoffset 1.2s cubic-bezier(0.2, 0.8, 0.2, 1)' }}
              opacity={percent ? 1 : 0}
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="font-display text-[26px] leading-none font-extrabold">{percent}%</span>
            <span className="mt-0.5 text-[11px] text-mint-100">{resolvedLabel}</span>
          </div>
        </div>

        <div className="flex min-w-0 flex-1 flex-col gap-2.5">
          <div className="flex flex-col gap-0.5">
            <span className="text-[11px] font-bold tracking-[0.08em] text-mint-100 uppercase">Residence overview</span>
            <span className="font-display text-xl font-bold">{plural(stats.total, 'report')} logged</span>
          </div>
          <dl className="grid grid-cols-2 gap-x-3.5 gap-y-1.5">
            {statuses.map((s) => (
              <div key={s.value} className="flex items-center gap-1.5 text-xs">
                <span className={`size-2 shrink-0 rounded-full ${statusTone[s.value].dot}`} />
                <dt className="truncate text-mint-100">{s.label}</dt>
                <dd className="ml-auto font-bold tabular-nums">{stats.byStatus[s.value]}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>

      <div className="flex h-2.5 gap-0.5 overflow-hidden rounded-md bg-white/10" aria-hidden="true">
        {stats.total > 0 &&
          statuses.map((s) =>
            stats.byStatus[s.value] ? (
              <span
                key={s.value}
                className={statusTone[s.value].dot}
                style={{
                  flexGrow: ready ? stats.byStatus[s.value] : 0,
                  flexBasis: 0,
                  transition: 'flex-grow 1s cubic-bezier(0.2, 0.8, 0.2, 1)',
                }}
              />
            ) : null,
          )}
      </div>
    </section>
  )
}
