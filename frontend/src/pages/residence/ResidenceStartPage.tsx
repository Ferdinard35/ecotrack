import { useState, type FormEvent } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { Button } from '../../components/Button'
import { Icon, type IconName } from '../../components/Icon'
import { Container, PageHeader, PageTitle } from '../../components/PageHeader'
import { VerifiedBadge } from '../../components/Residence'
import { ConfirmSheet } from '../../components/Sheet'
import { useToast } from '../../context/ToastProvider'
import { useAuth } from '../../hooks'
import { getErrorMessage } from '../../lib/api'
import { firstName, timeAgo } from '../../lib/format'
import { paths } from '../../routes/paths'
import { residenceService } from '../../services'

// takes a full link or just the code
function extractCode(text: string): string | null {
  const match = text.trim().match(/(?:join\/)?([A-Za-z0-9]{4,16})\/?$/)
  return match ? match[1].toUpperCase() : null
}

function Choice({ to, icon, title, text, delay }: { to: string; icon: IconName; title: string; text: string; delay: number }) {
  return (
    <Link
      to={to}
      className="card lift flex animate-rise items-center gap-4 p-4"
      style={{ animationDelay: `${delay}ms` }}
    >
      <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-forest-800 text-leaf-400">
        <Icon name={icon} size={24} stroke={1.8} />
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="text-base font-bold text-forest-800">{title}</span>
        <span className="text-[13px] leading-snug text-muted">{text}</span>
      </span>
      <Icon name="back" size={18} className="shrink-0 rotate-180 text-forest-650" />
    </Link>
  )
}

// where anyone without a residence lands
export default function ResidenceStartPage() {
  const { user, membership, pendingRequest, applySession, logout } = useAuth()
  const navigate = useNavigate()
  const notify = useToast()
  const [link, setLink] = useState('')
  const [linkError, setLinkError] = useState<string | null>(null)
  const [cancelling, setCancelling] = useState(false)
  const [confirmCancel, setConfirmCancel] = useState(false)
  const [cancelError, setCancelError] = useState<string | null>(null)

  if (membership) return <Navigate to={paths.home} replace />
  if (!user) return null

  function openLink(e: FormEvent) {
    e.preventDefault()
    const code = extractCode(link)
    if (!code) return setLinkError('Paste the whole invite link, or just the code at the end of it')
    navigate(paths.joinInvite(code))
  }

  async function cancelRequest() {
    setCancelling(true)
    setCancelError(null)
    try {
      applySession(await residenceService.cancelRequest())
      notify('Join request cancelled')
      setConfirmCancel(false)
    } catch (err) {
      setCancelError(getErrorMessage(err))
    } finally {
      setCancelling(false)
    }
  }

  return (
    <>
      <PageHeader narrow>
        <div className="flex items-start justify-between gap-3">
          <div className="flex flex-col gap-1">
            <span className="text-[13px] text-mint-100">Welcome, {firstName(user.name)}</span>
            <PageTitle>Find your residence</PageTitle>
          </div>
          <Button variant="ghost-light" size="sm" className="h-[38px] shrink-0" onClick={() => void logout()}>
            <Icon name="logout" size={16} />
            Log out
          </Button>
        </div>
        <p className="text-sm leading-relaxed text-mint-100">
          Reports, upvotes and comments are shared within a residence: a hall, hostel or neighbourhood. Join yours, or create it if it isn&rsquo;t on EcoTrack yet.
        </p>
      </PageHeader>

      <Container narrow className="mt-5 flex flex-col gap-3">
        {pendingRequest && (
          <section className="animate-rise rounded-[18px] border border-gold/60 bg-gold/15 p-4">
            <div className="flex items-start gap-3">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-gold text-forest-900">
                <Icon name="refresh" size={20} />
              </span>
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <span className="flex flex-wrap items-center gap-2 text-[15px] font-bold text-forest-800">
                  Request sent to {pendingRequest.residence.name}
                  {pendingRequest.residence.verified && <VerifiedBadge />}
                </span>
                <span className="text-[13px] text-muted">
                  Sent {timeAgo(pendingRequest.requestedAt)}. An owner or admin will approve it. You can still join somewhere else with an invite link.
                </span>
              </div>
            </div>
            <Button variant="soft" size="sm" className="mt-3" onClick={() => setConfirmCancel(true)}>
              Cancel request
            </Button>
          </section>
        )}

        <Choice
          to={paths.residenceJoin}
          icon="search"
          title="Join a residence"
          text="Find residences near you or search by name."
          delay={0}
        />
        <Choice
          to={paths.residenceCreate}
          icon="plus"
          title="Create a residence"
          text="Not on EcoTrack yet? Set it up and invite your neighbours."
          delay={80}
        />

        <form onSubmit={openLink} className="card mt-2 flex animate-rise flex-col gap-2.5 p-4 shadow-none" style={{ animationDelay: '160ms' }}>
          <label htmlFor="invite" className="text-sm font-bold text-forest-800">
            Got an invite link?
          </label>
          <div className="flex gap-2">
            <input
              id="invite"
              value={link}
              onChange={(e) => {
                setLink(e.target.value)
                setLinkError(null)
              }}
              placeholder="Paste the link or code"
              className="field h-12 min-w-0 flex-1 text-sm"
              aria-invalid={linkError ? true : undefined}
            />
            <Button type="submit" variant="dark" size="md" disabled={!link.trim()}>
              Open
            </Button>
          </div>
          {linkError && <p className="text-[13px] font-medium text-danger">{linkError}</p>}
        </form>
      </Container>

      <ConfirmSheet
        open={confirmCancel}
        title="Cancel your join request?"
        message={`${pendingRequest?.residence.name ?? 'The residence'} will no longer see your request.`}
        confirmLabel="Cancel request"
        cancelLabel="Keep waiting"
        busy={cancelling}
        error={cancelError}
        onConfirm={cancelRequest}
        onClose={() => setConfirmCancel(false)}
      />
    </>
  )
}
