import { useState, type FormEvent } from 'react'
import { Button } from '../../components/Button'
import { TextField } from '../../components/Field'
import { Icon, categoryIcons } from '../../components/Icon'
import { IconPicker } from '../../components/IconPicker'
import { ConfirmSheet } from '../../components/Sheet'
import { EmptyState, ErrorNotice, SkeletonList } from '../../components/States'
import { useToast } from '../../context/ToastProvider'
import { useFetch } from '../../hooks/useFetch'
import { getErrorMessage, getFieldErrors } from '../../lib/api'
import { plural, timeAgo } from '../../lib/format'
import { categoryService, currentResidenceService } from '../../services'
import type { OwnCategory } from '../../types'

// the owner's side of categories: approve what residents suggest, and add their own
export function CategoriesTab({ onPendingChange }: { onPendingChange: (pending: number) => void }) {
  const notify = useToast()
  const own = useFetch(() => currentResidenceService.categories(), [])
  // everything residents can pick from, for "move its reports to"
  const usable = useFetch(() => categoryService.list(), [])

  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [rejecting, setRejecting] = useState<OwnCategory | null>(null)
  const [moveTo, setMoveTo] = useState('')
  const [removing, setRemoving] = useState<OwnCategory | null>(null)

  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [icon, setIcon] = useState<string>(categoryIcons[0])
  const [formError, setFormError] = useState<string | null>(null)
  const [adding, setAdding] = useState(false)

  const list = own.data ?? []
  const pending = list.filter((c) => c.status === 'pending')
  const approved = list.filter((c) => c.status === 'approved')

  function afterChange(next: OwnCategory[]) {
    own.setData(next)
    onPendingChange(next.filter((c) => c.status === 'pending').length)
    usable.reload()
  }

  async function run(id: string, work: () => Promise<OwnCategory[]>, message: string) {
    setBusy(id)
    setError(null)
    try {
      afterChange(await work())
      notify(message)
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setBusy(null)
    }
  }

  const approve = (c: OwnCategory) =>
    run(
      c._id,
      async () => {
        await currentResidenceService.approveCategory(c._id)
        return list.map((x) => (x._id === c._id ? { ...x, status: 'approved' as const } : x))
      },
      `"${c.name}" approved. Its reports are now live.`,
    )

  const toggle = (c: OwnCategory) =>
    run(
      c._id,
      async () => {
        const updated = await currentResidenceService.updateCategory(c._id, { isActive: !c.isActive })
        return list.map((x) => (x._id === c._id ? { ...x, isActive: updated.isActive } : x))
      },
      c.isActive ? `"${c.name}" is hidden from the list` : `"${c.name}" is back on the list`,
    )

  async function confirmReject() {
    if (!rejecting || !moveTo) return
    const c = rejecting
    await run(
      c._id,
      async () => {
        await currentResidenceService.rejectCategory(c._id, moveTo)
        return list.filter((x) => x._id !== c._id)
      },
      `"${c.name}" removed. Its ${plural(c.reportCount, 'report')} moved.`,
    )
    setRejecting(null)
    setMoveTo('')
  }

  async function confirmRemove() {
    if (!removing) return
    const c = removing
    await run(
      c._id,
      async () => {
        await currentResidenceService.removeCategory(c._id)
        return list.filter((x) => x._id !== c._id)
      },
      `"${c.name}" deleted`,
    )
    setRemoving(null)
  }

  async function add(e: FormEvent) {
    e.preventDefault()
    setFormError(null)
    if (name.trim().length < 2) {
      setFormError('Give the category a name (at least 2 characters)')
      return
    }
    setAdding(true)
    try {
      const created = await currentResidenceService.addCategory({ name: name.trim(), description: description.trim(), icon })
      afterChange([...list, { ...created, createdBy: null, reportCount: 0 }])
      notify(`"${created.name}" added`)
      setName('')
      setDescription('')
      setIcon(categoryIcons[0])
    } catch (err) {
      setFormError(getFieldErrors(err).name ?? getErrorMessage(err))
    } finally {
      setAdding(false)
    }
  }

  if (own.loading) return <SkeletonList count={3} height="h-20" />
  if (own.error) return <ErrorNotice message={own.error} onRetry={own.reload} />

  // somewhere to move a rejected suggestion's reports: any approved category but itself
  const targets = (usable.data ?? []).filter((c) => c._id !== rejecting?._id)

  return (
    <div className="flex flex-col gap-6">
      {error && <ErrorNotice message={error} />}

      <section className="flex flex-col gap-2.5">
        <SectionTitle title="Waiting for your approval" count={pending.length} />
        {pending.length === 0 ? (
          <EmptyState icon="check" title="Nothing to approve">
            When a resident reports something under a new category, it waits here. Their report stays hidden until you decide.
          </EmptyState>
        ) : (
          <ul className="flex flex-col gap-2.5">
            {pending.map((c) => (
              <li key={c._id} className="card flex flex-col gap-3 rounded-2xl border-gold/50 p-4 shadow-none">
                <div className="flex items-start gap-3">
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-gold/20 text-forest-800">
                    <Icon name="tag" size={18} />
                  </span>
                  <div className="flex min-w-0 flex-col gap-0.5">
                    <span className="text-[15px] font-bold break-words text-forest-800">{c.name}</span>
                    {c.description && <span className="text-[13px] break-words text-muted">{c.description}</span>}
                    <span className="text-xs text-muted">
                      {c.createdBy ? `Suggested by ${c.createdBy.name}` : 'Suggested'} {timeAgo(c.createdAt)} · {plural(c.reportCount, 'report')} waiting
                    </span>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <Button size="sm" variant="primary" className="h-10" loading={busy === c._id} onClick={() => approve(c)}>
                    <Icon name="check" size={15} stroke={2.4} />
                    Approve
                  </Button>
                  <Button size="sm" variant="danger-outline" className="h-10" disabled={busy === c._id} onClick={() => setRejecting(c)}>
                    Not valid
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="flex flex-col gap-2.5">
        <SectionTitle title="Your residence's categories" count={approved.length} />
        <p className="-mt-1 text-[13px] leading-relaxed text-muted">
          Only your residence sees these. The standard ones every residence shares are looked after by EcoTrack.
        </p>
        {approved.length > 0 && (
          <ul className="flex flex-col gap-2">
            {approved.map((c) => (
              <li key={c._id} className="card flex flex-col gap-3 rounded-2xl p-3.5 shadow-none sm:flex-row sm:items-center">
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  <span className={`flex size-9 shrink-0 items-center justify-center rounded-xl ${c.isActive ? 'bg-mint-100 text-forest-800' : 'bg-line/60 text-muted'}`}>
                    <Icon name={c.icon} size={17} />
                  </span>
                  <div className="flex min-w-0 flex-col">
                    <span className={`truncate text-[15px] font-bold ${c.isActive ? 'text-forest-800' : 'text-muted line-through'}`}>{c.name}</span>
                    <span className="text-xs text-muted">
                      {plural(c.reportCount, 'report')}
                      {!c.isActive && ' · hidden'}
                    </span>
                  </div>
                </div>
                <div className="flex gap-2">
                  <Button size="sm" variant="soft" className="h-9 flex-1 sm:flex-none" loading={busy === c._id} onClick={() => toggle(c)}>
                    {c.isActive ? 'Hide' : 'Show'}
                  </Button>
                  {c.reportCount === 0 && (
                    <Button size="sm" variant="danger-outline" className="h-9 flex-1 sm:flex-none" disabled={busy === c._id} onClick={() => setRemoving(c)}>
                      Delete
                    </Button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}

        <form onSubmit={add} noValidate className="card mt-1 flex flex-col gap-3.5 rounded-2xl p-4 shadow-none">
          <span className="text-[15px] font-bold text-forest-800">Add a category</span>
          <TextField label="Name" placeholder="e.g. Street lighting" value={name} maxLength={60} onChange={(e) => setName(e.target.value)} />
          <TextField
            label="What it covers (optional)"
            placeholder="e.g. Broken lights, poles or wiring"
            value={description}
            maxLength={300}
            onChange={(e) => setDescription(e.target.value)}
          />
          <IconPicker value={icon} onChange={setIcon} />
          {formError && <p className="text-[13px] font-medium text-danger">{formError}</p>}
          <Button type="submit" loading={adding}>
            <Icon name="plus" size={17} stroke={2.2} />
            Add category
          </Button>
        </form>
      </section>

      <ConfirmSheet
        open={Boolean(rejecting)}
        title={`Turn down "${rejecting?.name ?? ''}"?`}
        message={
          rejecting && rejecting.reportCount > 0
            ? `Pick where its ${plural(rejecting.reportCount, 'report')} should go instead. They go live under that category.`
            : 'Pick a category for anything filed under it.'
        }
        confirmLabel="Turn it down"
        busy={busy === rejecting?._id}
        confirmDisabled={!moveTo}
        icon="close"
        onConfirm={confirmReject}
        onClose={() => {
          setRejecting(null)
          setMoveTo('')
        }}
      >
        <div role="radiogroup" aria-label="Move reports to" className="flex flex-wrap gap-2">
          {targets.map((c) => (
            <button
              key={c._id}
              type="button"
              role="radio"
              aria-checked={moveTo === c._id}
              onClick={() => setMoveTo(c._id)}
              className={`btn-press flex h-10 items-center gap-1.5 rounded-full border-[1.5px] px-4 text-[13px] ${
                moveTo === c._id ? 'border-forest-800 bg-forest-800 font-bold text-white' : 'border-line bg-white font-medium text-forest-800'
              }`}
            >
              <Icon name={c.icon} size={15} />
              {c.name}
            </button>
          ))}
        </div>
      </ConfirmSheet>

      <ConfirmSheet
        open={Boolean(removing)}
        title={`Delete "${removing?.name ?? ''}"?`}
        message="No report uses it, so nothing else changes."
        confirmLabel="Delete category"
        busy={busy === removing?._id}
        onConfirm={confirmRemove}
        onClose={() => setRemoving(null)}
      />
    </div>
  )
}

function SectionTitle({ title, count }: { title: string; count: number }) {
  return (
    <h2 className="flex items-center gap-2 font-display text-[18px] font-bold text-forest-800">
      {title}
      {count > 0 && <span className="rounded-full bg-mint-100 px-2 text-xs font-bold text-forest-800">{count}</span>}
    </h2>
  )
}
