import { useEffect, useState, type FormEvent } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { Button, ButtonLink } from '../components/Button'
import { CharCount, TextArea, TextField } from '../components/Field'
import { Icon } from '../components/Icon'
import { ActionBar, Container, HeaderIconLink, PageHeader } from '../components/PageHeader'
import { PhotoPicker } from '../components/PhotoPicker'
import { ConfirmSheet } from '../components/Sheet'
import { EmptyState, ErrorNotice, Loading } from '../components/States'
import { StatusPill } from '../components/StatusPill'
import { useToast } from '../context/ToastProvider'
import { useAuth, useMeta } from '../hooks'
import { useFetch } from '../hooks/useFetch'
import { getErrorMessage, getFieldErrors } from '../lib/api'
import { paths } from '../routes/paths'
import { categoryService, reportService } from '../services'
import type { Report } from '../types'

type Field = 'title' | 'description' | 'category' | 'location' | 'photo'
const EMPTY = { title: '', description: '', category: '', location: '' }

export default function ReportFormPage() {
  const { id } = useParams()
  const editing = Boolean(id)
  const navigate = useNavigate()
  const notify = useToast()
  const { user } = useAuth()
  const { meta } = useMeta()

  const categories = useFetch(() => categoryService.list(), [])
  const existing = useFetch<Report | null>(() => (id ? reportService.get(id) : Promise.resolve(null)), [id])

  const [form, setForm] = useState(EMPTY)
  const [photo, setPhoto] = useState<File | null>(null)
  const [removePhoto, setRemovePhoto] = useState(false)
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState<string | null>(null)

  // fill the form once the report loads
  useEffect(() => {
    const r = existing.data
    if (r) setForm({ title: r.title, description: r.description, category: r.category._id, location: r.location })
  }, [existing.data])

  const limits = meta?.limits
  const set = (field: keyof typeof EMPTY, value: string) => {
    setForm((f) => ({ ...f, [field]: value }))
    setErrors((e) => ({ ...e, [field]: undefined }))
  }

  function validate() {
    const next: Partial<Record<Field, string>> = {}
    if (form.title.trim().length < 5) next.title = 'Give it a short, clear title (at least 5 characters)'
    if (!form.category) next.category = 'Pick the category that fits best'
    if (form.location.trim().length < 2) next.location = 'Where is it? A hall, building or landmark'
    if (form.description.trim().length < 10) next.description = 'Describe what you saw (at least 10 characters)'
    setErrors(next)
    return Object.keys(next).length === 0
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setFormError(null)
    if (!validate()) return
    setSaving(true)
    const input = {
      title: form.title.trim(),
      description: form.description.trim(),
      category: form.category,
      location: form.location.trim(),
      photo,
    }
    try {
      if (id) {
        await reportService.update(id, { ...input, removePhoto: removePhoto && !photo })
        notify('Report updated')
        navigate(paths.account)
      } else {
        const created = await reportService.create(input)
        notify('Report submitted. Thanks for speaking up!')
        navigate(paths.report(created._id), { replace: true })
      }
    } catch (err) {
      setErrors(getFieldErrors(err))
      setFormError(getErrorMessage(err))
      setSaving(false)
    }
  }

  async function handleDelete() {
    if (!id) return
    setDeleting(true)
    setDeleteError(null)
    try {
      await reportService.remove(id)
      notify('Report deleted')
      navigate(paths.account, { replace: true })
    } catch (err) {
      setDeleteError(getErrorMessage(err))
      setDeleting(false)
    }
  }

  const header = (
    <PageHeader narrow>
      <div className="flex items-center justify-between gap-3">
        <HeaderIconLink
          to={editing ? paths.account : paths.home}
          label={editing ? 'Back to my reports' : 'Close'}
          icon={editing ? 'back' : 'close'}
        />
        <h1 className="font-display text-[22px] font-extrabold tracking-tight md:text-[26px]">
          {editing ? 'Edit report' : 'Report an issue'}
        </h1>
        {existing.data ? <StatusPill status={existing.data.status} /> : <span className="w-11" />}
      </div>
    </PageHeader>
  )

  if (editing) {
    if (existing.loading) return <>{header}<Loading /></>
    if (existing.error || !existing.data) {
      return (
        <>
          {header}
          <Container narrow className="mt-6">
            <ErrorNotice message={existing.error ?? 'Report not found'} onRetry={existing.reload} />
          </Container>
        </>
      )
    }
    const r = existing.data
    if (r.reporter._id !== user?._id || meta?.lockedStatuses.includes(r.status)) {
      return (
        <>
          {header}
          <Container narrow className="mt-6">
            <EmptyState
              icon="lock"
              title={r.reporter._id !== user?._id ? 'You can only edit your own reports' : 'This report can no longer be changed'}
              action={<ButtonLink to={paths.report(r._id)} size="sm" variant="primary">View report</ButtonLink>}
            >
              {r.reporter._id === user?._id && 'Resolved reports are kept as a record.'}
            </EmptyState>
          </Container>
        </>
      )
    }
  }

  return (
    <>
      {header}
      <Container narrow className="mt-5">
        <form id="report-form" onSubmit={handleSubmit} noValidate className="flex animate-rise flex-col gap-[18px]">
          {formError && <ErrorNotice message={formError} />}

          <PhotoPicker
            currentUrl={existing.data?.photo?.url}
            file={photo}
            removed={removePhoto}
            onPick={(f) => {
              setPhoto(f)
              setRemovePhoto(false)
              setErrors((e) => ({ ...e, photo: undefined }))
            }}
            onRemove={() => {
              setPhoto(null)
              setRemovePhoto(true)
            }}
            error={errors.photo}
            onError={(message) => setErrors((e) => ({ ...e, photo: message }))}
          />

          <TextField
            label="Title"
            placeholder="What's the problem, in a few words?"
            value={form.title}
            maxLength={limits?.titleMax}
            onChange={(e) => set('title', e.target.value)}
            error={errors.title}
            aside={limits && form.title.length > 0 && <CharCount value={form.title} max={limits.titleMax} />}
          />

          <fieldset className="flex flex-col gap-2">
            <legend className="mb-2 text-[13px] font-bold text-forest-800">Category</legend>
            {categories.error ? (
              <ErrorNotice message={categories.error} onRetry={categories.reload} />
            ) : (
              <div role="radiogroup" aria-label="Category" className="flex flex-wrap gap-2">
                {categories.loading && <span className="text-sm text-muted">Loading categories…</span>}
                {categories.data?.map((c) => {
                  const active = form.category === c._id
                  return (
                    <button
                      key={c._id}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => set('category', c._id)}
                      title={c.description || undefined}
                      className={`btn-press flex h-10 items-center gap-1.5 rounded-full border-[1.5px] px-4 text-[13px] ${
                        active ? 'border-forest-800 bg-forest-800 font-bold text-white' : 'border-line bg-white font-medium text-forest-800'
                      }`}
                    >
                      <Icon name={c.icon} size={15} />
                      {c.name}
                    </button>
                  )
                })}
              </div>
            )}
            {errors.category && <p className="text-[13px] font-medium text-danger">{errors.category}</p>}
          </fieldset>

          <TextField
            label="Location"
            icon="pin"
            placeholder="Hall, building or landmark"
            value={form.location}
            maxLength={limits?.locationMax}
            onChange={(e) => set('location', e.target.value)}
            error={errors.location}
          />

          <TextArea
            label="Description"
            placeholder="What did you see? How long has it been there?"
            rows={4}
            value={form.description}
            maxLength={limits?.descriptionMax}
            onChange={(e) => set('description', e.target.value)}
            error={errors.description}
            aside={limits && form.description.length > 0 && <CharCount value={form.description} max={limits.descriptionMax} />}
          />

          {editing && (
            <Button variant="danger-outline" size="md" onClick={() => setConfirmDelete(true)}>
              <Icon name="trash" size={16} stroke={2} />
              Delete this report
            </Button>
          )}

          <ActionBar>
            {editing ? (
              <div className="mx-auto grid max-w-2xl grid-cols-[1fr_2fr] gap-2.5">
                <ButtonLink to={paths.account} variant="soft">
                  Cancel
                </ButtonLink>
                <Button type="submit" loading={saving}>
                  <Icon name="check" size={18} stroke={2.2} />
                  Save changes
                </Button>
              </div>
            ) : (
              <Button type="submit" loading={saving} className="mx-auto w-full max-w-2xl">
                <Icon name="leaf" size={18} stroke={2} />
                Submit report
              </Button>
            )}
          </ActionBar>
        </form>
      </Container>

      <ConfirmSheet
        open={confirmDelete}
        title="Delete this report?"
        message="Its upvotes, comments and status history go with it. This can't be undone."
        confirmLabel="Delete report"
        cancelLabel="Keep it"
        busy={deleting}
        error={deleteError}
        onConfirm={handleDelete}
        onClose={() => setConfirmDelete(false)}
      />
    </>
  )
}
