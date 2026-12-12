import { useId, type InputHTMLAttributes, type ReactNode, type TextareaHTMLAttributes } from 'react'
import { Icon, type IconName } from './Icon'

interface Common {
  label: string
  error?: string
  hint?: ReactNode
  // right side of the label row, e.g. a char count
  aside?: ReactNode
}

function Label({ htmlFor, label, aside }: { htmlFor: string; label: string; aside?: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between">
      <label htmlFor={htmlFor} className="text-[13px] font-bold text-forest-800">
        {label}
      </label>
      {aside}
    </div>
  )
}

function Message({ id, error, hint }: { id: string; error?: string; hint?: ReactNode }) {
  if (error) {
    return (
      <p id={id} className="flex items-center gap-1.5 text-[13px] font-medium text-danger">
        <Icon name="alert" size={14} />
        {error}
      </p>
    )
  }
  return hint ? <p id={id} className="text-xs text-muted">{hint}</p> : null
}

interface TextFieldProps extends Common, Omit<InputHTMLAttributes<HTMLInputElement>, 'id'> {
  icon?: IconName
}

export function TextField({ label, error, hint, aside, icon, className = '', ...input }: TextFieldProps) {
  const id = useId()
  const msgId = `${id}-msg`
  return (
    <div className={`flex flex-col gap-2 ${className}`}>
      <Label htmlFor={id} label={label} aside={aside} />
      <div className="relative">
        {icon && (
          <Icon name={icon} size={18} className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-forest-650" />
        )}
        <input
          id={id}
          className={`field h-[52px] ${icon ? 'pl-11' : ''}`}
          aria-invalid={error ? true : undefined}
          aria-describedby={error || hint ? msgId : undefined}
          {...input}
        />
      </div>
      <Message id={msgId} error={error} hint={hint} />
    </div>
  )
}

type TextAreaProps = Common & Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, 'id'>

export function TextArea({ label, error, hint, aside, className = '', rows = 4, ...input }: TextAreaProps) {
  const id = useId()
  const msgId = `${id}-msg`
  return (
    <div className={`flex flex-col gap-2 ${className}`}>
      <Label htmlFor={id} label={label} aside={aside} />
      <textarea
        id={id}
        rows={rows}
        className="field resize-none py-3 leading-relaxed"
        aria-invalid={error ? true : undefined}
        aria-describedby={error || hint ? msgId : undefined}
        {...input}
      />
      <Message id={msgId} error={error} hint={hint} />
    </div>
  )
}

// "42 / 120", goes red near the limit
export function CharCount({ value, max }: { value: string; max: number }) {
  const near = value.length > max * 0.9
  return <span className={`text-xs tabular-nums ${near ? 'text-danger' : 'text-muted'}`}>{value.length} / {max}</span>
}
