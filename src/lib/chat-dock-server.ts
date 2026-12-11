import 'server-only'

import { cookies } from 'next/headers'
import { insertBackstageReply } from '@/lib/backstage-message'
import { advanceBackstageRead } from '@/lib/backstage-read'
import { createClient } from '@/lib/supabase/server'
import { getManagedUserData } from '@/lib/managed-user-data'
import { hasFullWorkspaceAccess } from '@/lib/deployment-environment'
import { canUseWorkspace } from '@/lib/workspace-access-server'
import {
  ACTIVE_IDENTITY_COOKIE,
  resolveRequiredActiveIdentity,
  identityValue,
  parseIdentityValue,
  type ManagedIdentity,
} from '@/lib/managed-identity'
import {
  createPrivateChatProfileLookup,
  getPrivateChatPartner,
  getPrivateChatViewerSlot,
  hasUnreadPrivateChat,
  hydratePrivateChatThread,
  isIncomingPrivateChatRequest,
  isPrivateChatArchived,
} from '@/lib/private-chat'
import {
  backstageDockMessage,
  DOCK_MESSAGE_PAGE_SIZE,
  isDockMessageCursor,
  type DockMessageCursor,
  type DockSelection,
  type DockConversation,
  canChatInBackstage,
  hasUnreadBackstage,
  type ChatProfile,
  type DockBackstage,
  type DockPrivateChat,
} from '@/lib/chat-dock'
import type { BackstageMessage, PrivateChatMessage, PrivateChatThread } from '@/types/database'

export async function getChatDockContext() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return null
  const [{ bands, venues, profile }, cookieStore] = await Promise.all([
    getManagedUserData(user.id),
    cookies(),
  ])
  if (!hasFullWorkspaceAccess(profile?.is_admin === true)) return null
  const identities: ManagedIdentity[] = [
    ...bands.map((band) => ({
      kind: 'band' as const,
      id: band.id,
      name: band.name,
      href: `/bands/${band.slug}`,
    })),
    ...venues.map((venue) => ({
      kind: 'venue' as const,
      id: venue.id,
      name: venue.name,
      href: `/venues/${venue.slug}`,
    })),
  ]
  return {
    supabase,
    userId: user.id,
    identities,
    isAdmin: profile?.is_admin ?? false,
    identity: resolveRequiredActiveIdentity(cookieStore.get(ACTIVE_IDENTITY_COOKIE)?.value, identities)
      .activeIdentity,
  }
}

export class ChatDockAccessError extends Error {}

export async function requireChatDockContext(expectedIdentity: string) {
  const cookieStore = await cookies()
  const selected = parseIdentityValue(cookieStore.get(ACTIVE_IDENTITY_COOKIE)?.value)
  if (selected && selected.kind !== 'all' && `${selected.kind}:${selected.id}` === expectedIdentity) {
    // The dock host loads the full profile menu. A conversation read needs only
    // proof that this user still owns the selected, active profile.
    const supabase = await createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()
    if (!user) throw new ChatDockAccessError('Sign in to use chats.')
    if (!await canUseWorkspace(supabase, user.id)) throw new ChatDockAccessError('Chats are unavailable.')
    return requireOwnedChatProfile(supabase, user.id, selected)
  }
  // No explicit selection can still resolve to a single managed profile. Keep
  // the existing resolution rules for that case and for stale selection cookies.
  const context = await getChatDockContext()
  if (!context) throw new ChatDockAccessError('Sign in to use chats.')
  if (!context.identity || identityValue(context.identity) !== expectedIdentity) {
    throw new ChatDockAccessError('Your selected profile changed. Reopen the chat to continue.')
  }
  return { ...context, identity: context.identity }
}

export async function requireOwnedChatProfile(
  supabase: Awaited<ReturnType<typeof createClient>>,
  userId: string,
  selected: Pick<ManagedIdentity, 'kind' | 'id'>
) {
  const profile =
    selected.kind === 'band'
      ? await supabase
          .from('bands')
          .select('id, name, slug')
          .eq('id', selected.id)
          .eq('user_id', userId)
          .eq('is_active', true)
          .maybeSingle()
      : await supabase
          .from('venues')
          .select('id, name, slug')
          .eq('id', selected.id)
          .eq('claimed_by_user_id', userId)
          .eq('is_active', true)
          .maybeSingle()
  if (profile.error || !profile.data)
    throw new ChatDockAccessError('Your selected profile changed. Reopen the chat to continue.')
  return {
    supabase,
    userId,
    identity: {
      kind: selected.kind,
      id: profile.data.id,
      name: profile.data.name,
      href: `/${selected.kind === 'band' ? 'bands' : 'venues'}/${profile.data.slug}`,
    },
  }
}

type Context = Awaited<ReturnType<typeof requireChatDockContext>>
type ThreadRow = PrivateChatThread & { private_chat_messages: Array<{ body: string; created_at: string }> }

// The Dashboard polls for a badge. Only read activity fields for this profile's active threads.
export async function loadPrivateChatAttentionCount({ supabase, identity }: Context) {
  const activeParticipant = (slot: 'one' | 'two') =>
    `and(participant_${slot}_kind.eq.${identity.kind},participant_${slot}_id.eq.${identity.id},participant_${slot}_archived_at.is.null)`
  const pageSize = 200
  let count = 0
  let after: string | undefined
  for (;;) {
    let query = supabase.from('private_chat_threads').select(
      'id,status,requested_by_kind,requested_by_id,last_message_at,participant_one_kind,participant_one_id,participant_two_kind,participant_two_id,participant_one_last_read_at,participant_two_last_read_at'
    ).or(`${activeParticipant('one')},${activeParticipant('two')}`).order('id').limit(pageSize)
    if (after) query = query.gt('id', after)
    const { data, error } = await query
    if (error) throw new Error('Could not load chat activity.')
    for (const thread of data ?? []) {
      if (hasUnreadPrivateChat(thread, identity) || isIncomingPrivateChatRequest(thread, identity)) count++
    }
    if (!data || data.length < pageSize) return count
    after = data[data.length - 1].id
  }
}

export async function loadDockPrivateChats(
  { supabase, identity }: Context,
  threadId?: string
): Promise<DockPrivateChat[]> {
  let query = supabase
    .from('private_chat_threads')
    .select(threadId ? '*' : '*, private_chat_messages(body, created_at)')
    .or(
      `and(participant_one_kind.eq.${identity.kind},participant_one_id.eq.${identity.id}),and(participant_two_kind.eq.${identity.kind},participant_two_id.eq.${identity.id})`
    )
    .order('last_message_at', { ascending: false, nullsFirst: false })
  if (!threadId)
    query = query
      .order('created_at', { referencedTable: 'private_chat_messages', ascending: false })
      .limit(1, { referencedTable: 'private_chat_messages' })
  if (threadId) query = query.eq('id', threadId)
  const { data, error } = await query
  if (error) throw new Error('Could not load private chats. Try again.')
  const threads = (data ?? []) as unknown as ThreadRow[]
  const bandIds = [
    ...new Set(
      threads
        .flatMap((thread) => [
          thread.participant_one_kind === 'band' ? thread.participant_one_id : null,
          thread.participant_two_kind === 'band' ? thread.participant_two_id : null,
        ])
        .filter((id): id is string => !!id)
    ),
  ]
  const venueIds = [
    ...new Set(
      threads
        .flatMap((thread) => [
          thread.participant_one_kind === 'venue' ? thread.participant_one_id : null,
          thread.participant_two_kind === 'venue' ? thread.participant_two_id : null,
        ])
        .filter((id): id is string => !!id)
    ),
  ]
  const [bands, venues] = await Promise.all([
    bandIds.length
      ? supabase.from('bands').select('id, name, slug, user_id, profile_photo_url, page_published').in('id', bandIds)
      : Promise.resolve({ data: [], error: null }),
    venueIds.length
      ? supabase
          .from('venues')
          .select('id, name, slug, location_city, location_state, claimed_by_user_id, profile_photo_url')
          .in('id', venueIds)
      : Promise.resolve({ data: [], error: null }),
  ])
  if (bands.error || venues.error) throw new Error('Could not load chat profiles. Try again.')
  const lookup = createPrivateChatProfileLookup({ bands: bands.data ?? [], venues: venues.data ?? [] })
  const photos = new Map(
    [...(bands.data ?? []), ...(venues.data ?? [])].map((profile) => [profile.id, profile.profile_photo_url])
  )
  return threads.flatMap((row) => {
    const thread = hydratePrivateChatThread(row, lookup)
    if (!getPrivateChatViewerSlot(thread, identity)) return []
    const partner = getPrivateChatPartner(thread, identity)
    if (!partner) return []
    return [
      {
        thread,
        partner: {
          ...partner,
          href: partner.href,
          photo: photos.get(partner.id) ?? null,
        },
        preview: row.private_chat_messages?.[0]?.body ?? '',
        unread: hasUnreadPrivateChat(thread, identity),
        archived: isPrivateChatArchived(thread, identity),
      },
    ]
  })
}

type EventRow = {
  id: string
  slug: string
  title: string
  venue_id: string
  event_date: string
  start_time: string
  status: DockBackstage['status']
  venues: { name: string; profile_photo_url: string | null } | null
  backstage_messages: Array<{ body: string; created_at: string }>
}

export async function loadDockBackstages(
  { supabase, userId, identity }: Context,
  eventId?: string
): Promise<DockBackstage[]> {
  const memberships =
    identity.kind === 'band'
      ? await supabase
          .from('event_artist_memberships')
          .select('id, event_id, status')
          .eq('band_id', identity.id)
          .in('status', ['invited', 'accepted', 'removal_requested'])
          // A conversation request only needs the selected room's membership.
          .match(eventId ? { event_id: eventId } : {})
      : { data: [], error: null }
  if (memberships.error) throw new Error('Could not load Backstage invitations. Try again.')
  const memberRows = memberships.data ?? []
  if (identity.kind === 'band' && !memberRows.length) return []
  let query = supabase
    .from('events')
    .select(
      'id, slug, title, venue_id, event_date, start_time, status, venues(name, profile_photo_url), backstage_messages(body, created_at)'
    )
    .order('event_date', { ascending: false })
    .order('created_at', { referencedTable: 'backstage_messages', ascending: false })
    .limit(1, { referencedTable: 'backstage_messages' })
  query =
    identity.kind === 'venue'
      ? query.eq('venue_id', identity.id)
      : query.in(
          'id',
          memberRows.map((membership) => membership.event_id)
        )
  if (eventId) query = query.eq('id', eventId)
  const [{ data, error }, reads] = await Promise.all([
    query,
    supabase.from('backstage_read_states').select('event_id, last_read_at').eq('user_id', userId),
  ])
  if (error || reads.error) throw new Error('Could not load Backstage chats. Try again.')
  const readLookup = new Map((reads.data ?? []).map((read) => [read.event_id, read.last_read_at]))
  return ((data ?? []) as unknown as EventRow[])
    .map((event) => {
      const membership = memberRows.find((row) => row.event_id === event.id)
      const canChat = canChatInBackstage(identity.kind, membership?.status ?? null)
      const latest = canChat ? event.backstage_messages?.[0] : null
      return {
        id: event.id,
        slug: event.slug,
        title: event.title,
        venueName: event.venues?.name ?? 'Venue',
        photo: event.venues?.profile_photo_url ?? null,
        date: event.event_date,
        startTime: event.start_time,
        status: event.status,
        membershipId: membership?.id ?? null,
        membershipStatus: membership?.status ?? null,
        canChat,
        preview: latest?.body ?? '',
        lastMessageAt: latest?.created_at ?? null,
        unread: hasUnreadBackstage(latest?.created_at ?? null, readLookup.get(event.id) ?? null),
      }
    })
    .sort((a, b) => (b.lastMessageAt ?? b.date).localeCompare(a.lastMessageAt ?? a.date))
}

export async function loadMessages(
  context: Context,
  kind: DockSelection['kind'],
  id: string,
  cursor?: DockMessageCursor
) {
  if (cursor && !isDockMessageCursor(cursor)) throw new Error('Could not load messages. Try again.')
  let query = context.supabase
    .from(kind === 'private' ? 'private_chat_messages' : 'backstage_messages')
    .select('*')
    .eq(kind === 'private' ? 'thread_id' : 'event_id', id)
    .order('created_at', { ascending: false })
    .order('id', { ascending: false })
    .limit(DOCK_MESSAGE_PAGE_SIZE + 1)
  if (cursor)
    query = query.or(
      `created_at.lt.${cursor.createdAt},and(created_at.eq.${cursor.createdAt},id.lt.${cursor.id})`
    )
  const { data, error } = await query
  if (error) throw new Error('Could not load messages. Try again.')
  const rows = (data ?? []) as Array<PrivateChatMessage | BackstageMessage>
  const page = rows.slice(0, DOCK_MESSAGE_PAGE_SIZE).reverse()
  const oldest = page[0]
  return {
    messages: page,
    hasMoreMessages: rows.length > DOCK_MESSAGE_PAGE_SIZE,
    nextCursor: oldest ? { createdAt: oldest.created_at, id: oldest.id } : null,
  }
}

export async function loadBackstageConversation(
  context: Context,
  eventId: string,
  cursor?: DockMessageCursor
): Promise<Extract<DockConversation, { kind: 'backstage' }>> {
  const [backstage] = await loadDockBackstages(context, eventId)
  if (!backstage) throw new ChatDockAccessError('This Backstage is not available for the selected profile.')
  // User-level RLS can grant access through another managed profile. Enforce the
  // selected profile's membership before returning any room messages.
  if (!backstage.canChat)
    return {
      kind: 'backstage',
      backstage,
      messages: [],
      artistNames: {},
      hasMoreMessages: false,
      nextCursor: null,
    }
  const [page, memberships] = await Promise.all([
    loadMessages(context, 'backstage', eventId, cursor),
    context.supabase
      .from('event_artist_memberships')
      .select('band_id, bands(name)')
      .eq('event_id', eventId),
  ])
  if (memberships.error) throw new Error('Could not load Backstage messages. Try again.')
  const artistNames = Object.fromEntries(
    ((memberships.data ?? []) as unknown as Array<{ band_id: string; bands: { name: string } | null }>).map(
      (row) => [row.band_id, row.bands?.name ?? 'Artist']
    )
  )
  return {
    kind: 'backstage',
    ...page,
    backstage,
    artistNames,
    messages: (page.messages as BackstageMessage[]).map((message) =>
      backstageDockMessage(message, context.identity, backstage.venueName, artistNames)
    ),
  }
}

// Both adapters supply an owned active identity. The event check also scopes
// admin and multi-profile users, whose database visibility may be broader.
export async function postBackstageMessage(
  context: Context,
  eventId: string,
  text: string,
  requestId?: string
) {
  const body = text.trim()
  if (!body) throw new Error('Message cannot be empty.')
  const [room] = await loadDockBackstages(context, eventId)
  if (!room?.canChat) throw new ChatDockAccessError('This profile cannot post in this Backstage.')

  await insertBackstageReply(context, eventId, body, requestId)
  return room
}

export async function readBackstageMessage(context: Context, eventId: string, messageId: string) {
  const [room] = await loadDockBackstages(context, eventId)
  if (!room?.canChat) throw new ChatDockAccessError('This Backstage is not available for the selected profile.')
  await advanceBackstageRead(context, eventId, messageId)
}

export function toChatProfile(
  row: {
    id: string
    name: string
    slug: string
    profile_photo_url: string | null
    location_city: string | null
    location_state: string | null
  },
  kind: ChatProfile['kind']
): ChatProfile {
  return {
    id: row.id,
    name: row.name,
    kind,
    href: `/${kind === 'band' ? 'bands' : 'venues'}/${row.slug}`,
    photo: row.profile_photo_url,
    meta: [kind === 'band' ? 'Artist' : 'Venue', row.location_city, row.location_state]
      .filter(Boolean)
      .join(' · '),
  }
}
