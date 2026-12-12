import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Contours, Sprig, Waves } from './Decor'
import { Icon, type IconName } from './Icon'

// dark green header band
export function PageHeader({ children, narrow = false, className = '' }: { children: ReactNode; narrow?: boolean; className?: string }) {
  return (
    <header className={`band relative overflow-hidden rounded-b-[28px] text-white ${className}`}>
      <Contours cx={330} cy={40} rings={7} gap={28} seed={0.6} />
      <Contours cx={20} cy={290} rings={5} gap={30} seed={3} color="#52C294" opacity={0.16} />
      <svg aria-hidden="true" viewBox="0 0 390 240" preserveAspectRatio="xMaxYMin slice" className="pointer-events-none absolute inset-0 size-full opacity-30">
        <Sprig x={300} y={10} rotate={20} scale={1.4} />
        <Sprig x={350} y={95} rotate={-25} scale={0.95} />
      </svg>
      <Waves />
      <div
        className={`relative mx-auto flex w-full flex-col gap-4 px-5 pt-[max(3rem,env(safe-area-inset-top))] pb-6 md:px-8 md:pt-9 md:pb-8 ${
          narrow ? 'max-w-2xl' : 'max-w-5xl'
        }`}
      >
        {children}
      </div>
    </header>
  )
}

export function HeaderIconLink({ to, label, icon = 'back' }: { to: string; label: string; icon?: IconName }) {
  return (
    <Link to={to} aria-label={label} className="btn-press flex size-11 shrink-0 items-center justify-center rounded-xl bg-white/10 text-white">
      <Icon name={icon} size={22} />
    </Link>
  )
}

export function Eyebrow({ children }: { children: ReactNode }) {
  return <span className="text-[11px] font-bold tracking-[0.08em] text-gold uppercase">{children}</span>
}

export function PageTitle({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <h1 className={`font-display text-[30px] leading-tight font-extrabold tracking-tight md:text-4xl ${className}`}>{children}</h1>
}

// stuck to the bottom on phones, inline on bigger screens
export function ActionBar({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={`fixed inset-x-0 bottom-0 z-30 border-t border-sage/35 bg-gradient-to-b from-white to-[#f3f8f4] px-5 pt-3 pb-[max(1.75rem,env(safe-area-inset-bottom))] md:static md:mt-2 md:border-0 md:bg-none md:p-0 ${className}`}
    >
      {children}
    </div>
  )
}

export function Container({ children, narrow = false, className = '' }: { children: ReactNode; narrow?: boolean; className?: string }) {
  return <div className={`mx-auto w-full px-5 md:px-8 ${narrow ? 'max-w-2xl' : 'max-w-5xl'} ${className}`}>{children}</div>
}
