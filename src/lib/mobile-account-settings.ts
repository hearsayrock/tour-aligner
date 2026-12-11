import type { Profile } from '../types/database'

export type AccountFields = Pick<Profile, 'full_name' | 'phone' | 'location_city' | 'location_state' |
  'primary_role' | 'avatar_url' | 'preferred_contact' | 'notif_new_inquiry' | 'notif_inquiry_response' | 'notif_marketing'>
export type AccountDetails = { fields: AccountFields; email: string; fullWorkspace: boolean }

export function accountUpdates(body: Record<string, unknown>, fullWorkspace: boolean, avatarPrefix: string) {
  const patch: Partial<AccountFields> = {}
  for (const [key, value] of Object.entries(body)) {
    switch (key) {
      case 'full_name': case 'phone': case 'location_city': case 'location_state':
        if (typeof value !== 'string' || value.length > (key === 'location_state' ? 2 : 500)) return null
        patch[key] = value.trim() || null
        break
      case 'notif_marketing': case 'notif_new_inquiry': case 'notif_inquiry_response':
        if (typeof value !== 'boolean') return null
        patch[key] = value
        break
      case 'preferred_contact':
        if (value !== 'email' && value !== 'phone') return null
        patch[key] = value
        break
      case 'primary_role':
        if (value !== 'artist' && !(fullWorkspace && (value === 'venue' || value === 'both'))) return null
        patch[key] = value
        break
      case 'avatar_url':
        if (value !== null && (typeof value !== 'string' || !value.startsWith(avatarPrefix)
          || !/^avatar-[a-zA-Z0-9-]+\.(jpg|png|webp|heic|heif)$/.test(value.slice(avatarPrefix.length)))) return null
        patch[key] = value
        break
      default: return null
    }
  }
  return patch
}
