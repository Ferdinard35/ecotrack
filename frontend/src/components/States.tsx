import type { ReactNode } from 'react'
import { Button, Spinner } from './Button'
import { Icon, type IconName } from './Icon'

export function Loading({ label = 'Loading…', light = false }: { label?: string; light?: boolean }) {
  return (
    <div role="status" className={`flex items-center justify-center gap-3 py-10 text-sm font-semibold ${light ? 'text-mint-100' : 'text-forest-650'}`}>
      <Spinner className="size-5" />
      {label}
    </div>
  )
}

export function SkeletonList({ count = 3, height = 'h-24' }: { count?: number; height?: string }) {
  return (
    <div className="flex flex-col gap-3" aria-hidden="true">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className={`${height} animate-pulse rounded-2xl bg-mint-100/70`} style={{ animationDelay: `${i * 120}ms` }} />
      ))}
    </div>
  )
}

export function EmptyState({ icon = 'leaf', title, children, action }: {
  icon?: IconName
  title: string
  children?: ReactNode
  action?: ReactNode
}) {
  return (
    <div className="flex animate-rise flex-col items-center gap-2 rounded-[18px] bg-leaf-400/25 px-5 py-8 text-center text-forest-800">
      <Icon name={icon} size={28} stroke={1.7} />
      <p className="text-[15px] font-bold">{title}</p>
      {children && <p className="max-w-xs text-[13px] text-muted">{children}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  )
}

export function ErrorNotice({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div role="alert" className="flex animate-rise flex-col items-start gap-3 rounded-2xl border border-danger/25 bg-danger-soft/60 p-4 text-sm text-danger sm:flex-row sm:items-center">
      <Icon name="alert" size={18} className="shrink-0" />
      <p className="flex-1 font-medium">{message}</p>
      {onRetry && (
        <Button variant="danger-outline" size="sm" onClick={onRetry}>
          Try again
        </Button>
      )}
    </div>
  )
}
