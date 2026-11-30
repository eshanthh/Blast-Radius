import { insforge } from './insforge'

type PublicAuthConfig = NonNullable<Awaited<ReturnType<typeof insforge.auth.getPublicAuthConfig>>['data']>
const MAX_AGE = 5 * 60 * 1000
let cached: { value: PublicAuthConfig; expiresAt: number } | undefined
let pending: Promise<PublicAuthConfig> | undefined

// Public provider settings only. Never cache sessions, passwords, or OAuth codes here.
export function peekAuthConfig() {
  return cached && cached.expiresAt > Date.now() ? cached.value : undefined
}

export function loadAuthConfig(): Promise<PublicAuthConfig> {
  const value = peekAuthConfig()
  if (value) return Promise.resolve(value)
  if (pending) return pending
  pending = insforge.auth.getPublicAuthConfig().then(({ data, error }) => {
    if (error || !data) throw new Error(error?.message || 'Cannot load sign-in options.')
    cached = { value: data, expiresAt: Date.now() + MAX_AGE }
    return data
  }).finally(() => { pending = undefined })
  return pending
}
