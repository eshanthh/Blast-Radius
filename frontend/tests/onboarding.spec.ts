import { expect, test, type Page } from '@playwright/test'
const user = { id: '00000000-0000-0000-0000-000000000001', email: 'engineer@example.test', profile: { name: 'Engineer' } }
const session = { user, accessToken: `test.${btoa(JSON.stringify({ exp: Math.floor(Date.now() / 1000) + 3600 }))}.signature`, csrfToken: 'test-csrf' }
const config = { oAuthProviders: [], requireEmailVerification: true, verifyEmailMethod: 'code', resetPasswordMethod: 'code', passwordMinLength: 6, disableSignup: false }
const report = { id: 'report-1', user_id: user.id, full_name: 'team/private-app', html_url: 'https://github.com/team/private-app', is_private: true, branch: 'main', commit_sha: 'a'.repeat(40), inspected_at: '2026-11-28T06:00:00Z', report: { file_count: 32, manifest_count: 1, dependency_count: 2, partial: false, warnings: [], scope: 'Static inventory. No runtime topology or vulnerability audit.', manifests: [{ path: 'package.json', total: 2, dependencies: [{ name: 'react', kind: 'dependencies' }, { name: 'vite', kind: 'devDependencies' }] }], signals: [{ name: 'Containers', count: 1, paths: ['Dockerfile'] }] } }
async function mockPlatform(page: Page, signedIn = false) {
  let authenticated = signedIn
  let saved = false
  let submitted: unknown
  await page.route(/\/(api\/auth\/|api\/database\/records\/repository_inspections|functions\/inspect-repository)/, async route => {
    const path = new URL(route.request().url()).pathname
    const json = (body: unknown, status = 200) => route.fulfill({ status, json: body })
    if (path.endsWith('public-config')) return json(config)
    if (path.endsWith('/refresh')) return authenticated ? json(session) : json({ error: 'AUTH_ERROR', message: 'No session' }, 401)
    if (path.endsWith('/users')) return json({ user, requireEmailVerification: true })
    if (path.endsWith('/email/verify')) {
      if (route.request().postDataJSON().otp !== '123456') return json({ error: 'AUTH_ERROR', message: 'Invalid or expired verification code' }, 400)
      authenticated = true; return json(session)
    }
    if (path.endsWith('/sessions')) {
      if (route.request().postDataJSON().password === 'wrong-password') return json({ error: 'AUTH_ERROR', message: 'Invalid email or password' }, 401)
      authenticated = true; return json(session)
    }
    if (path.endsWith('/logout')) { authenticated = false; return json({ success: true }) }
    if (path.endsWith('/email/send-reset-password')) return json({ success: true })
    if (path.endsWith('/email/exchange-reset-password-token')) return json({ token: 'reset-test-token' })
    if (path.endsWith('/email/reset-password')) return json({ success: true })
    if (path.endsWith('/repository_inspections')) {
      if (route.request().method() === 'DELETE') { saved = false; return route.fulfill({ status: 204 }) }
      return json(saved ? [report] : [])
    }
    if (path.endsWith('/inspect-repository')) { submitted = route.request().postDataJSON(); saved = true; return json({ inspection: report }) }
    return json({ error: 'AUTH_ERROR', message: `Unexpected endpoint ${path}` }, 500)
  })
  return { submission: () => submitted }
}
test('homepage stays readable and routes anonymous dashboard visitors to login', async ({ page }) => {
  await mockPlatform(page)
  for (const width of [320, 390, 1280]) {
    await page.setViewportSize({ width, height: 800 }); await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.goto('/')
    const heading = page.getByRole('heading', { level: 1, name: 'See the impact. Before you ship.' })
    await expect(heading).toBeVisible(); await page.evaluate(() => document.fonts.ready)
    expect(await heading.evaluate(el => Math.round(el.getBoundingClientRect().height / parseFloat(getComputedStyle(el).lineHeight)))).toBeLessThanOrEqual(3)
    await expect(page.getByRole('link', { name: 'Connect a repository', exact: true })).toBeInViewport()
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
  }
  await page.goto('/#dashboard')
  await expect(page.getByRole('heading', { name: 'Welcome back.' })).toBeVisible()
  await expect(page).toHaveURL(/#login$/)
})
test('signup requires email verification before workspace access', async ({ page }) => {
  await mockPlatform(page); await page.goto('/#signup')
  await page.getByLabel('Your name').fill('Engineer'); await page.getByLabel('Email', { exact: true }).fill(user.email)
  await page.getByLabel('Password', { exact: true }).fill('secure-password')
  await page.getByRole('button', { name: 'Create account' }).click()
  await expect(page.getByRole('heading', { name: 'Check your inbox.' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Your code. A clearer picture.' })).toHaveCount(0)
  await page.getByLabel('Verification code').fill('000000'); await page.getByRole('button', { name: 'Verify email' }).click()
  await expect(page.getByRole('alert')).toContainText('Invalid or expired')
  await page.getByLabel('Verification code').fill('123456'); await page.getByRole('button', { name: 'Verify email' }).click()
  await expect(page.getByRole('heading', { name: 'Your code. A clearer picture.' })).toBeVisible()
  await page.reload(); await expect(page.getByRole('heading', { name: 'Your code. A clearer picture.' })).toBeVisible()
  await page.getByRole('button', { name: 'Sign out' }).click(); await expect(page.getByRole('heading', { name: 'Welcome back.' })).toBeVisible()
  await page.goto('/#dashboard'); await expect(page).toHaveURL(/#login$/)
})
test('login errors and password reset are actionable', async ({ page }) => {
  await mockPlatform(page); await page.goto('/#login')
  await page.getByLabel('Email', { exact: true }).fill(user.email); await page.getByLabel('Password', { exact: true }).fill('wrong-password')
  await page.getByRole('button', { name: 'Log in', exact: true }).click(); await expect(page.getByRole('alert')).toContainText('Invalid email or password')
  await page.getByRole('link', { name: 'Forgot password?' }).click(); await expect(page.getByRole('heading', { name: 'Reset your password.' })).toBeVisible(); await page.getByLabel('Email', { exact: true }).fill(user.email)
  await page.getByRole('button', { name: 'Send reset code' }).click(); await page.getByLabel('Verification code').fill('123456'); await page.getByLabel('New password').fill('a-new-password')
  await page.getByRole('button', { name: 'Update password' }).click(); await expect(page.getByRole('heading', { name: 'Password updated.' })).toBeVisible()
})
test('private repository inspection saves a report and clears the one-use token', async ({ page }) => {
  const mocked = await mockPlatform(page, true); await page.goto('/#dashboard')
  await page.getByLabel('Repository URL').fill(report.html_url)
  await page.getByLabel('Use a GitHub token').check(); await page.getByLabel('GitHub read-only token').fill('github_pat_fixture_only')
  await page.getByRole('button', { name: 'Connect and inspect' }).click()
  await expect(page.getByRole('heading', { name: report.full_name, exact: true })).toBeVisible()
  expect(mocked.submission()).toEqual({ url: report.html_url, token: 'github_pat_fixture_only' })
  await expect(page.getByText('react', { exact: true })).toBeVisible()
  expect(await page.evaluate(() => JSON.stringify({ local: { ...localStorage }, session: { ...sessionStorage } }))).not.toContain('github_pat_fixture_only')
  await page.getByRole('button', { name: 'Inspect latest commit' }).click(); await expect(page.getByLabel('GitHub read-only token')).toHaveValue('')
  await page.reload(); await expect(page.getByRole('button', { name: /team\/private-app Private/ })).toBeVisible()
  await page.getByRole('button', { name: `Remove ${report.full_name}` }).click(); await page.getByRole('button', { name: 'Remove', exact: true }).click()
  await expect(page.getByRole('button', { name: /team\/private-app Private/ })).toHaveCount(0)
})
test('auth and dashboard fit mobile and capture design review screenshots', async ({ page }) => {
  await mockPlatform(page, true)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  for (const width of [320, 390, 1280]) {
    await page.setViewportSize({ width, height: 800 }); await page.goto('/#dashboard')
    await expect(page.getByLabel('Repository URL')).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
    if (width === 1280) await page.screenshot({ path: '/tmp/blastradius-dashboard.png', animations: 'disabled' })
  }
  await page.getByRole('button', { name: 'Sign out' }).click()
  for (const width of [320, 1280]) {
    await page.setViewportSize({ width, height: 800 }); await page.goto('/#login')
    await expect(page.getByRole('button', { name: 'Log in', exact: true })).toBeInViewport()
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
    if (width === 1280) await page.screenshot({ path: '/tmp/blastradius-login.png', fullPage: true })
  }
  await page.goto('/'); await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await page.screenshot({ path: '/tmp/blastradius-home.png', fullPage: true })
})

test('keeps the authenticated workspace consistent through simulation and mitigation', async ({ page }) => {
  await mockPlatform(page, true)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.setViewportSize({ width: 1440, height: 1000 })
  await page.goto('/#dashboard')
  const navigation = page.getByRole('navigation', { name: 'Workspace navigation' })
  await navigation.getByRole('link', { name: 'Simulator', exact: true }).click()
  await expect(page).toHaveURL(/#simulator$/)
  await expect(page.getByRole('heading', { name: 'Understand the impact.' })).toBeVisible()
  await expect(page.locator('.workspace-account')).toContainText(user.email)
  await expect(page.getByText(/Separate from repository inspections/)).toBeVisible()
  await page.screenshot({ path: '/tmp/blastradius-simulator-ready.png', animations: 'disabled' })
  await page.getByRole('button', { name: /CH013/ }).click()
  await expect(page.getByLabel('Practice scenario')).toHaveValue('CH013')
  await page.getByRole('button', { name: 'Run simulation' }).click()
  await expect(page.getByRole('heading', { name: 'Exposure results' })).toBeVisible()
  await expect(page.locator('.result-stats')).toContainText('22')
  await page.screenshot({ path: '/tmp/blastradius-simulator-results.png', animations: 'disabled' })
  await page.getByRole('link', { name: 'Test mitigation' }).click()
  await expect(page.getByLabel('Practice scenario')).toHaveValue('CH013')
  await page.getByRole('link', { name: 'Simulator', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Exposure results' })).toBeVisible()
  await navigation.getByRole('link', { name: 'Workspace', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Your code. A clearer picture.' })).toBeVisible()
  await expect(page.locator('.workspace-account')).toContainText(user.email)
})

test('signing out clears in-memory benchmark reports', async ({ page }) => {
  await mockPlatform(page, true)
  await page.goto('/#simulator')
  await page.getByLabel('Practice scenario').selectOption('CH013')
  await page.getByRole('button', { name: 'Run simulation' }).click()
  await expect(page.getByRole('heading', { name: 'Exposure results' })).toBeVisible()
  await page.getByRole('navigation', { name: 'Workspace navigation' }).getByRole('link', { name: 'Workspace', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Your code. A clearer picture.' })).toBeVisible()
  await page.getByRole('navigation', { name: 'Workspace navigation' }).getByRole('link', { name: 'Impact report' }).click()
  await expect(page.locator('.result-stats')).toContainText('22')
  await page.getByRole('button', { name: 'Sign out' }).click()
  await expect(page.getByRole('heading', { name: 'Welcome back.' })).toBeVisible()
  await page.goto('/#report')
  await expect(page.getByRole('heading', { name: 'Start with a completed simulation' })).toBeVisible()
})

test('retired integration link resolves to the existing repository workspace', async ({ page }) => {
  await mockPlatform(page, true)
  await page.goto('/#integrations')
  await expect(page).toHaveURL(/#dashboard$/)
  await expect(page.getByLabel('Repository URL')).toBeVisible()
})

for (const [provider, label, authPage] of [['github', 'GitHub', 'login'], ['google', 'Google', 'signup']] as const) {
  test(`uses InsForge PKCE for ${label} sign-in and opens the workspace`, async ({ page, baseURL }) => {
    await mockPlatform(page)
    const origin = new URL(baseURL!).origin
    const providerURL = `https://${provider}.example.test/authorize`
    let challenge = ''
    await page.route('**/api/auth/public-config', route => route.fulfill({ json: { ...config, oAuthProviders: [provider] } }))
    await page.route(`**/api/auth/oauth/${provider}*`, async route => {
      const params = new URL(route.request().url()).searchParams
      expect(params.get('redirect_uri')).toBe(`${origin}/#login`)
      challenge = params.get('code_challenge') || ''
      expect(challenge).toMatch(/^[\w-]{43}$/)
      await route.fulfill({ json: { authUrl: providerURL } })
    })
    await page.route(providerURL, route => route.fulfill({ status: 302, headers: { location: `${origin}/?insforge_code=mock-one-time-code#login` } }))
    await page.route('**/api/auth/oauth/exchange', async route => {
      const { code, code_verifier } = route.request().postDataJSON()
      expect(code).toBe('mock-one-time-code')
      const { createHash } = await import('node:crypto')
      expect(createHash('sha256').update(code_verifier).digest('base64url')).toBe(challenge)
      await route.fulfill({ json: session })
    })
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.goto(`/#${authPage}`)
    await expect(page.locator('.auth-layout')).toHaveCSS('animation-name', 'none')
    await page.getByRole('button', { name: `Continue with ${label}` }).click()
    await expect(page.getByRole('heading', { name: 'Your code. A clearer picture.' })).toBeVisible()
    await expect(page).toHaveURL(`${origin}/#dashboard`)
  })
}

test('an OAuth cancellation returns to an actionable login form', async ({ page }) => {
  await mockPlatform(page)
  await page.goto('/?error=access_denied#login')
  await expect(page.getByRole('alert')).toContainText('Sign-in was cancelled or could not finish')
  await expect(page.getByRole('button', { name: 'Log in', exact: true })).toBeEnabled()
  await expect(page).toHaveURL(/\/#login$/)
})


test('OAuth start failure restores both providers and email sign-in', async ({ page }) => {
  await mockPlatform(page)
  await page.route('**/api/auth/public-config', route => route.fulfill({ json: { ...config, oAuthProviders: ['github', 'google'] } }))
  await page.route('**/api/auth/oauth/github*', route => route.fulfill({ status: 503, json: { message: 'Unavailable' } }))
  await page.goto('/#login')
  await page.getByRole('button', { name: 'Continue with GitHub' }).click()
  await expect(page.getByRole('alert')).toContainText('Could not start GitHub sign-in')
  await expect(page.getByRole('button', { name: 'Continue with Google' })).toBeEnabled()
  await expect(page.getByRole('button', { name: 'Log in', exact: true })).toBeEnabled()
})

test('expired OAuth returns stay recoverable without repeating errors on later visits', async ({ page }) => {
  await mockPlatform(page)
  await page.route('**/api/auth/oauth/exchange', route => route.fulfill({ status: 400, json: { message: 'Expired code' } }))
  await page.goto('/?insforge_code=expired#login')
  await expect(page.getByRole('alert')).toContainText('Sign-in was cancelled or could not finish')
  await page.getByRole('link', { name: 'Back to home' }).click()
  await page.getByRole('banner').getByRole('link', { name: 'Log in', exact: true }).click()
  await expect(page.getByRole('alert')).toHaveCount(0)
})

test('social sign-in fits mobile, supports keyboard and respects motion preference', async ({ page }) => {
  await mockPlatform(page)
  await page.route('**/api/auth/public-config', route => route.fulfill({ json: { ...config, oAuthProviders: ['github', 'google'] } }))
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.goto('/#login')
  await expect(page.locator('.auth-layout')).toHaveCSS('animation-name', 'route-enter')
  for (const width of [320, 390, 1280]) {
    await page.setViewportSize({ width, height: 900 })
    for (const provider of ['GitHub', 'Google']) await expect(page.getByRole('button', { name: `Continue with ${provider}` })).toBeInViewport()
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
  }
  await page.getByRole('button', { name: 'Continue with GitHub' }).focus()
  await page.keyboard.press('Tab')
  await expect(page.getByRole('button', { name: 'Continue with Google' })).toBeFocused()
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await expect(page.locator('.auth-layout')).toHaveCSS('animation-name', 'none')
  await page.getByRole('link', { name: 'Back to home' }).click()
  await expect(page.locator('.home-hero h1')).toHaveCSS('opacity', '1')
  await expect(page.locator('.home-hero h1')).toHaveCSS('transform', 'none')
})

test('auth theme persists through signup, reset, home and reload without overflow', async ({ page }) => {
  await mockPlatform(page)
  await page.setViewportSize({ width: 320, height: 900 })
  await page.goto('/#login')
  await page.getByRole('button', { name: 'Use dark theme' }).click()
  for (const route of ['signup', 'reset', 'home', 'login']) {
    await page.goto('/#' + route)
    await expect(page.locator('.product-site')).toHaveAttribute('data-theme', 'dark')
    await expect(page.getByRole('button', { name: 'Use light theme' })).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320)
  }
  await page.reload()
  await expect(page.locator('.auth-page')).toHaveAttribute('data-theme', 'dark')
  await page.screenshot({ path: '/tmp/blastradius-auth-dark-mobile.png', fullPage: true })
  await page.setViewportSize({ width: 1440, height: 1000 })
  await page.screenshot({ path: '/tmp/blastradius-auth-dark-desktop.png', fullPage: true })
  await page.getByRole('button', { name: 'Use light theme' }).click()
  await expect(page.locator('.auth-page')).toHaveAttribute('data-theme', 'light')
})

test('Get started disappears after login and stays hidden on home reload', async ({ page }) => {
  await mockPlatform(page)
  await page.goto('/')
  await expect(page.getByRole('link', { name: 'Get started' })).toBeVisible()
  await page.locator('.product-nav').getByRole('link', { name: 'Log in', exact: true }).click()
  await page.getByLabel('Email', { exact: true }).fill(user.email)
  await page.getByLabel('Password', { exact: true }).fill('secure-password')
  await page.getByRole('button', { name: 'Log in', exact: true }).click()
  await expect(page).toHaveURL(/#dashboard$/)
  await page.goto('/#home')
  await expect(page.locator('.product-nav').getByRole('link', { name: 'Workspace', exact: true })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Get started' })).toHaveCount(0)
  await page.reload()
  await expect(page.locator('.product-nav').getByRole('link', { name: 'Workspace', exact: true })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Get started' })).toHaveCount(0)
  await page.goto('/#dashboard')
  await page.getByRole('button', { name: 'Sign out' }).click()
  await expect(page.getByRole('heading', { name: 'Welcome back.' })).toBeVisible()
  await page.goto('/#home')
  await expect(page.getByRole('link', { name: 'Get started' })).toBeVisible()
})

test('documentation and changelog stay inside the app and support deep links', async ({ page }) => {
  await mockPlatform(page)
  await page.goto('/')
  await page.locator('.home-docs-menu summary').click()
  await page.locator('.home-docs-links').getByRole('link', { name: 'Documentation' }).click()
  await expect(page.getByRole('heading', { name: 'Understand the impact.', exact: true })).toBeVisible()
  const topics = page.getByRole('navigation', { name: 'Documentation topics' })
  await topics.getByRole('link', { name: 'Risk rules & evidence' }).click()
  await expect(page.getByRole('heading', { name: 'Know what each label means.' })).toBeVisible()
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Know what each label means.' })).toBeVisible()
  await page.getByRole('navigation', { name: 'Documentation navigation' }).getByRole('link', { name: 'Changelog' }).click()
  await expect(page.getByRole('heading', { name: 'Changelog', exact: true })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Theme and navigation polish' })).toBeVisible()
  await expect(page.locator('.docs-page a[href*="github.com"]')).toHaveCount(0)
  await page.goBack()
  await expect(page.getByRole('heading', { name: 'Know what each label means.' })).toBeVisible()
  for (const width of [1440, 820, 390, 320]) {
    await page.setViewportSize({ width, height: 1000 })
    await page.goto('/#docs')
    await expect(page.getByRole('heading', { name: 'Understand the impact.' })).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
    if (width === 1440) await page.screenshot({ path: '/tmp/blastradius-docs-internal.png', fullPage: true })
    await page.goto('/#docs/changelog')
    await expect(page.getByRole('heading', { name: 'Changelog', exact: true })).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
  }
  await page.getByRole('button', { name: 'Use dark theme' }).click()
  await expect(page.getByRole('button', { name: 'Use light theme' })).toHaveCSS('color', 'rgb(239, 247, 241)')
  await page.screenshot({ path: '/tmp/blastradius-changelog-dark-mobile.png', fullPage: true })
})

test('home content stays opaque during motion and respects reduced motion', async ({ page }) => {
  await mockPlatform(page)
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.goto('/')
  await expect(page.locator('.home-hero h1')).toHaveCSS('opacity', '1')
  await expect(page.locator('.hero-actions')).toHaveCSS('opacity', '1')
  await page.getByRole('link', { name: 'How it works' }).click()
  await expect(page.locator('.workflow-title')).toBeInViewport()
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/#login')
  await expect(page.locator('.auth-layout')).toHaveCSS('animation-name', 'none')
})


test('homepage preloads provider settings once for login and signup', async ({ page }) => {
  await mockPlatform(page)
  let requests = 0
  await page.route('**/api/auth/public-config', async route => {
    requests++
    await route.fulfill({ json: { ...config, oAuthProviders: ['github', 'google'] } })
  })
  await page.goto('/')
  await expect.poll(() => requests).toBe(1)
  await page.locator('.product-nav').getByRole('link', { name: 'Log in', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Continue with Google' })).toBeEnabled()
  await expect(page.getByRole('button', { name: 'Continue with GitHub' })).toBeEnabled()
  await page.getByRole('link', { name: 'Back to home' }).click()
  await page.getByRole('link', { name: 'Get started' }).click()
  await expect(page.getByRole('button', { name: 'Continue with Google' })).toBeEnabled()
  expect(requests).toBe(1)
  // Expired public settings must be refreshed, including provider removals.
  await page.clock.setFixedTime(Date.now() + 6 * 60 * 1000)
  await page.route('**/api/auth/public-config', route => { requests++; return route.fulfill({ json: config }) })
  await page.getByRole('link', { name: 'Log in', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Log in', exact: true })).toBeEnabled()
  expect(requests).toBe(2)
  await expect(page.getByRole('button', { name: 'Continue with Google' })).toHaveCount(0)
})

test('cold auth reserves provider space and failed settings can retry', async ({ page }) => {
  await mockPlatform(page)
  let release!: () => void
  const pending = new Promise<void>(resolve => { release = resolve })
  let requests = 0
  await page.route('**/api/auth/public-config', async route => {
    requests++
    await pending
    await route.fulfill({ json: { ...config, oAuthProviders: ['github', 'google'] } })
  })
  await page.goto('/#login')
  await expect(page.getByRole('status', { name: 'Loading sign-in options' })).toBeVisible()
  const before = await page.getByLabel('Email', { exact: true }).boundingBox()
  release()
  await expect(page.getByRole('button', { name: 'Continue with Google' })).toBeEnabled()
  const after = await page.getByLabel('Email', { exact: true }).boundingBox()
  expect(Math.abs(after!.y - before!.y)).toBeLessThan(2)
  expect(requests).toBe(1)
  await page.route('**/api/auth/public-config', route => route.fulfill({ status: 400, json: { message: 'Settings unavailable' } }))
  await page.reload()
  await expect(page.getByRole('button', { name: 'Retry sign-in options' })).toBeVisible()
  await page.route('**/api/auth/public-config', route => route.fulfill({ json: { ...config, oAuthProviders: ['github'] } }))
  await page.getByRole('button', { name: 'Retry sign-in options' }).click()
  await expect(page.getByRole('button', { name: 'Continue with GitHub' })).toBeEnabled()
  await expect(page.getByRole('button', { name: 'Continue with Google' })).toHaveCount(0)
})

test('workflow pins once and stacks cards with reversible scroll motion', async ({ page }) => {
  await mockPlatform(page)
  await page.setViewportSize({ width: 1440, height: 1000 })
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.goto('/')
  await page.evaluate(() => document.fonts.ready)
  const scene = page.locator('.workflow')
  const cards = page.locator('.workflow-step')
  await expect(page.locator('.pin-spacer')).toHaveCount(1)
  const start = await scene.evaluate(el => el.getBoundingClientRect().top + window.scrollY - 64)
  await page.evaluate(y => window.scrollTo(0, y), start)
  await expect(cards.nth(1)).not.toBeInViewport()
  await page.screenshot({ path: '/tmp/blastradius-workflow-start.png' })
  await page.evaluate(y => window.scrollTo(0, y), start + 900)
  await expect.poll(async () => (await cards.nth(1).boundingBox())!.y).toBeLessThan(150)
  await page.screenshot({ path: '/tmp/blastradius-workflow-middle.png' })
  await page.evaluate(y => window.scrollTo(0, y), start + 1700)
  await expect.poll(async () => (await cards.nth(2).boundingBox())!.y).toBeLessThan(160)
  await expect(page.getByRole('link', { name: 'Try a scenario' })).toBeInViewport()
  await page.screenshot({ path: '/tmp/blastradius-workflow-end.png' })
  await page.evaluate(y => window.scrollTo(0, y), start)
  await expect.poll(async () => (await cards.nth(1).boundingBox())!.y).toBeGreaterThan(500)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await expect(page.locator('.pin-spacer')).toHaveCount(0)
  await expect(cards.nth(1)).toHaveCSS('transform', 'none')
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.setViewportSize({ width: 390, height: 844 })
  await expect(page.locator('.pin-spacer')).toHaveCount(0)
  await expect(cards.nth(2)).toHaveCSS('transform', 'none')
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
})
