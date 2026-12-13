import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from 'react'
import type { Session } from '@supabase/supabase-js'
import { appConfig } from '../../config/appConfig'
import { getSupabase, getSupabaseConfigError } from '../../lib/supabaseClient'
import { AdminSessionContext } from './adminSession'
import { QueueWeightsProvider } from '../queue/QueueWeightsProvider'
import './AuthGate.css'

type Access = 'pending' | 'yes' | 'no' | 'error'
type Screen = 'sign-in' | 'register' | 'forgot' | 'check-email'

type Props = {
  children: ReactNode
}

function normalizeEmail(value: string): string | null {
  const email = value.trim().toLowerCase()
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return null
  return email
}

function passwordProblem(password: string, confirm?: string): string | null {
  if (password.length < 8) return 'Use at least 8 characters.'
  if (confirm != null && password !== confirm) {
    return 'Those passwords do not match.'
  }
  return null
}

function authRedirectUrl(): string {
  return `${window.location.origin}${window.location.pathname}`
}

function messageForSignup(message: string): string {
  const lower = message.toLowerCase()
  if (
    lower.includes('not approved') ||
    lower.includes('database error saving new user')
  ) {
    return 'This email is not approved for admin access.'
  }
  return message
}

function messageForSignIn(message: string): string {
  const lower = message.toLowerCase()
  if (lower.includes('invalid login credentials')) {
    return 'Email or password is incorrect.'
  }
  if (lower.includes('email not confirmed')) {
    return 'Confirm your email before signing in. Check your inbox for the confirmation message.'
  }
  return message
}

function GateFrame({
  copy,
  children,
}: {
  copy: string
  children?: ReactNode
}) {
  const titleId = useId()
  return (
    <div className="auth-gate">
      <div
        className="auth-gate-card"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
      >
        <img
          className="auth-gate-logo"
          src={appConfig.logoUrl}
          alt={appConfig.logoAlt}
          decoding="async"
        />
        <h1 id={titleId} className="auth-gate-title">
          {appConfig.title}
        </h1>
        <p className="auth-gate-copy">{copy}</p>
        {children}
      </div>
    </div>
  )
}

export function AdminAuthGate({ children }: Props) {
  const [session, setSession] = useState<Session | null>(null)
  const [authReady, setAuthReady] = useState(false)
  const [configError] = useState(() => getSupabaseConfigError())
  const [recovery, setRecovery] = useState(
    () => window.location.hash.includes('type=recovery'),
  )
  const [checkedUserId, setCheckedUserId] = useState<string | null>(null)
  const [access, setAccess] = useState<Access>('pending')
  const [verifyError, setVerifyError] = useState<string | null>(null)
  const [checkId, setCheckId] = useState(0)
  const [banner, setBanner] = useState<string | null>(null)

  const userId = session?.user.id ?? null
  if (userId !== checkedUserId) {
    setCheckedUserId(userId)
    setAccess('pending')
  }

  const signOut = useCallback(async () => {
    setRecovery(false)
    await getSupabase().auth.signOut()
  }, [])

  const signedInEmail = session?.user.email ?? 'Signed in'
  const sessionValue = useMemo(
    () => ({ email: signedInEmail, userId: userId ?? '', signOut }),
    [signedInEmail, userId, signOut],
  )

  useEffect(() => {
    if (configError) return

    const supabase = getSupabase()
    let active = true
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, next) => {
      if (!active) return
      if (event === 'PASSWORD_RECOVERY') setRecovery(true)
      setSession(next)
      setAuthReady(true)
    })

    void supabase.auth.getSession().then(({ data }) => {
      if (!active) return
      setSession(data.session)
      setAuthReady(true)
    })

    return () => {
      active = false
      subscription.unsubscribe()
    }
  }, [configError])

  useEffect(() => {
    if (!authReady || configError || !userId) return
    let cancelled = false
    void getSupabase()
      .rpc('current_user_is_admin')
      .then(({ data, error }) => {
        if (cancelled) return
        if (error) {
          setVerifyError(error.message)
          setAccess('error')
          return
        }
        if (data !== true) {
          setBanner('This email is not approved for admin access.')
          setRecovery(false)
          setAccess('no')
          void getSupabase().auth.signOut()
          return
        }
        setVerifyError(null)
        setAccess('yes')
      })
    return () => {
      cancelled = true
    }
  }, [authReady, configError, userId, checkId])

  useEffect(() => {
    if (access !== 'yes') return
    const { hash } = window.location
    if (!hash.includes('access_token') && !hash.includes('type=')) return
    window.history.replaceState(
      null,
      '',
      `${window.location.pathname}${window.location.search}`,
    )
  }, [access])

  if (configError) {
    return <GateFrame copy={configError} />
  }

  if (!authReady || (session && access === 'pending')) {
    return <GateFrame copy="Checking your sign-in…" />
  }

  if (session && access === 'error') {
    return (
      <GateFrame copy="We could not confirm that this account is approved for the admin dashboard.">
        {verifyError ? (
          <p className="auth-gate-error" role="alert">
            {verifyError}
          </p>
        ) : null}
        <div className="auth-gate-links">
          <button
            type="button"
            className="auth-gate-text-button"
            onClick={() => {
              setVerifyError(null)
              setAccess('pending')
              setCheckId((value) => value + 1)
            }}
          >
            Try again
          </button>
          <button
            type="button"
            className="auth-gate-text-button"
            onClick={() => void signOut()}
          >
            Log off
          </button>
        </div>
      </GateFrame>
    )
  }

  if (session && access === 'yes' && recovery) {
    return (
      <NewPasswordForm
        email={session.user.email ?? 'your account'}
        onSaved={() => setRecovery(false)}
        onCancel={() => void signOut()}
      />
    )
  }

  if (session && access === 'yes') {
    return (
      <AdminSessionContext.Provider value={sessionValue}>
        <QueueWeightsProvider userId={session.user.id}>{children}</QueueWeightsProvider>
      </AdminSessionContext.Provider>
    )
  }

  return (
    <SignedOutForm
      banner={banner}
      onDismissBanner={() => setBanner(null)}
    />
  )
}

function SignedOutForm({
  banner,
  onDismissBanner,
}: {
  banner: string | null
  onDismissBanner: () => void
}) {
  const [screen, setScreen] = useState<Screen>('sign-in')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [note, setNote] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const emailId = useId()
  const passwordId = useId()
  const confirmId = useId()
  const messageId = useId()
  const emailRef = useRef<HTMLInputElement>(null)
  const shownError = error ?? banner

  useEffect(() => {
    emailRef.current?.focus()
  }, [screen])

  const clearMessages = () => {
    if (error) setError(null)
    if (banner) onDismissBanner()
    if (note) setNote(null)
  }

  const openScreen = (next: Screen) => {
    setScreen(next)
    setPassword('')
    setConfirmPassword('')
    setError(null)
    setNote(null)
    onDismissBanner()
  }

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault()
    if (busy) return
    setError(null)
    setNote(null)
    onDismissBanner()

    const normalized = normalizeEmail(email)
    if (!normalized) {
      setError('Enter a valid email address.')
      return
    }

    if (screen === 'register') {
      const problem = passwordProblem(password, confirmPassword)
      if (problem) {
        setError(problem)
        return
      }
    }

    setBusy(true)
    try {
      const supabase = getSupabase()
      if (screen === 'sign-in') {
        const { error: signInError } = await supabase.auth.signInWithPassword({
          email: normalized,
          password,
        })
        if (signInError) setError(messageForSignIn(signInError.message))
        return
      }

      if (screen === 'register') {
        const { data, error: signUpError } = await supabase.auth.signUp({
          email: normalized,
          password,
          options: { emailRedirectTo: authRedirectUrl() },
        })
        if (signUpError) {
          setError(messageForSignup(signUpError.message))
          return
        }
        if (!data.session) {
          setEmail(normalized)
          setPassword('')
          setConfirmPassword('')
          setScreen('check-email')
        }
        return
      }

      const { error: resetError } = await supabase.auth.resetPasswordForEmail(
        normalized,
        { redirectTo: authRedirectUrl() },
      )
      if (resetError) {
        setError(resetError.message)
        return
      }
      setNote(
        'If that email can receive a reset message, a link is on its way. Open it in this browser to choose a new password.',
      )
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Something went wrong.')
    } finally {
      setBusy(false)
    }
  }

  const copy =
    screen === 'register'
      ? 'Create an account with the email address approved for this dashboard.'
      : screen === 'forgot'
        ? 'Enter your email and we will send a link to choose a new password.'
        : screen === 'check-email'
          ? `Check ${email} for a confirmation message. After you confirm it, sign in with the same password.`
          : 'Sign in with your email to open this internal dashboard.'

  return (
    <GateFrame copy={copy}>
      {screen === 'check-email' ? (
        <div className="auth-gate-links">
          <button
            type="button"
            className="auth-gate-text-button"
            onClick={() => openScreen('sign-in')}
          >
            Back to sign in
          </button>
        </div>
      ) : (
        <form className="auth-gate-form" onSubmit={(event) => void onSubmit(event)}>
          <label className="auth-gate-label" htmlFor={emailId}>
            Email
          </label>
          <input
            ref={emailRef}
            id={emailId}
            className="auth-gate-input"
            type="email"
            name="email"
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            value={email}
            onChange={(event) => {
              setEmail(event.target.value)
              clearMessages()
            }}
            aria-invalid={shownError != null}
            aria-describedby={shownError || note ? messageId : undefined}
            required
          />
          {screen === 'forgot' ? null : (
            <>
              <label className="auth-gate-label" htmlFor={passwordId}>
                Password
              </label>
              <input
                id={passwordId}
                className="auth-gate-input"
                type="password"
                name="password"
                autoComplete={
                  screen === 'register' ? 'new-password' : 'current-password'
                }
                value={password}
                onChange={(event) => {
                  setPassword(event.target.value)
                  clearMessages()
                }}
                aria-invalid={shownError != null}
                aria-describedby={shownError || note ? messageId : undefined}
                required
              />
            </>
          )}
          {screen === 'register' ? (
            <>
              <label className="auth-gate-label" htmlFor={confirmId}>
                Confirm password
              </label>
              <input
                id={confirmId}
                className="auth-gate-input"
                type="password"
                name="confirm-password"
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(event) => {
                  setConfirmPassword(event.target.value)
                  clearMessages()
                }}
                aria-invalid={shownError != null}
                aria-describedby={shownError || note ? messageId : undefined}
                required
              />
            </>
          ) : null}
          {shownError ? (
            <p id={messageId} className="auth-gate-error" role="alert">
              {shownError}
            </p>
          ) : note ? (
            <p id={messageId} className="auth-gate-note" role="status">
              {note}
            </p>
          ) : null}
          <button type="submit" className="auth-gate-submit" disabled={busy}>
            {screen === 'register'
              ? 'Create account'
              : screen === 'forgot'
                ? 'Send reset link'
                : 'Sign in'}
          </button>
          <div className="auth-gate-links">
            {screen === 'sign-in' ? (
              <>
                <button
                  type="button"
                  className="auth-gate-text-button"
                  onClick={() => openScreen('register')}
                >
                  Create an account
                </button>
                <button
                  type="button"
                  className="auth-gate-text-button"
                  onClick={() => openScreen('forgot')}
                >
                  Forgot password
                </button>
              </>
            ) : (
              <button
                type="button"
                className="auth-gate-text-button"
                onClick={() => openScreen('sign-in')}
              >
                Back to sign in
              </button>
            )}
          </div>
        </form>
      )}
    </GateFrame>
  )
}

function NewPasswordForm({
  email,
  onSaved,
  onCancel,
}: {
  email: string
  onSaved: () => void
  onCancel: () => void
}) {
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const passwordId = useId()
  const confirmId = useId()
  const errorId = useId()

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault()
    if (busy) return
    const problem = passwordProblem(password, confirmPassword)
    if (problem) {
      setError(problem)
      return
    }
    setBusy(true)
    setError(null)
    try {
      const { error: updateError } = await getSupabase().auth.updateUser({
        password,
      })
      if (updateError) {
        setError(updateError.message)
        return
      }
      onSaved()
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Something went wrong.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <GateFrame copy={`Choose a new password for ${email}.`}>
      <form className="auth-gate-form" onSubmit={(event) => void onSubmit(event)}>
        <label className="auth-gate-label" htmlFor={passwordId}>
          New password
        </label>
        <input
          id={passwordId}
          className="auth-gate-input"
          type="password"
          name="new-password"
          autoComplete="new-password"
          value={password}
          onChange={(event) => {
            setPassword(event.target.value)
            if (error) setError(null)
          }}
          aria-invalid={error != null}
          aria-describedby={error ? errorId : undefined}
          required
        />
        <label className="auth-gate-label" htmlFor={confirmId}>
          Confirm password
        </label>
        <input
          id={confirmId}
          className="auth-gate-input"
          type="password"
          name="confirm-new-password"
          autoComplete="new-password"
          value={confirmPassword}
          onChange={(event) => {
            setConfirmPassword(event.target.value)
            if (error) setError(null)
          }}
          aria-invalid={error != null}
          aria-describedby={error ? errorId : undefined}
          required
        />
        {error ? (
          <p id={errorId} className="auth-gate-error" role="alert">
            {error}
          </p>
        ) : null}
        <button type="submit" className="auth-gate-submit" disabled={busy}>
          Save password
        </button>
        <div className="auth-gate-links">
          <button
            type="button"
            className="auth-gate-text-button"
            onClick={onCancel}
            disabled={busy}
          >
            Cancel
          </button>
        </div>
      </form>
    </GateFrame>
  )
}
