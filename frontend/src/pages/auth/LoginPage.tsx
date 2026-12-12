import { useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate, type Location } from 'react-router-dom'
import { Button } from '../../components/Button'
import { TextField } from '../../components/Field'
import { Icon, type IconName } from '../../components/Icon'
import { ErrorNotice } from '../../components/States'
import { env } from '../../config/env'
import { useAuth } from '../../hooks'
import { getErrorCode, getErrorMessage } from '../../lib/api'
import { authService } from '../../services'
import { paths } from '../../routes/paths'
import { AuthShell } from './AuthShell'

const HIGHLIGHTS: { icon: IconName; label: string }[] = [
  { icon: 'camera', label: 'Report' },
  { icon: 'upvote', label: 'Upvote' },
  { icon: 'eye', label: 'Track' },
]

export default function LoginPage() {
  const { login } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const from = (location.state as { from?: Location } | null)?.from

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setSubmitting(true)
    try {
      await login(email.trim(), password)
      navigate(from?.pathname ?? paths.home, { replace: true })
    } catch (err) {
      // signed up but never entered the code: send a fresh one and go there
      if (getErrorCode(err) === 'EMAIL_NOT_VERIFIED') {
        await authService.resendCode(email.trim()).catch(() => {})
        navigate(paths.verifyEmail, { state: { email: email.trim(), from } })
        return
      }
      setError(getErrorMessage(err))
      setSubmitting(false)
    }
  }

  return (
    <AuthShell
      top={
        <>
          <Link to={paths.welcome} className="inline-flex items-center gap-2.5">
            <span className="flex size-[38px] items-center justify-center rounded-[11px] bg-gradient-to-br from-leaf-300 to-leaf-400 text-forest-900">
              <Icon name="leaf" size={22} />
            </span>
            <span className="font-display text-[21px] font-bold tracking-tight text-white">{env.appName}</span>
          </Link>
          <h1 className="mt-10 font-display text-[38px] leading-[1.08] font-extrabold tracking-[-0.03em] text-white lg:text-5xl">
            Welcome back.
          </h1>
          <p className="mt-3 max-w-[300px] text-[15px] leading-relaxed text-mint-100">
            Log in to report problems where you live and follow them until they are fixed.
          </p>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
        {error && <ErrorNotice message={error} />}
        <TextField
          label="Email"
          type="email"
          autoComplete="email"
          inputMode="email"
          placeholder="you@example.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />
        <TextField
          label="Password"
          type="password"
          autoComplete="current-password"
          placeholder="Your password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
        />
        <Button type="submit" loading={submitting} disabled={!email || !password} className="mt-1.5">
          Log in
        </Button>
      </form>

      <ul className="mt-7 grid grid-cols-3 gap-2.5">
        {HIGHLIGHTS.map((h, i) => (
          <li
            key={h.label}
            className="flex animate-rise flex-col items-center gap-2 rounded-[14px] bg-mint-50 px-2 py-3 text-xs font-bold text-forest-800"
            style={{ animationDelay: `${200 + i * 90}ms` }}
          >
            <span className="flex size-[34px] items-center justify-center rounded-[10px] bg-forest-800 text-leaf-400">
              <Icon name={h.icon} size={18} />
            </span>
            {h.label}
          </li>
        ))}
      </ul>

      <div className="flex-1" />
      <p className="mt-8 text-center text-sm text-muted">
        New to {env.appName}?{' '}
        <Link to={paths.register} state={location.state} className="font-bold text-forest-650 underline underline-offset-2">
          Create an account
        </Link>
      </p>
    </AuthShell>
  )
}
