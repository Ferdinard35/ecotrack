import { useState, type FormEvent } from 'react'
import { useToast } from '../context/ToastProvider'
import { useAuth, useMeta } from '../hooks'
import { getErrorMessage, getFieldErrors } from '../lib/api'
import { Button } from './Button'
import { TextField } from './Field'
import { Sheet } from './Sheet'

const EMPTY = { current: '', next: '', confirm: '' }

export function ChangePasswordSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { changePassword } = useAuth()
  const { meta } = useMeta()
  const notify = useToast()
  const min = meta?.limits.passwordMin ?? 8

  const [form, setForm] = useState(EMPTY)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [saving, setSaving] = useState(false)

  function close() {
    setForm(EMPTY)
    setErrors({})
    onClose()
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    const next: Record<string, string> = {}
    if (!form.current) next.currentPassword = 'Enter your current password'
    if (form.next.length < min) next.newPassword = `Use at least ${min} characters`
    if (form.confirm !== form.next) next.confirm = 'Passwords do not match'
    setErrors(next)
    if (Object.keys(next).length) return

    setSaving(true)
    try {
      await changePassword(form.current, form.next)
      notify('Password changed. Other devices have been signed out.')
      close()
    } catch (err) {
      const fields = getFieldErrors(err)
      setErrors(Object.keys(fields).length ? fields : { form: getErrorMessage(err) })
    } finally {
      setSaving(false)
    }
  }

  const set = (key: keyof typeof EMPTY) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((f) => ({ ...f, [key]: e.target.value }))

  return (
    <Sheet open={open} onClose={() => !saving && close()} title="Change password">
      <form onSubmit={submit} className="flex flex-col gap-3.5" noValidate>
        <TextField label="Current password" type="password" autoComplete="current-password" value={form.current} onChange={set('current')} error={errors.currentPassword} />
        <TextField label="New password" type="password" autoComplete="new-password" placeholder={`At least ${min} characters`} value={form.next} onChange={set('next')} error={errors.newPassword} />
        <TextField label="Confirm new password" type="password" autoComplete="new-password" value={form.confirm} onChange={set('confirm')} error={errors.confirm} />
        {errors.form && <p className="text-sm font-medium text-danger">{errors.form}</p>}
        <div className="mt-1 grid grid-cols-[1fr_2fr] gap-2.5">
          <Button variant="soft" onClick={close} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" variant="dark" loading={saving}>
            Save password
          </Button>
        </div>
      </form>
    </Sheet>
  )
}
