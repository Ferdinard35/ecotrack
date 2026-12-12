import { useEffect, useId, useRef, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Button } from './Button'
import { Icon, type IconName } from './Icon'

interface SheetProps {
  open: boolean
  onClose: () => void
  title: string
  icon?: ReactNode
  children: ReactNode
}

// bottom sheet on phones, dialog on desktop
export function Sheet({ open, onClose, title, icon, children }: SheetProps) {
  const titleId = useId()
  const panelRef = useRef<HTMLDivElement>(null)
  // ref so a new onClose doesn't rerun the effect
  const closeRef = useRef(onClose)
  closeRef.current = onClose

  useEffect(() => {
    if (!open) return
    const previous = document.activeElement as HTMLElement | null
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && closeRef.current()
    document.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    // focus the first field for keyboard users
    panelRef.current?.querySelector<HTMLElement>('input, textarea, button')?.focus()
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
      previous?.focus()
    }
  }, [open])

  if (!open) return null

  return createPortal(
    <div className="fixed inset-0 z-50 flex animate-fade flex-col justify-end bg-forest-950/60 md:items-center md:justify-center md:p-6">
      <button type="button" aria-label="Close" className="absolute inset-0 cursor-default" onClick={onClose} tabIndex={-1} />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="relative flex max-h-[92dvh] w-full animate-sheet flex-col gap-4 overflow-y-auto rounded-t-[26px] bg-gradient-to-b from-white via-paper to-mint-50 px-5 pt-3 pb-8 md:max-w-md md:animate-rise md:rounded-[26px] md:pt-6"
      >
        <span className="h-1 w-10 self-center rounded-full bg-line md:hidden" />
        {icon}
        <h2 id={titleId} className="mt-1.5 font-display text-[22px] font-extrabold tracking-tight text-forest-800">
          {title}
        </h2>
        {children}
      </div>
    </div>,
    document.body,
  )
}

interface ConfirmSheetProps {
  open: boolean
  title: string
  message: ReactNode
  confirmLabel: string
  cancelLabel?: string
  busy?: boolean
  error?: string | null
  // danger by default
  tone?: 'danger' | 'neutral'
  icon?: IconName
  // e.g. a "type the name" input
  children?: ReactNode
  confirmDisabled?: boolean
  onConfirm: () => void
  onClose: () => void
}

export function ConfirmSheet({
  open,
  title,
  message,
  confirmLabel,
  cancelLabel = 'Cancel',
  busy,
  error,
  tone = 'danger',
  icon = 'trash',
  children,
  confirmDisabled,
  onConfirm,
  onClose,
}: ConfirmSheetProps) {
  const danger = tone === 'danger'
  return (
    <Sheet
      open={open}
      onClose={busy ? () => {} : onClose}
      title={title}
      icon={
        <div
          className={`mt-1.5 flex size-13 items-center justify-center rounded-2xl ${
            danger ? 'bg-danger-soft text-danger' : 'bg-mint-100 text-forest-800'
          }`}
        >
          <Icon name={icon} size={24} />
        </div>
      }
    >
      <p className="-mt-1 text-sm leading-relaxed text-muted">{message}</p>
      {children}
      {error && <p className="text-sm font-medium text-danger">{error}</p>}
      <Button variant={danger ? 'danger' : 'dark'} onClick={onConfirm} loading={busy} disabled={confirmDisabled} className="mt-1.5">
        {confirmLabel}
      </Button>
      <Button variant="soft" onClick={onClose} disabled={busy}>
        {cancelLabel}
      </Button>
    </Sheet>
  )
}
