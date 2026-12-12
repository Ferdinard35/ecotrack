import type { ButtonHTMLAttributes, ReactNode } from 'react'
import { Link, type LinkProps } from 'react-router-dom'

type Variant = 'primary' | 'dark' | 'leaf' | 'outline' | 'soft' | 'danger' | 'danger-outline' | 'gold' | 'ghost-light'
type Size = 'sm' | 'md' | 'lg' | 'icon'

const variants: Record<Variant, string> = {
  primary: 'bg-gradient-to-br from-forest-500 to-[#276448] text-white shadow-[var(--shadow-cta)]',
  dark: 'bg-forest-800 text-white',
  leaf: 'bg-gradient-to-br from-leaf-300 to-leaf-400 text-forest-900',
  outline: 'border-[1.5px] border-forest-800 bg-transparent text-forest-800',
  soft: 'border-[1.5px] border-line bg-gradient-to-b from-white to-[#f1f7f3] text-forest-800',
  danger: 'bg-danger text-white',
  'danger-outline': 'border-[1.5px] border-line bg-gradient-to-b from-white to-[#f1f7f3] text-danger',
  gold: 'bg-gradient-to-br from-gold-soft to-gold text-forest-900 shadow-[0_4px_10px_rgb(242_183_60/0.4)]',
  'ghost-light': 'border border-sage/35 bg-white/10 text-white',
}

const sizes: Record<Size, string> = {
  sm: 'h-11 rounded-xl px-4 text-sm',
  md: 'h-12 rounded-xl px-5 text-sm',
  lg: 'h-[54px] rounded-[14px] px-6 text-[15px]',
  icon: 'size-11 shrink-0 rounded-xl',
}

export function buttonClass(variant: Variant = 'primary', size: Size = 'lg', extra = '') {
  return [
    'btn-press inline-flex items-center justify-center gap-2 font-bold whitespace-nowrap',
    'disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:brightness-100',
    variants[variant],
    sizes[size],
    extra,
  ].join(' ')
}

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant
  size?: Size
  loading?: boolean
  children: ReactNode
}

export function Button({ variant, size, loading, className = '', children, disabled, type = 'button', ...rest }: ButtonProps) {
  return (
    <button type={type} className={buttonClass(variant, size, className)} disabled={disabled || loading} {...rest}>
      {loading && <Spinner />}
      {children}
    </button>
  )
}

interface ButtonLinkProps extends LinkProps {
  variant?: Variant
  size?: Size
}

export function ButtonLink({ variant, size, className = '', ...rest }: ButtonLinkProps) {
  return <Link className={buttonClass(variant, size, className)} {...rest} />
}

export function Spinner({ className = 'size-4' }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={`inline-block animate-spin rounded-full border-2 border-current border-r-transparent ${className}`}
    />
  )
}
