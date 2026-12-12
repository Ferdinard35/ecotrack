import { LOGO_PATH, LOGO_VIEWBOX } from './logoPath'

// the teal "E" on its own; colour comes from currentColor
export function LogoMark({ className = '' }: { className?: string }) {
  return (
    <svg viewBox={LOGO_VIEWBOX} aria-hidden="true" className={className}>
      <path fill="currentColor" fillRule="evenodd" d={LOGO_PATH} />
    </svg>
  )
}

// the "E" on a white disc, like the intro screen
export function LogoBadge({ className = 'size-9' }: { className?: string }) {
  return (
    <span className={`flex shrink-0 items-center justify-center rounded-full bg-white text-brand shadow-[0_2px_8px_rgb(15_45_33/0.25)] ring-2 ring-brand/70 ring-offset-1 ring-offset-transparent ${className}`}>
      <LogoMark className="h-[58%] w-auto translate-x-[3%]" />
    </span>
  )
}
