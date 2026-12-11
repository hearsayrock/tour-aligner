import { hasFullWorkspaceAccess } from '@/lib/deployment-environment'
import { accountUpdates } from '@/lib/mobile-account-settings'
import { MobileError, mobileResponse, mobileTermsAccount, requestObject } from '@/lib/mobile-api'

async function details(request: Request) {
  const { supabase, userId, email } = await mobileTermsAccount(request)
  const { data, error } = await supabase.from('profiles')
    .select('full_name,phone,location_city,location_state,primary_role,avatar_url,preferred_contact,notif_new_inquiry,notif_inquiry_response,notif_marketing,is_admin')
    .eq('id', userId).single()
  if (error) throw error
  const { is_admin, ...fields } = data
  return { supabase, userId, details: { fields, email, fullWorkspace: hasFullWorkspaceAccess(is_admin) } }
}

export function GET(request: Request) {
  return mobileResponse(async () => (await details(request)).details)
}

export function POST(request: Request) {
  return mobileResponse(async () => {
    const { supabase, userId, details: current } = await details(request)
    const avatarPrefix = supabase.storage.from('avatars').getPublicUrl(userId).data.publicUrl + '/'
    const updates = accountUpdates(await requestObject(request), current.fullWorkspace, avatarPrefix)
    if (!updates) throw new MobileError(400, 'Check your account details and try again.')
    if (Object.keys(updates).length) {
      const { error } = await supabase.from('profiles').update(updates).eq('id', userId).select('id').single()
      if (error) throw error
    }
    return { saved: true }
  })
}
