import { loadBackstageConversation, loadDockBackstages, postBackstageMessage, readBackstageMessage } from '@/lib/chat-dock-server'
import { selectedContext, MobileError, mobileResponse, requestObject, uuid } from '@/lib/mobile-api'

export function GET(request: Request) {
  return mobileResponse(async () => {
    const context = await selectedContext(request)
    const eventId = new URL(request.url).searchParams.get('eventId')
    if (eventId === null) {
      const rooms = await loadDockBackstages(context)
      return { rooms: rooms.map(({ id, title, date, startTime, status, venueName, canChat, unread }) =>
        ({ id, title, date, startTime, status, venueName, canChat, unread })) }
    }
    if (!uuid.test(eventId)) throw new MobileError(400, 'Choose an event.')
    const { backstage, messages } = await loadBackstageConversation(context, eventId)
    return { canChat: backstage.canChat, messages }
  })
}

export function POST(request: Request) {
  return mobileResponse(async () => {
    const context = await selectedContext(request)
    const { eventId, requestId, body } = await requestObject(request)
    if (typeof eventId !== 'string' || !uuid.test(eventId) || typeof requestId !== 'string' || !uuid.test(requestId))
      throw new MobileError(400, 'Invalid message request.')
    if (typeof body !== 'string' || !body.trim()) throw new MobileError(400, 'Message cannot be empty.')
    await postBackstageMessage(context, eventId, body, requestId)
    return { id: requestId }
  })
}

export function PATCH(request: Request) {
  return mobileResponse(async () => {
    const context = await selectedContext(request)
    const { eventId, messageId } = await requestObject(request)
    if (typeof eventId !== 'string' || !uuid.test(eventId) || typeof messageId !== 'string' || !uuid.test(messageId))
      throw new MobileError(400, 'Choose a Backstage message.')
    await readBackstageMessage(context, eventId, messageId)
    return { success: true }
  })
}
