'use client'

import { Suspense, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import {localReturn} from '@/lib/studio/return-path'
import Image from 'next/image'
import { createClient } from '@/lib/supabase/client'
import { OAuthButtons } from '@/components/auth/OAuthButtons'
import { ForgotPasswordForm } from '@/components/auth/ForgotPasswordForm'
import { emailAlreadyRegistered, existingEmailMessage, forgotPasswordLabel } from '@/lib/signup-result'
import { TERMS_DOCUMENT_VERSION } from '@/lib/legal'
import { ProcessingOverlay } from '@/components/ui/ProcessingOverlay'

export default function SignupPage(){return <Suspense><SignupForm/></Suspense>}
function SignupForm() {
  const next=localReturn(useSearchParams().get('redirectTo'))
  const login='/login'+(next?'?redirectTo='+encodeURIComponent(next):'')
  const router = useRouter()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [checkEmail, setCheckEmail] = useState(false)
  const [agreed, setAgreed] = useState(false)
  const [duplicateAddress, setDuplicateAddress] = useState('')
  const [recover, setRecover] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    setDuplicateAddress('')

    if (!agreed) {
      setError('You must agree to the Terms and Conditions to create an account.')
      return
    }

    if (password !== confirmPassword) {
      setError('Passwords do not match.')
      return
    }

    setLoading(true)

    const supabase = createClient()
    const result = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: {
        // Where the confirmation email's {{ .ConfirmationURL }} lands after Supabase verifies it.
        // Must be listed under Auth > URL Configuration > Redirect URLs, or Supabase falls back to the Site URL.
        emailRedirectTo: window.location.origin+login,
        data: {
          full_name: name,
          // The database records this acceptance when the account is created.
          terms_document_version: TERMS_DOCUMENT_VERSION,
        },
      },
    })

    if (emailAlreadyRegistered(result)) {
      setDuplicateAddress(email.trim())
      setLoading(false)
      return
    }
    if (result.error) {
      setError(result.error.message)
      setLoading(false)
      return
    }

    // Auto-confirmed (e.g. email confirmation disabled in Supabase)
    if (result.data.session) {
      localStorage.setItem('ta_last_auth_provider', 'email')
      router.push(next||'/onboarding')
      return
    }

    // Email confirmation required
    setCheckEmail(true)
    setLoading(false)
  }

  if (recover) return <ForgotPasswordForm initialEmail={duplicateAddress} />
  if (checkEmail) {
    return (
      <div className="w-full max-w-sm text-center">
        <div className="mb-8">
          <Link href="/">
            <Image src="/touraligner/brand/touraligner-logo.svg" alt="TourAligner" width={160} height={44} priority className="mx-auto" />
          </Link>
        </div>
        <div className="bg-surface border border-border rounded-xl p-8">
          <div className="text-4xl mb-4">📬</div>
          <h1 className="text-xl font-semibold mb-2">Check your email</h1>
          <p className="text-sm text-muted leading-relaxed">
            We sent a confirmation link to{' '}
            <span className="text-ink font-medium">{email}</span>. Click it to activate
            your account.
          </p>
        </div>
      </div>
    )
  }

  return (
    <div className="w-full max-w-sm">
      {loading && <ProcessingOverlay />}
      <div className="text-center mb-8">
        <Link href="/">
          <Image src="/touraligner/brand/touraligner-logo.svg" alt="TourAligner" width={160} height={44} priority className="mx-auto" />
        </Link>
      </div>

      <div className="bg-surface border border-border rounded-xl p-8">
        <h1 className="text-xl font-semibold mb-6">Create account</h1>

        <OAuthButtons next={next??undefined} />

        <div className="relative my-6">
          <div className="absolute inset-0 flex items-center">
            <div className="w-full border-t border-border" />
          </div>
          <div className="relative flex justify-center">
            <span className="bg-surface px-3 text-xs text-text-subtle">or continue with email</span>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="name" className="block text-sm text-muted mb-1.5">
              Your name
            </label>
            <input
              id="name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              autoComplete="name"
              className="w-full bg-surface-2 border border-border rounded-lg px-3 py-2.5 text-sm placeholder-placeholder focus:outline-none focus:border-brand transition-colors"
              placeholder="Enter your name"
            />
          </div>

          <div>
            <label htmlFor="email" className="block text-sm text-muted mb-1.5">
              Email
            </label>
            <input
              id="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              autoComplete="email"
              className="w-full bg-surface-2 border border-border rounded-lg px-3 py-2.5 text-sm placeholder-placeholder focus:outline-none focus:border-brand transition-colors"
              placeholder="you@example.com"
            />
          </div>

          <div>
            <label htmlFor="password" className="block text-sm text-muted mb-1.5">
              Password
            </label>
            <input
              id="password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              minLength={8}
              autoComplete="new-password"
              className="w-full bg-surface-2 border border-border rounded-lg px-3 py-2.5 text-sm placeholder-placeholder focus:outline-none focus:border-brand transition-colors"
              placeholder="Min. 8 characters"
            />
          </div>

          <div>
            <label htmlFor="confirm-password" className="block text-sm text-muted mb-1.5">
              Confirm password
            </label>
            <input
              id="confirm-password"
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              required
              minLength={8}
              autoComplete="new-password"
              className="w-full bg-surface-2 border border-border rounded-lg px-3 py-2.5 text-sm placeholder-placeholder focus:outline-none focus:border-brand transition-colors"
              placeholder="Repeat password"
            />
          </div>

          <div className="flex items-start gap-2.5">
            <input
              id="terms"
              type="checkbox"
              checked={agreed}
              onChange={(e) => setAgreed(e.target.checked)}
              required
              className="mt-0.5 h-4 w-4 shrink-0 cursor-pointer accent-brand"
            />
            <label htmlFor="terms" className="text-sm text-muted">
              I agree to the{' '}
              <Link
                href="/terms"
                target="_blank"
                rel="noopener noreferrer"
                className="text-ink underline underline-offset-2"
              >
                Terms and Conditions
              </Link>
            </label>
          </div>

          {error && <p className="text-sm text-danger-text">{error}</p>}
          {duplicateAddress && duplicateAddress === email.trim() && (
            <div className="space-y-2">
              <p role="alert" className="text-sm text-danger-text">{existingEmailMessage}</p>
              <button type="button" onClick={() => setRecover(true)} className="text-sm text-ink underline underline-offset-2">
                {forgotPasswordLabel}
              </button>
            </div>
          )}

          <button
            type="submit"
            disabled={loading || !agreed}
            className="w-full bg-brand text-on-brand font-semibold rounded-lg py-2.5 text-sm hover:bg-brand-dim transition-colors disabled:opacity-50 disabled:cursor-not-allowed mt-2"
          >
            {loading ? 'Creating account…' : 'Create account'}
          </button>
        </form>
      </div>

      <p className="text-center text-sm text-muted mt-6">
        Already have an account?{' '}
        <Link href={login} className="text-ink underline underline-offset-2 hover:underline">
          Sign in
        </Link>
      </p>
    </div>
  )
}
