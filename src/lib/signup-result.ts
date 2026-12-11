export const existingEmailMessage = "This email is already in use.  If you've forgotten your password, select Forgot my Password"
export const forgotPasswordLabel = 'Forgot my Password'

type SignupResult = {
  data: { session: unknown; user: { identities?: unknown[]; invited_at?: string } | null }
  error: { code?: string } | null
}

export function emailAlreadyRegistered({ data, error }: SignupResult) {
  if (error) return error.code === 'user_already_exists' || error.code === 'email_exists'
  // With confirmation enabled, Auth can return a user with no identities
  // for a repeat signup. Invited users also have their identities redacted.
  return !data.session && !data.user?.invited_at && data.user?.identities?.length === 0
}
