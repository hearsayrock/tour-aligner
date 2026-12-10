import { mobileDatabase, MobileError, mobileResponse, selectedContext } from '@/lib/mobile-api'
import { loadPublicPage } from '@/lib/mobile-public-pages'

export function GET(request: Request) {
  return mobileResponse(async () => {
    const params = new URL(request.url).searchParams
    const directory = params.get('directory'), slug = params.get('slug')
    if (!slug || slug.length > 255 || (directory !== 'artists' && directory !== 'venues' && directory !== 'events'))
      throw new MobileError(400, 'Choose a public page.')
    const viewer = request.headers.has('Authorization') ? await selectedContext(request) : null
    // Published content always uses the visitor's database permissions, including on an owner's phone.
    return loadPublicPage(mobileDatabase(), directory, slug, viewer)
  })
}
