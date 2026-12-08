import { mobileAccount, mobileResponse, acceptedTerms, MobileError, requestObject } from '@/lib/mobile-api'
import { TERMS_DOCUMENT_KEY, TERMS_DOCUMENT_VERSION } from '@/lib/legal'

export function GET(request: Request) {
  return mobileResponse(async () => {
    const account = await mobileAccount(request)
    if (!await acceptedTerms(account)) return { termsVersion: TERMS_DOCUMENT_VERSION, profiles: [] }
    const { supabase, userId } = account
    const [bands, venues] = await Promise.all([
      supabase.from('bands').select('id,name').eq('user_id', userId).eq('is_active', true).order('name'),
      supabase.from('venues').select('id,name').eq('claimed_by_user_id', userId).eq('is_active', true).order('name'),
    ])
    if (bands.error || venues.error) throw new Error('Profiles unavailable')
    return { termsVersion: null, profiles: [
      ...bands.data.map(row => ({ ...row, kind: 'band' })),
      ...venues.data.map(row => ({ ...row, kind: 'venue' })),
    ] }
  })
}

export function POST(request: Request) {
  return mobileResponse(async () => {
    const { supabase } = await mobileAccount(request)
    const { acceptedVersion } = await requestObject(request)
    if (acceptedVersion !== TERMS_DOCUMENT_VERSION)
      throw new MobileError(428, 'Review the current Terms and Conditions.')
    const { error } = await supabase.rpc('record_legal_document_acceptance', {
      p_document_key: TERMS_DOCUMENT_KEY, p_document_version: TERMS_DOCUMENT_VERSION,
    })
    if (error) throw new MobileError(503, 'We could not record your acceptance. Please try again.')
    return { accepted: true }
  })
}
