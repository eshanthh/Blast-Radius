import { useEffect, useState, type FormEvent } from 'react'
import { ArrowLeft, ArrowRight, Eye, EyeOff, Github, LoaderCircle, Moon, Sun } from 'lucide-react'
import { authConfigured, clearOAuthReturn, insforge, oauthReturn } from '../insforge'
import { useAuth } from '../auth'
import { Brand, NetworkArt } from './Shared'
import { useTheme } from './useTheme'
import { loadAuthConfig, peekAuthConfig } from '../authConfig'

type Mode = 'login' | 'signup' | 'reset'
const providers = [{ id: 'github', label: 'GitHub' }, { id: 'google', label: 'Google' }] as const
export default function AuthPage({ mode }: { mode: Mode }) {
  const { user, loading, refresh } = useAuth()
  const [dark, setDark] = useTheme()
  const [config, setConfig] = useState(peekAuthConfig)
  const [configError, setConfigError] = useState('')
  const [configAttempt, setConfigAttempt] = useState(0)
  const [email, setEmail] = useState('')
  const [name, setName] = useState('')
  const [password, setPassword] = useState('')
  const [otp, setOtp] = useState('')
  const [show, setShow] = useState(false)
  const [step, setStep] = useState<'form' | 'verify' | 'reset' | 'link' | 'done'>('form')
  const [busy, setBusy] = useState(false)
  const [oauthBusy, setOauthBusy] = useState<string>()
  const [returning, setReturning] = useState(mode === 'login' && oauthReturn)
  const [error, setError] = useState('')
  const [note, setNote] = useState('')
  const [resendAt, setResendAt] = useState(0)
  const [clock, setClock] = useState(Date.now())
  const query = new URLSearchParams(location.search)
  const resetToken = mode === 'reset' && query.get('insforge_status') === 'ready' ? query.get('token') : null
  useEffect(() => {
    if (!authConfigured) return
    let active = true
    void loadAuthConfig().then(data => { if (active) setConfig(data) }).catch(() => { if (active) setConfigError('Could not load sign-in options. Please retry.') })
    return () => { active = false }
  }, [configAttempt])
  useEffect(() => {
    if (resendAt <= Date.now()) return
    const timer = setInterval(() => {
      const now = Date.now()
      setClock(now)
      if (now >= resendAt) clearInterval(timer)
    }, 1000)
    return () => clearInterval(timer)
  }, [resendAt])
  useEffect(() => { if (!loading && user && mode !== 'reset') location.hash = 'dashboard' }, [user, loading, mode])
  useEffect(() => { if (returning && !loading) clearOAuthReturn() }, [returning, loading])
  useEffect(() => {
    const restore = (event: PageTransitionEvent) => { if (event.persisted) setOauthBusy(undefined) }
    window.addEventListener('pageshow', restore)
    return () => window.removeEventListener('pageshow', restore)
  }, [])
  const availableProviders = authConfigured && step === 'form' && mode !== 'reset' ? providers.filter(provider => config?.oAuthProviders.includes(provider.id)) : []
  const signingIn = busy || Boolean(oauthBusy) || (returning && loading)
  async function continueWith(provider: typeof providers[number]) {
    setError(''); setNote(''); setReturning(false); setOauthBusy(provider.id)
    try {
      const { error } = await insforge.auth.signInWithOAuth(provider.id, { redirectTo: `${location.origin}/#login` })
      if (error) throw error
    } catch {
      setOauthBusy(undefined)
      setError(`Could not start ${provider.label} sign-in. Please retry or use email.`)
    }
  }
  const verificationMethod = config?.verifyEmailMethod || 'code'
  const heading = step === 'verify' ? 'Check your inbox.' : step === 'link' ? 'Check your inbox.' : step === 'done' ? 'Password updated.' : mode === 'signup' ? 'Create your workspace.' : mode === 'reset' ? 'Reset your password.' : 'Welcome back.'
  const description = step === 'verify' ? `Enter the six-digit code sent to ${email}.` : step === 'link' ? `Follow the link sent to ${email}.` : step === 'done' ? 'You can now log in with your new password.' : mode === 'signup' ? 'A clearer view of your code starts here.' : mode === 'reset' ? 'Get back into your BlastRadius workspace.' : 'Log in to your BlastRadius workspace.'
  async function submit(event: FormEvent) {
    event.preventDefault()
    if (signingIn) return
    setBusy(true); setReturning(false); setError(''); setNote('')
    try {
      if (step === 'verify') {
        const { error } = await insforge.auth.verifyEmail({ email, otp }); if (error) throw error
        await refresh(); location.hash = 'dashboard'; return
      }
      if (mode === 'reset') {
        if (step === 'reset' || resetToken) {
          let token = resetToken
          if (!token) { const { data, error } = await insforge.auth.exchangeResetPasswordToken({ email, code: otp }); if (error) throw error; token = data?.token || null }
          if (!token) throw new Error('The reset code is invalid or expired.')
          const { error } = await insforge.auth.resetPassword({ newPassword: password, otp: token }); if (error) throw error
          history.replaceState(null, '', `${location.pathname}#reset`); setPassword(''); setStep('done'); return
        }
        const { error } = await insforge.auth.sendResetPasswordEmail({ email, redirectTo: `${location.origin}/#reset` }); if (error) throw error
        setStep(config?.resetPasswordMethod === 'link' ? 'link' : 'reset'); setClock(Date.now()); setResendAt(Date.now() + 60000); setNote('If this email has an account, a reset message has been sent.'); return
      }
      if (mode === 'signup') {
        const { data, error } = await insforge.auth.signUp({ email, password, name, redirectTo: `${location.origin}/#login` }); if (error) throw error
        setPassword('')
        if (data?.requireEmailVerification) { setStep(verificationMethod === 'link' ? 'link' : 'verify'); setClock(Date.now()); setResendAt(Date.now() + 60000); return }
      } else {
        const { error } = await insforge.auth.signInWithPassword({ email, password })
        if (error) {
          if (error.statusCode === 403) { setStep(verificationMethod === 'link' ? 'link' : 'verify'); setPassword('') }
          throw error
        }
      }
      await refresh(); location.hash = 'dashboard'
    } catch (failure) { setError(failure instanceof Error ? failure.message : 'Authentication failed. Please retry.') }
    finally { setBusy(false) }
  }
  async function resend() {
    setBusy(true); setError('')
    try {
      const { error } = mode === 'reset' ? await insforge.auth.sendResetPasswordEmail({ email, redirectTo: `${location.origin}/#reset` }) : await insforge.auth.resendVerificationEmail({ email, redirectTo: `${location.origin}/#login` })
      if (error) throw error
      setNote('A new message has been requested. Check your inbox and spam folder.'); setClock(Date.now()); setResendAt(Date.now() + 60000)
    } catch (failure) { setError(failure instanceof Error ? failure.message : 'Could not resend. Please retry.') }
    finally { setBusy(false) }
  }
  const wait = Math.max(0, Math.ceil((resendAt - clock) / 1000))
  const needsPassword = (step === 'form' && mode !== 'reset') || step === 'reset' || Boolean(resetToken)
  return <div className="product-site auth-page" data-theme={dark ? 'dark' : 'light'}><header className="product-nav"><Brand /><div className="nav-actions"><button type="button" className="home-theme-toggle" aria-label={dark ? 'Use light theme' : 'Use dark theme'} onClick={() => setDark(!dark)}>{dark ? <Sun size={19} /> : <Moon size={19} />}</button><a className="quiet-link" href="#home"><ArrowLeft size={16} /> Back to home</a></div></header>
    <main className="auth-layout route-enter"><aside className="auth-art"><h1>Good decisions<br />start with context.</h1><NetworkArt compact /><p>Understand the code you have.<br />Explore the changes ahead.</p></aside>
      <section className="auth-form-area"><div className="auth-form-inner"><h2>{heading}</h2><p className="auth-description">{description}</p>
        {!authConfigured && <p className="product-error" role="alert">Authentication is not configured. Add the InsForge URL and public SDK key to the local environment.</p>}
        {query.get('insforge_type') === 'verify_email' && query.get('insforge_status') === 'success' && <p className="product-notice" role="status">Email verified. Log in to continue.</p>}
        {query.get('insforge_status') === 'error' && <p className="product-error" role="alert">This email link is invalid or expired. Request a new one.</p>}
        {error && <p className="product-error" role="alert">{error}</p>}{note && <p className="product-notice" role="status">{note}</p>}
        {returning && loading && <p className="product-notice" role="status">Finishing sign-in…</p>}
        {returning && !loading && !user && <p className="product-error" role="alert">Sign-in was cancelled or could not finish. Try again or use email.</p>}
        {configError && <p className="product-error" role="alert">{configError}<button type="button" onClick={() => { setConfigError(''); setConfigAttempt(attempt => attempt + 1) }}>Retry sign-in options</button></p>}
        {authConfigured && !config && !configError && step === 'form' && mode !== 'reset' && <div className="oauth-loading" role="status" aria-label="Loading sign-in options"><div className="oauth-actions" aria-hidden="true"><span /><span /></div><p className="oauth-divider">Loading sign-in options…</p></div>}
        {availableProviders.length > 0 && <><div className="oauth-actions" aria-label="Social sign-in">{availableProviders.map(provider => <button className="product-button outline" type="button" key={provider.id} disabled={signingIn} onClick={() => void continueWith(provider)}>
          {oauthBusy === provider.id ? <LoaderCircle className="spin" size={18} /> : provider.id === 'github' ? <Github size={18} /> : <img src="/google-g.png" alt="" width={18} height={18} />}
          Continue with {provider.label}
        </button>)}</div><p className="oauth-divider">or use email</p></>}
        {oauthBusy && <p className="product-notice" role="status">Opening {providers.find(provider => provider.id === oauthBusy)?.label} sign-in…</p>}
        {step !== 'done' && step !== 'link' && <form onSubmit={submit} className="product-form">
          {step === 'form' && !resetToken && <>{mode === 'signup' && <label>Your name<input autoComplete="name" required maxLength={80} value={name} onChange={e => setName(e.target.value)} placeholder="Your name" /></label>}<label>Email<input type="email" autoComplete="email" required maxLength={254} value={email} onChange={e => setEmail(e.target.value.trim())} placeholder="you@company.com" /></label></>}
          {(step === 'verify' || step === 'reset') && !resetToken && <label>Verification code<input autoComplete="one-time-code" inputMode="numeric" pattern="[0-9]{6}" maxLength={6} required value={otp} onChange={e => setOtp(e.target.value.replace(/\D/g, ''))} placeholder="000000" className="otp-input" /></label>}
          {needsPassword && <label>{mode === 'reset' ? 'New password' : 'Password'}<span className="password-control"><input type={show ? 'text' : 'password'} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} minLength={mode === 'login' ? undefined : config?.passwordMinLength || 6} maxLength={128} required value={password} onChange={e => setPassword(e.target.value)} placeholder={mode === 'login' ? 'Enter your password' : `At least ${config?.passwordMinLength || 6} characters`} /><button type="button" aria-label={show ? 'Hide password' : 'Show password'} onClick={() => setShow(!show)}>{show ? <EyeOff size={19} /> : <Eye size={19} />}</button></span></label>}
          {mode === 'login' && step === 'form' && <a className="forgot-link" href="#reset">Forgot password?</a>}
          <button className="product-button dark full" disabled={signingIn || !authConfigured || !config} type="submit">{busy && <LoaderCircle className="spin" size={17} />}{step === 'verify' ? 'Verify email' : mode === 'signup' ? 'Create account' : mode === 'reset' ? step === 'reset' || resetToken ? 'Update password' : 'Send reset code' : 'Log in'}{!busy && <ArrowRight size={17} />}</button>
        </form>}
        {['verify', 'link', 'reset'].includes(step) && <div className="auth-resend"><button className="quiet-link" type="button" onClick={resend} disabled={busy || wait > 0}>{wait ? `Resend in ${wait}s` : 'Resend email'}</button><button className="quiet-link" type="button" onClick={() => { setStep('form'); setOtp(''); setError(''); setNote('') }}>Use a different email</button></div>}
        <p className="auth-switch">{mode === 'login' ? <>New to BlastRadius? <a href="#signup">Create an account</a></> : <>Already have an account? <a href="#login">Log in</a></>}</p>
      </div></section>
    </main></div>
}
