import { revalidatePath } from 'next/cache'

export function eventPaths(eventId?: string, slug?: string) {
  revalidatePath('/dashboard')
  revalidatePath('/dashboard/backstage')
  revalidatePath('/dashboard/calendar')
  revalidatePath('/events')
  revalidatePath('/bands/[slug]', 'page')
  revalidatePath('/venues/[slug]', 'page')
  revalidatePath('/dashboard/venues')
  if (eventId) revalidatePath(`/dashboard/backstage/${eventId}`)
  if (slug) revalidatePath(`/events/${slug}`)
}
