import { useState, type FormEvent } from 'react'
import { Button } from '../../components/Button'
import { TextArea, TextField } from '../../components/Field'
import { Icon, categoryIcons } from '../../components/Icon'
import { Container, HeaderIconLink, PageHeader, PageTitle } from '../../components/PageHeader'
import { paths } from '../../routes/paths'
import { ConfirmSheet, Sheet } from '../../components/Sheet'
import { EmptyState, ErrorNotice, SkeletonList } from '../../components/States'
import { useToast } from '../../context/ToastProvider'
import { useFetch } from '../../hooks/useFetch'
import { getErrorMessage, getFieldErrors } from '../../lib/api'
import { plural } from '../../lib/format'
import { categoryService, consoleService } from '../../services'
import type { Category } from '../../types'

type Draft = { name: string; description: string; icon: string; isActive: boolean }
const NEW_DRAFT: Draft = { name: '', description: '', icon: categoryIcons[0], isActive: true }

export default function ConsoleCategoriesPage() {
  const notify = useToast()
  const categories = useFetch(() => categoryService.list({ includeInactive: true }), [])
  const stats = useFetch(() => consoleService.categoryUsage(), [])

  const [editing, setEditing] = useState<Category | 'new' | null>(null)
  const [draft, setDraft] = useState<Draft>(NEW_DRAFT)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [saving, setSaving] = useState(false)
  const [sheetError, setSheetError] = useState<string | null>(null)

  const [toDelete, setToDelete] = useState<Category | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState<string | null>(null)

  const counts = new Map(stats.data?.byCategory.map((c) => [c._id, c]))

  function openEditor(target: Category | 'new') {
    setEditing(target)
    setErrors({})
    setSheetError(null)
    setDraft(
      target === 'new'
        ? NEW_DRAFT
        : { name: target.name, description: target.description, icon: target.icon, isActive: target.isActive },
    )
  }

  async function save(e: FormEvent) {
    e.preventDefault()
    if (draft.name.trim().length < 2) return setErrors({ name: 'Give the category a name' })
    setSaving(true)
    setSheetError(null)
    const body = { name: draft.name.trim(), description: draft.description.trim(), icon: draft.icon, isActive: draft.isActive }
    try {
      if (editing === 'new') await categoryService.create(body)
      else if (editing) await categoryService.update(editing._id, body)
      notify(editing === 'new' ? 'Category added' : 'Category saved')
      setEditing(null)
      categories.reload()
      stats.reload()
    } catch (err) {
      setErrors(getFieldErrors(err))
      setSheetError(getErrorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  async function remove() {
    if (!toDelete) return
    setDeleting(true)
    setDeleteError(null)
    try {
      await categoryService.remove(toDelete._id)
      notify('Category deleted')
      setToDelete(null)
      categories.reload()
    } catch (err) {
      setDeleteError(getErrorMessage(err))
    } finally {
      setDeleting(false)
    }
  }

  const list = categories.data ?? []

  return (
    <>
      <PageHeader>
        <div className="flex items-end justify-between gap-3">
          <div className="flex items-center gap-3">
            <HeaderIconLink to={paths.console} label="Back to residences" />
            <div className="flex flex-col gap-1">
              <PageTitle>Categories</PageTitle>
            </div>
          </div>
          <Button variant="leaf" size="sm" onClick={() => openEditor('new')}>
            <Icon name="plus" size={16} stroke={2.4} />
            Add
          </Button>
        </div>
        <p className="text-sm leading-relaxed text-mint-100">
          Shared by every residence. Residents pick one of these when they report an issue.
          {categories.data && stats.data && (
            <> {plural(list.length, 'category', 'categories')} · {plural(stats.data.total, 'report')} across all residences.</>
          )}
        </p>
      </PageHeader>

      <Container className="mt-5">
        <section aria-label="All categories">
          {categories.error ? (
            <ErrorNotice message={categories.error} onRetry={categories.reload} />
          ) : categories.loading ? (
            <SkeletonList count={5} height="h-[70px]" />
          ) : list.length === 0 ? (
            <EmptyState icon="tag" title="No categories yet" action={<Button size="sm" onClick={() => openEditor('new')}>Add the first one</Button>}>
              Residents need at least one category before they can report an issue.
            </EmptyState>
          ) : (
            <ul className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
              {list.map((c, i) => {
                const count = counts.get(c._id)
                return (
                  <li
                    key={c._id}
                    className={`card flex animate-rise items-center gap-3 rounded-2xl py-3 pr-3 pl-3.5 shadow-none ${c.isActive ? '' : 'opacity-70'}`}
                    style={{ animationDelay: `${i * 50}ms` }}
                  >
                    <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-forest-800 text-leaf-400">
                      <Icon name={c.icon} size={20} stroke={1.8} />
                    </span>
                    <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                      <span className="flex items-center gap-2 text-[15px] font-bold text-forest-800">
                        <span className="truncate">{c.name}</span>
                        {!c.isActive && (
                          <span className="rounded-full bg-sage/50 px-2 py-0.5 text-[10px] font-bold text-muted uppercase">Hidden</span>
                        )}
                      </span>
                      <span className="text-xs text-muted">
                        {count ? `${plural(count.count, 'report')} · ${count.open} open` : 'No reports yet'}
                      </span>
                    </div>
                    <Button variant="soft" size="icon" aria-label={`Edit ${c.name}`} onClick={() => openEditor(c)}>
                      <Icon name="edit" size={17} stroke={2} />
                    </Button>
                    <Button
                      variant="danger-outline"
                      size="icon"
                      aria-label={`Delete ${c.name}`}
                      onClick={() => {
                        setDeleteError(null)
                        setToDelete(c)
                      }}
                    >
                      <Icon name="trash" size={17} stroke={2} />
                    </Button>
                  </li>
                )
              })}
            </ul>
          )}
        </section>
      </Container>

      <Sheet open={editing !== null} onClose={() => !saving && setEditing(null)} title={editing === 'new' ? 'New category' : 'Edit category'}>
        <form onSubmit={save} className="flex flex-col gap-4" noValidate>
          <TextField
            label="Name"
            placeholder="e.g. Broken streetlight"
            value={draft.name}
            maxLength={60}
            onChange={(e) => setDraft((d) => ({ ...d, name: e.target.value }))}
            error={errors.name}
          />
          <TextArea
            label="Short description"
            placeholder="Shown to residents under the name"
            rows={3}
            maxLength={300}
            value={draft.description}
            onChange={(e) => setDraft((d) => ({ ...d, description: e.target.value }))}
            error={errors.description}
          />
          <fieldset>
            <legend className="mb-2 text-[13px] font-bold text-forest-800">Icon</legend>
            <div role="radiogroup" aria-label="Icon" className="flex flex-wrap gap-2">
              {categoryIcons.map((name) => {
                const active = draft.icon === name
                return (
                  <button
                    key={name}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    aria-label={name}
                    onClick={() => setDraft((d) => ({ ...d, icon: name }))}
                    className={`btn-press flex size-11 items-center justify-center rounded-xl border-[1.5px] ${
                      active ? 'border-forest-800 bg-forest-800 text-leaf-300' : 'border-line bg-white text-forest-800'
                    }`}
                  >
                    <Icon name={name} size={20} stroke={1.8} />
                  </button>
                )
              })}
            </div>
          </fieldset>
          {editing !== 'new' && (
            <label className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-line bg-white px-4 py-3">
              <span className="flex flex-col">
                <span className="text-sm font-bold text-forest-800">Show to residents</span>
                <span className="text-xs text-muted">Hidden categories stay on old reports but can&rsquo;t be picked.</span>
              </span>
              <input
                type="checkbox"
                checked={draft.isActive}
                onChange={(e) => setDraft((d) => ({ ...d, isActive: e.target.checked }))}
                className="size-5 accent-forest-800"
              />
            </label>
          )}
          {sheetError && <ErrorNotice message={sheetError} />}
          <div className="mt-1 grid grid-cols-[1fr_2fr] gap-2.5">
            <Button variant="soft" onClick={() => setEditing(null)} disabled={saving}>
              Cancel
            </Button>
            <Button type="submit" variant="dark" loading={saving}>
              Save category
            </Button>
          </div>
        </form>
      </Sheet>

      <ConfirmSheet
        open={Boolean(toDelete)}
        title={`Delete “${toDelete?.name ?? ''}”?`}
        message="Categories that are already used by reports can't be deleted. Hide them instead from the edit screen."
        confirmLabel="Delete category"
        busy={deleting}
        error={deleteError}
        onConfirm={remove}
        onClose={() => setToDelete(null)}
      />
    </>
  )
}
