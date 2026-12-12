import { useEffect, useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate, type Location } from 'react-router-dom'
import { Button } from '../../components/Button'
import { TextField } from '../../components/Field'
import { HeaderIconLink } from '../../components/PageHeader'
import { ErrorNotice } from '../../components/States'
import { useAuth } from '../../hooks'
import { getErrorMessage, getFieldErrors } from '../../lib/api'
import { paths } from '../../routes/paths'
import { authService } from '../../services'
import { AuthShell } from './AuthShell'

// matches RESEND_SECONDS on the server
const RESEND_WAIT = 60

interface VerifyState {
  email?: string
  from?: Location
  justRegistered?: boolean
}

export default function VerifyEmailPage() {
  const { verifyEmail } = useAuth()
  const navigate = useNavigate()
  const state = (useLocation().state as VerifyState | null) ?? {}

  // email via router state, not the URL
  const [email, setEmail] = useState(state.email ?? '')
  const [code, setCode] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [codeError, setCodeError] = useState<string>()
  const [notice, setNotice] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [wait, setWait] = useState(state.email ? RESEND_WAIT : 0)

  useEffect(() => {
    if (wait <= 0) return
    const t = setTimeout(() => setWait((w) => w - 1), 1000)
    return () => clearTimeout(t)
  }, [wait])

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    if (!/^\d{6}$/.test(code)) {
      setCodeError('Enter the 6-digit code from the email')
      return
    }
    setSubmitting(true)
    try {
      await verifyEmail(email.trim(), code)
      // new accounts go find a residence, unless they came from an invite
      navigate(state.from?.pathname ?? paths.residenceStart, { replace: true })
    } catch (err) {
      setCodeError(getFieldErrors(err).code)
      setError(getErrorMessage(err))
      setSubmitting(false)
    }
  }

  async function resend() {
    setError(null)
    setNotice(null)
    try {
      await authService.resendCode(email.trim())
      setNotice('A new code is on its way. Check your inbox and spam folder.')
      setCode('')
      setWait(RESEND_WAIT)
    } catch (err) {
      setError(getErrorMessage(err))
    }
  }

  return (
    <AuthShell
      top={
        <>
          <div className="-ml-2">
            <HeaderIconLink to={paths.login} label="Back to log in" />
          </div>
          <h1 className="mt-4 font-display text-[32px] leading-[1.1] font-extrabold tracking-[-0.03em] text-white lg:text-[44px]">
            Check your email
          </h1>
          <p className="mt-2 max-w-[320px] text-sm leading-relaxed text-mint-100">
            {state.email ? (
              <>
                We sent a 6-digit code to <span className="font-bold text-white">{state.email}</span>. Enter it to finish
                setting up your account.
              </>
            ) : (
              'Enter your email and the 6-digit code we sent you.'
            )}
          </p>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-3.5" noValidate>
        {error && <ErrorNotice message={error} />}
        {notice && !error && (
          <p role="status" className="rounded-2xl bg-mint-100 px-4 py-3 text-sm font-medium text-forest-800">
            {notice}
          </p>
        )}
        {!state.email && (
          <TextField
            label="Email"
            type="email"
            inputMode="email"
            autoComplete="email"
            placeholder="you@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        )}
        <TextField
          label="Code"
          inputMode="numeric"
          autoComplete="one-time-code"
          placeholder="000000"
          maxLength={6}
          value={code}
          onChange={(e) => {
            setCode(e.target.value.replace(/\D/g, '').slice(0, 6))
            setCodeError(undefined)
          }}
          error={codeError}
          hint="The code works for 15 minutes."
          className="[&_input]:font-display [&_input]:text-2xl [&_input]:tracking-[0.5em]"
          autoFocus
        />
        <Button type="submit" loading={submitting} className="mt-2">
          Confirm email
        </Button>
        <Button variant="outline" onClick={resend} disabled={wait > 0 || !email.trim()}>
          {wait > 0 ? `Send a new code in ${wait}s` : 'Send a new code'}
        </Button>
        <p className="rounded-2xl bg-mint-50 px-4 py-3 text-[13px] leading-relaxed text-muted">
          No code? Look in Spam or Promotions, and check the address is spelled right. A mistyped address never gets it.
        </p>
      </form>

      <div className="flex-1" />
      <p className="mt-8 text-center text-sm text-muted">
        Wrong email?{' '}
        <Link to={paths.register} className="font-bold text-forest-650 underline underline-offset-2">
          Sign up again
        </Link>
      </p>
    </AuthShell>
  )
}
