import { useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate, type Location } from 'react-router-dom'
import { Button } from '../../components/Button'
import { TextField } from '../../components/Field'
import { HeaderIconLink } from '../../components/PageHeader'
import { ErrorNotice } from '../../components/States'
import { useAuth, useMeta } from '../../hooks'
import { getErrorMessage, getFieldErrors } from '../../lib/api'
import { paths } from '../../routes/paths'
import { AuthShell } from './AuthShell'

type Fields = 'name' | 'email' | 'password' | 'confirm'

export default function RegisterPage() {
  const { register } = useAuth()
  const { meta } = useMeta()
  const navigate = useNavigate()
  const from = (useLocation().state as { from?: Location } | null)?.from
  const minPassword = meta?.limits.passwordMin

  const [form, setForm] = useState<Record<Fields, string>>({ name: '', email: '', password: '', confirm: '' })
  const [errors, setErrors] = useState<Partial<Record<Fields, string>>>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const set = (field: Fields) => (e: React.ChangeEvent<HTMLInputElement>) => {
    setForm((f) => ({ ...f, [field]: e.target.value }))
    setErrors((errs) => ({ ...errs, [field]: undefined }))
  }

  function validate() {
    const next: Partial<Record<Fields, string>> = {}
    if (!form.name.trim()) next.name = 'Tell us your name'
    if (!form.email.trim()) next.email = 'Enter your email address'
    if (minPassword && form.password.length < minPassword) next.password = `Use at least ${minPassword} characters`
    if (form.confirm !== form.password) next.confirm = 'Passwords do not match'
    setErrors(next)
    return Object.keys(next).length === 0
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setFormError(null)
    if (!validate()) return
    setSubmitting(true)
    try {
      const { email } = await register(form.name.trim(), form.email.trim(), form.password)
      // the account works once the emailed code is entered
      navigate(paths.verifyEmail, { replace: true, state: { email, from, justRegistered: true } })
    } catch (err) {
      setErrors(getFieldErrors(err))
      setFormError(getErrorMessage(err))
      setSubmitting(false)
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
            Create your account
          </h1>
          <p className="mt-2 max-w-[300px] text-sm leading-relaxed text-mint-100">
            One account to report, upvote and comment on issues around your residence.
          </p>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-3.5" noValidate>
        {formError && <ErrorNotice message={formError} />}
        <TextField label="Full name" autoComplete="name" placeholder="Your full name" value={form.name} onChange={set('name')} error={errors.name} />
        <TextField
          label="Email"
          type="email"
          inputMode="email"
          autoComplete="email"
          placeholder="you@example.com"
          value={form.email}
          onChange={set('email')}
          error={errors.email}
        />
        <TextField
          label="Password"
          type="password"
          autoComplete="new-password"
          placeholder={minPassword ? `At least ${minPassword} characters` : 'Choose a password'}
          value={form.password}
          onChange={set('password')}
          error={errors.password}
        />
        <TextField
          label="Confirm password"
          type="password"
          autoComplete="new-password"
          placeholder="Repeat password"
          value={form.confirm}
          onChange={set('confirm')}
          error={errors.confirm}
        />
        <Button type="submit" loading={submitting} className="mt-2">
          Create account
        </Button>
      </form>

      <div className="flex-1" />
      <p className="mt-8 text-center text-sm text-muted">
        Already have an account?{' '}
        <Link to={paths.login} className="font-bold text-forest-650 underline underline-offset-2">
          Log in
        </Link>
      </p>
    </AuthShell>
  )
}
