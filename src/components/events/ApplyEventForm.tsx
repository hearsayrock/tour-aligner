'use client'

import { useState, useTransition } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { LinkifiedText } from '@/components/contact/LinkifiedText'
import { buttonBaseClass } from '@/components/ui/primitives'
import { applyToEvent, updateMembershipStatus } from '@/app/actions/events'
import type { EventArtistMembership } from '@/types/database'

type BandOption = {
  id: string
  name: string
}

type ExistingMembership = Pick<EventArtistMembership, 'id' | 'status' | 'source' | 'invitation_note'>

export function ApplyEventForm({
  eventId,
  bands,
  existingMembership,
  acceptHref,
  declineHref,
}: {
  eventId: string
  bands: BandOption[]
  existingMembership?: ExistingMembership | null
  acceptHref?: string
  declineHref?: string
}) {
  const router = useRouter()
  const [note, setNote] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [sent, setSent] = useState(false)
  const [isPending, startTransition] = useTransition()
  const bandId = bands[0]?.id ?? ''

  if (existingMembership?.status === 'applied') {
    return (
      <div className="rounded-2xl border border-warning-border bg-warning-tint p-5 text-sm text-warning-text">
        Your application is waiting for the venue.
      </div>
    )
  }

  if (existingMembership?.status === 'invited') {
    const membershipId = existingMembership.id

    function respond(status: 'accepted' | 'declined') {
      setError(null)
      startTransition(async () => {
        const result = await updateMembershipStatus({ membershipId, status })
        if (result.error) {
          setError(result.error)
          return
        }
        const nextHref = status === 'accepted' ? acceptHref : declineHref
        if (nextHref && nextHref !== window.location.pathname + window.location.search) {
          router.replace(nextHref, { scroll: status === 'declined' })
        } else {
          router.refresh()
        }
      })
    }

    return (
      <div className="rounded-2xl border border-warning-border bg-warning-tint p-4">
        <p className="text-sm text-warning-text">This venue invited you to Backstage. Chat opens once you accept.</p>
        {existingMembership.invitation_note && (
          <LinkifiedText text={existingMembership.invitation_note} className="mt-3 whitespace-pre-wrap break-words text-sm text-ink" />
        )}
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" onClick={() => respond('accepted')} disabled={isPending} className={buttonBaseClass('primary')}>
            Accept invite
          </button>
          <button type="button" onClick={() => respond('declined')} disabled={isPending} className={buttonBaseClass('secondary')}>
            Decline
          </button>
        </div>
        {error && <p role="alert" className="mt-2 text-sm text-red-600">{error}</p>}
      </div>
    )
  }

  if (existingMembership?.status === 'declined') {
    return (
      <p className="text-sm text-text-secondary">
        {existingMembership.source === 'invitation' ? 'Invitation declined.' : 'Application declined.'}
      </p>
    )
  }

  if (existingMembership?.status === 'removed') {
    return <p className="text-sm text-text-secondary">This artist was removed from the lineup.</p>
  }

  if (bands.length === 0) {
    return (
      <p className="text-sm text-muted">
        Create an artist profile before applying.{' '}
        <Link href="/dashboard/bands/new" className="text-ink underline underline-offset-2 hover:underline">
          Add artist
        </Link>
      </p>
    )
  }

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)
    setSent(false)

    startTransition(async () => {
      const result = await applyToEvent({ eventId, bandId, note })
      if (result.error) {
        setError(result.error)
        return
      }
      setSent(true)
      setNote('')
      router.refresh()
    })
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <div>
        <label className="mb-1.5 block text-sm text-text-secondary">Application note</label>
        <textarea value={note} onChange={(event) => setNote(event.target.value)} rows={4} required placeholder="Tell the venue why this artist fits the event." className="w-full resize-none rounded-xl border border-border bg-surface-2 px-3 py-2.5 text-sm focus:outline-none focus:border-brand" />
      </div>
      {error && <p className="text-sm text-red-500">{error}</p>}
      {sent && <p className="text-sm text-success">Application sent.</p>}
      <button type="submit" disabled={isPending || !bandId} className="w-full rounded-xl bg-brand px-4 py-2.5 text-sm font-semibold text-on-brand disabled:opacity-50">
        {isPending ? 'Applying...' : 'Apply to Event'}
      </button>
    </form>
  )
}
