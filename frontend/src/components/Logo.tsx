import { LOGO_PATH, LOGO_VIEWBOX } from './logoPath'

// the teal "E" on its own; colour comes from currentColor
export function LogoMark({ className = '' }: { className?: string }) {
  return (
    <svg viewBox={LOGO_VIEWBOX} aria-hidden="true" className={className}>
      <path fill="currentColor" fillRule="evenodd" d={LOGO_PATH} />
    </svg>
  )
}

// the logo as an app-icon tile: the teal "E" on white, as in the logo artwork
export function LogoBadge({ className = 'size-9' }: { className?: string }) {
  return (
    <span className={`flex shrink-0 items-center justify-center rounded-[28%] bg-white text-brand ${className}`}>
      <LogoMark className="h-[64%] w-auto" />
    </span>
  )
}
