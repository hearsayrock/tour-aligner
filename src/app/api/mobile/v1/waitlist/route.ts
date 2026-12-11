import { joinArtistWaitlist } from '@/app/actions/waitlist'
import { mobileDatabase, MobileError, mobileResponse, requestObject } from '@/lib/mobile-api'

export function POST(request: Request) {
  return mobileResponse(async () => {
    mobileDatabase()
    const { email, bookingProcessGripe } = await requestObject(request)
    if (typeof email !== 'string' || email.length > 320 || typeof bookingProcessGripe !== 'string' || bookingProcessGripe.length > 2000)
      throw new MobileError(400, 'Check your email address and try again.')
    const result = await joinArtistWaitlist({ email, bookingProcessGripe })
    if (!result.ok) throw new MobileError(400, result.message)
    return { joined: true }
  })
}
