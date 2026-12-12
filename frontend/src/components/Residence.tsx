import { useState, type ReactNode } from 'react'
import { useToast } from '../context/ToastProvider'
import { getErrorMessage } from '../lib/api'
import { plural } from '../lib/format'
import { inviteUrl } from '../routes/paths'
import type { ResidenceListItem, ResidenceRole } from '../types'
import { Button } from './Button'
import { Icon } from './Icon'
import { ConfirmSheet } from './Sheet'

export function VerifiedBadge({ light = false, className = '' }: { light?: boolean; className?: string }) {
  return (
    <span
      title="Verified by EcoTrack"
      className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold ${
        light ? 'bg-white/15 text-mint-100' : 'bg-mint-100 text-forest-800'
      } ${className}`}
    >
      <Icon name="check" size={12} stroke={2.6} />
      Verified
    </span>
  )
}

const ROLE_STYLE: Record<ResidenceRole, string> = {
  owner: 'bg-gold/20 text-forest-900 ring-1 ring-inset ring-gold/60',
  admin: 'bg-teal/15 text-forest-900 ring-1 ring-inset ring-teal/50',
  resident: 'bg-mint-100 text-forest-800 ring-1 ring-inset ring-forest-800/10',
}
const ROLE_DOT: Record<ResidenceRole, string> = { owner: 'bg-gold', admin: 'bg-teal', resident: 'bg-forest-650' }
const ROLE_LABEL: Record<ResidenceRole, string> = { owner: 'Owner', admin: 'Admin', resident: 'Resident' }

export function RoleBadge({ role, className = '' }: { role: ResidenceRole; className?: string }) {
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] leading-[18px] font-bold ${ROLE_STYLE[role]} ${className}`}
    >
      <span aria-hidden className={`size-1.5 rounded-full ${ROLE_DOT[role]}`} />
      {ROLE_LABEL[role]}
    </span>
  )
}

export function roleLabel(role: ResidenceRole) {
  return ROLE_LABEL[role]
}

export function PrivacyNote({ children }: { children?: ReactNode }) {
  return (
    <p className="flex items-start gap-2 rounded-xl bg-mint-50 px-3 py-2.5 text-xs leading-relaxed text-muted">
      <Icon name="lock" size={14} className="mt-0.5 shrink-0 text-forest-650" />
      <span>
        {children ?? (
          <>
            Your location is only used once, to check which residence you&rsquo;re in. EcoTrack never saves where you are.
          </>
        )}
      </span>
    </p>
  )
}

function distanceText(m: number) {
  return m < 1000 ? `${m} m away` : `${(m / 1000).toFixed(1)} km away`
}

export function ResidenceRow({ residence, action }: { residence: ResidenceListItem; action?: ReactNode }) {
  const details = [
    plural(residence.residentCount, 'resident'),
    residence.distanceMeters !== undefined ? distanceText(residence.distanceMeters) : null,
  ].filter(Boolean)
  return (
    <li className="card flex animate-rise flex-col gap-3 rounded-2xl p-3.5 shadow-none sm:flex-row sm:items-center">
      <div className="flex min-w-0 flex-1 items-start gap-3">
        <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-forest-800 text-leaf-400">
          <Icon name="home" size={20} stroke={1.8} />
        </span>
        <div className="flex min-w-0 flex-col gap-1">
          <span className="flex flex-wrap items-center gap-2">
            <span className="text-[15px] font-bold text-forest-800">{residence.name}</span>
            {residence.verified && <VerifiedBadge />}
          </span>
          <span className="text-xs text-muted">{details.join(' · ')}</span>
          {residence.inside && (
            <span className="flex items-center gap-1 text-xs font-semibold text-forest-650">
              <Icon name="pin" size={13} />
              You&rsquo;re inside this residence
            </span>
          )}
          {residence.reasons && (
            <span className="text-xs font-semibold text-danger">
              {residence.reasons.includes('nearby') && residence.reasons.includes('similar name')
                ? 'Same name and same place'
                : residence.reasons.includes('nearby')
                  ? 'Less than 200 m from your location'
                  : 'Almost the same name'}
            </span>
          )}
        </div>
      </div>
      {action && <div className="flex shrink-0 gap-2 sm:justify-end">{action}</div>}
    </li>
  )
}

// owner/admin only
export function InviteLinkCard({ code, onRegenerate }: { code: string; onRegenerate?: () => Promise<string> }) {
  const notify = useToast()
  const [confirming, setConfirming] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const url = inviteUrl(code)
  const canShare = typeof navigator !== 'undefined' && 'share' in navigator

  async function copy() {
    try {
      await navigator.clipboard.writeText(url)
      notify('Invite link copied')
    } catch {
      notify('Could not copy. Select the link and copy it yourself.', 'error')
    }
  }

  async function share() {
    try {
      await navigator.share({ title: 'Join my residence on EcoTrack', url })
    } catch {
      /* the user closed the share sheet */
    }
  }

  async function regenerate() {
    if (!onRegenerate) return
    setBusy(true)
    setError(null)
    try {
      await onRegenerate()
      notify('New invite link created. The old one no longer works.')
      setConfirming(false)
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="card flex flex-col gap-3 p-4 shadow-none">
      <div className="flex items-center gap-2">
        <Icon name="send" size={18} className="text-forest-650" />
        <h3 className="text-sm font-bold text-forest-800">Invite link</h3>
      </div>
      <p className="text-xs text-muted">Anyone with this link can join your residence from anywhere.</p>
      <div className="flex items-center gap-2 rounded-xl border border-line bg-white px-3 py-2.5">
        <span className="min-w-0 flex-1 truncate font-mono text-[13px] text-ink" title={url}>
          {url}
        </span>
        <span className="shrink-0 rounded-md bg-mint-50 px-2 py-0.5 font-mono text-xs font-bold tracking-wider text-forest-800">{code}</span>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant="dark" onClick={copy}>
          <Icon name="check" size={16} />
          Copy link
        </Button>
        {canShare && (
          <Button size="sm" variant="soft" onClick={share}>
            <Icon name="send" size={16} />
            Share
          </Button>
        )}
        {onRegenerate && (
          <Button size="sm" variant="soft" onClick={() => setConfirming(true)}>
            <Icon name="refresh" size={16} />
            New link
          </Button>
        )}
      </div>
      <ConfirmSheet
        open={confirming}
        title="Create a new invite link?"
        message="The current link will stop working straight away. People who already joined stay in the residence."
        confirmLabel="Create new link"
        cancelLabel="Keep current link"
        tone="neutral"
        icon="refresh"
        busy={busy}
        error={error}
        onConfirm={regenerate}
        onClose={() => setConfirming(false)}
      />
    </section>
  )
}
