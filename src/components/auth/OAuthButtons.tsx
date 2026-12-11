'use client'

import Script from 'next/script'
import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { ProcessingOverlay } from '@/components/ui/ProcessingOverlay'

const LAST_PROVIDER_KEY = 'ta_last_auth_provider'
const GOOGLE_CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID

type Provider = 'facebook'

interface GoogleCredentialResponse {
  credential: string
}

interface GoogleIdentityServices {
  accounts: {
    id: {
      initialize: (configuration: {
        client_id: string
        callback: (response: GoogleCredentialResponse) => void
        nonce?: string
      }) => void
      renderButton: (
        parent: HTMLElement,
        options: {
          theme: 'outline'
          size: 'large'
          text: 'continue_with'
          width?: number
        }
      ) => void
    }
  }
}

declare global {
  interface Window {
    google?: GoogleIdentityServices
  }
}

const PROVIDERS: { id: Provider; label: string; icon: React.ReactNode }[] = [
  {
    id: 'facebook',
    label: 'Continue with Facebook',
    icon: (
      <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
        <path d="M18 9a9 9 0 1 0-10.406 8.892V11.25H5.309V9h2.285V7.013c0-2.256 1.343-3.502 3.4-3.502.985 0 2.016.176 2.016.176v2.215h-1.136c-1.119 0-1.468.695-1.468 1.407V9h2.498l-.399 2.25H10.406V17.892A9.003 9.003 0 0 0 18 9z" fill="#1877F2"/>
      </svg>
    ),
  },
]

interface OAuthButtonsProps {
  next?: string
}

function GoogleSignInButton({ next }: OAuthButtonsProps) {
  const router = useRouter()
  const buttonRef = useRef<HTMLDivElement>(null)
  const [googleButtonReady, setGoogleButtonReady] = useState(false)
  const [scriptLoaded, setScriptLoaded] = useState(false)
  const [signInPhase, setSignInPhase] = useState<'idle' | 'authenticating' | 'routing'>('idle')
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!GOOGLE_CLIENT_ID || !scriptLoaded || !buttonRef.current || !window.google || !window.crypto?.subtle) return

    const googleClientId = GOOGLE_CLIENT_ID
    let cancelled = false

    async function renderGoogleButton() {
      const nonceBytes = crypto.getRandomValues(new Uint8Array(32))
      const nonce = btoa(String.fromCharCode(...nonceBytes))
      const nonceHash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(nonce))
      const hashedNonce = Array.from(new Uint8Array(nonceHash))
        .map((byte) => byte.toString(16).padStart(2, '0'))
        .join('')

      if (cancelled || !buttonRef.current || !window.google) return
      const buttonWidth = Math.min(320, Math.max(40, Math.floor(buttonRef.current.clientWidth)))

      window.google.accounts.id.initialize({
        client_id: googleClientId,
        nonce: hashedNonce,
        callback: async (response) => {
          const startedAt = performance.now()
          setSignInPhase('authenticating')
          setError(null)
          const supabase = createClient()
          const authStartedAt = performance.now()
          const { error: signInError } = await supabase.auth.signInWithIdToken({
            provider: 'google',
            token: response.credential,
            nonce,
          })
          const authMs = performance.now() - authStartedAt

          if (signInError) {
            setError('Google sign-in could not be completed. Please try again.')
            setSignInPhase('idle')
            return
          }

          localStorage.setItem(LAST_PROVIDER_KEY, 'google')
          setSignInPhase('routing')

          if (process.env.NODE_ENV === 'development') {
            console.info(`[perf] login google auth=${authMs.toFixed(0)}ms total=${(performance.now() - startedAt).toFixed(0)}ms`)
            window.sessionStorage.setItem('ta_login_navigation_started_at', String(performance.now()))
          }
          // Keep the sign-in overlay visible until this page unmounts so the root
          // route-loading boundary does not create a second, visibly separate spinner.
          router.push(next ?? '/dashboard')
          // Re-render shared layouts with the new session so the chat dock mounts.
          router.refresh()
        },
      })

      buttonRef.current.replaceChildren()
      window.google.accounts.id.renderButton(buttonRef.current, {
        theme: 'outline',
        size: 'large',
        text: 'continue_with',
        width: buttonWidth,
      })
      setGoogleButtonReady(buttonRef.current.childElementCount > 0)
    }

    void renderGoogleButton().catch(() => {
      if (!cancelled) setGoogleButtonReady(false)
    })

    return () => {
      cancelled = true
    }
  }, [next, router, scriptLoaded])

  return (
    <div>
      {signInPhase === 'authenticating' && <ProcessingOverlay />}
      {GOOGLE_CLIENT_ID && <Script
        src="https://accounts.google.com/gsi/client"
        strategy="afterInteractive"
        onLoad={() => setScriptLoaded(true)}
        onReady={() => setScriptLoaded(true)}
      />}
      {!googleButtonReady && <GoogleRedirectButton next={next} />}
      <div ref={buttonRef} className={googleButtonReady ? 'flex justify-center' : 'invisible flex h-0 justify-center overflow-hidden'} />
      {error && <p className="mt-2 text-sm text-red-400">{error}</p>}
    </div>
  )
}

function GoogleRedirectButton({ next }: OAuthButtonsProps) {
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [securePage, setSecurePage] = useState<URL | null>(null)
  const isStaging = process.env.NEXT_PUBLIC_SUPABASE_URL === 'https://zdfmylywoewtncrnqvod.supabase.co'

  async function handleGoogleOAuth() {
    setLoading(true)
    setError('')
    try {
      if (!window.isSecureContext) {
        // The PKCE verifier and its return cookie must originate on the same secure site.
        const url = new URL(window.location.pathname, window.location.origin)
        if (isStaging) {
          url.host = 'staging.touraligner.com'
          url.port = ''
        }
        url.protocol = 'https:'
        if (next) url.searchParams.set('redirectTo', next)
        setSecurePage(url)
        setLoading(false)
        return
      }
      if (!window.crypto?.subtle) throw new Error('Web Crypto unavailable')
      localStorage.setItem(LAST_PROVIDER_KEY, 'google')
      const callbackUrl = new URL('/auth/callback', window.location.origin)
      if (next) callbackUrl.searchParams.set('next', next)
      const { error } = await createClient().auth.signInWithOAuth({ provider: 'google', options: { redirectTo: callbackUrl.toString() } })
      if (error) throw error
    } catch {
      setError('Google sign-in could not be completed. Please try again.')
      setLoading(false)
    }
  }

  return (
    <>
      {loading && <ProcessingOverlay />}
      <button
        type="button"
        onClick={handleGoogleOAuth}
        disabled={loading}
        className="relative flex w-full items-center justify-center gap-2.5 rounded-lg border border-border bg-surface-2 px-4 py-2.5 text-sm font-medium text-ink transition-colors hover:border-border-strong disabled:cursor-not-allowed disabled:opacity-50"
      >
      <svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden="true">
        <path d="M17.64 9.205c0-.639-.057-1.252-.164-1.841H9v3.481h4.844a4.14 4.14 0 0 1-1.796 2.716v2.259h2.908c1.702-1.567 2.684-3.875 2.684-6.615z" fill="#4285F4"/>
        <path d="M9 18c2.43 0 4.467-.806 5.956-2.18l-2.908-2.259c-.806.54-1.837.86-3.048.86-2.344 0-4.328-1.584-5.036-3.711H.957v2.332A8.997 8.997 0 0 0 0 9c0 1.452.348 2.827.957 4.042l3.007-2.332z" fill="#34A853"/>
        <path d="M3.964 10.71A5.41 5.41 0 0 1 3.682 9c0-.593.102-1.17.282-1.71V4.958H.957A8.996 8.996 0 0 0 0 9c0 1.452.348 2.827.957 4.042l3.007-2.332z" fill="#FBBC05"/>
        <path d="M9 3.58c1.321 0 2.508.454 1.345l2.582-2.58C13.463.891 11.426 0 9 0A8.996 8.996 0 0 0 .957 4.958L3.964 7.29C4.672 5.163 6.656 3.58 9 3.58z" fill="#EA4335"/>
      </svg>
      <span>{loading ? 'Redirecting…' : 'Continue with Google'}</span>
      </button>
      {securePage && (
        <div role="status" className="mt-2 space-y-1 text-sm text-muted">
          <p>Google sign-in needs a secure connection. <a href={securePage.href} className="text-ink underline">Open {isStaging ? 'TourAligner Staging' : 'TourAligner'} over HTTPS</a>.</p>
          {isStaging && <p>On the computer running the local website, <a href={'http://localhost:3000' + securePage.pathname + securePage.search} className="text-ink underline">open localhost</a>.</p>}
        </div>
      )}
      {error && <p role="alert" className="mt-2 text-sm text-danger-text">{error}</p>}
    </>
  )
}

export function OAuthButtons({ next }: OAuthButtonsProps) {
  const [lastProvider] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null
    return localStorage.getItem(LAST_PROVIDER_KEY)
  })
  const [loading, setLoading] = useState<Provider | null>(null)

  async function handleOAuth(provider: Provider) {
    setLoading(provider)
    localStorage.setItem(LAST_PROVIDER_KEY, provider)
    const supabase = createClient()
    const callbackUrl = new URL('/auth/callback', window.location.origin)
    if (next) callbackUrl.searchParams.set('next', next)
    await supabase.auth.signInWithOAuth({ provider, options: { redirectTo: callbackUrl.toString() } })
  }

  return (
    <div className="space-y-2.5">
      {loading && <ProcessingOverlay />}
      <GoogleSignInButton next={next} />
      {PROVIDERS.map(({ id, label, icon }) => (
        <button
          key={id}
          onClick={() => handleOAuth(id)}
          disabled={loading !== null}
          className="relative w-full flex items-center justify-center gap-2.5 bg-surface-2 border border-border hover:border-border-strong rounded-lg px-4 py-2.5 text-sm font-medium text-ink transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {icon}
          <span>{loading === id ? 'Redirecting…' : label}</span>
          {lastProvider === id && (
            <span className="absolute right-0 top-0 text-[11px] font-normal text-muted bg-surface-2 rounded-tr-lg rounded-bl-lg px-1.5 py-0.5 leading-none">
              Last used
            </span>
          )}
        </button>
      ))}
    </div>
  )
}
