import { expect, test } from '@playwright/test'

test.beforeEach(async ({ page }) => {
  await page.route('**/api/auth/refresh', route => route.fulfill({ status: 401, json: { message: 'No session' } }))
})

test('Snorlax drags without opening, supports keyboard movement, and stays in the viewport', async ({ page }) => {
  await page.goto('/#overview')
  const launcher = page.getByRole('button', { name: /^Open Snorlax chat/ })
  const initial = (await launcher.boundingBox())!
  await page.mouse.move(initial.x + 45, initial.y + 50)
  await page.mouse.down()
  await page.mouse.move(initial.x - 160, initial.y - 120, { steps: 8 })
  await page.mouse.up()
  await expect(page.getByRole('dialog', { name: 'Snorlax assistant' })).toHaveCount(0)
  const moved = (await launcher.boundingBox())!
  expect(moved.x).toBeLessThan(initial.x - 100)
  await launcher.focus()
  await launcher.press('ArrowLeft')
  expect((await launcher.boundingBox())!.x).toBe(moved.x - 24)
  await launcher.press('Enter')
  const panel = page.getByRole('dialog', { name: 'Snorlax assistant' })
  await expect(panel).toBeVisible()
  await expect(page.getByLabel('Ask Snorlax a question')).toBeFocused()
  await page.getByRole('button', { name: /^Move chat/ }).press('ArrowUp')
  await page.setViewportSize({ width: 360, height: 640 })
  await expect.poll(async () => {
    const box = (await panel.boundingBox())!
    return box.x >= 0 && box.y >= 0 && box.x + box.width <= 360 && box.y + box.height <= 640
  }).toBe(true)
  await page.getByLabel('Ask Snorlax a question').press('Escape')
  await expect(launcher).toBeFocused()
})

test('chat keeps history through navigation, restores failed input, and clears conversations', async ({ page }) => {
  let fail = false
  const payloads: { messages: { role: string; content: string }[] }[] = []
  await page.route('**/api/chat', async route => {
    payloads.push(route.request().postDataJSON())
    await route.fulfill(fail ? { status: 503, json: { detail: 'Gemini is temporarily unavailable.' } } :
      { json: { answer: 'There are 60 components in the workbook.', sources: ['Workbook: PS04_Before_It_Breaks.xlsx'], truncated: false } })
  })
  await page.goto('/#overview')
  await page.getByRole('button', { name: /^Open Snorlax chat/ }).click()
  await page.getByRole('button', { name: 'What is happening in this workspace?' }).click()
  await expect(page.getByRole('log')).toContainText('There are 60 components')
  await page.getByRole('button', { name: 'Minimize chat' }).click()
  await page.getByRole('link', { name: /^(Change )?Simulator$/ }).click()
  await page.getByRole('button', { name: /^Open Snorlax chat/ }).click()
  await expect(page.getByRole('log')).toContainText('There are 60 components')
  fail = true
  await page.getByLabel('Ask Snorlax a question').fill('What should I do next?')
  await page.getByRole('button', { name: 'Send message' }).click()
  await expect(page.getByRole('alert')).toContainText('temporarily unavailable')
  await expect(page.getByLabel('Ask Snorlax a question')).toHaveValue('What should I do next?')
  expect(payloads[1].messages.map(m => m.role)).toEqual(['user', 'assistant', 'user'])
  fail = false
  await page.getByRole('button', { name: 'Send message' }).click()
  await expect(page.getByRole('alert')).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'New chat' })).toBeEnabled()
  await page.getByRole('button', { name: 'New chat' }).click()
  await expect(page.getByRole('log')).not.toContainText('There are 60 components')
})

test('the current simulation ID is passed to chat and can be excluded', async ({ page }) => {
  const calls: { simulation_id: string | null }[] = []
  await page.route('**/api/chat', async route => {
    calls.push(route.request().postDataJSON())
    await route.fulfill({ json: { answer: 'This is simulated exposure.', sources: [] } })
  })
  await page.goto('/#simulator')
  await page.getByRole('combobox', { name: 'Component', exact: true }).selectOption('S006')
  const simulation = page.waitForResponse(response => response.url().endsWith('/api/simulations') && response.request().method() === 'POST')
  await page.getByRole('button', { name: 'Run simulation', exact: true }).click()
  expect((await simulation).ok()).toBe(true)
  await page.getByRole('button', { name: /^Open Snorlax chat/ }).click()
  await page.getByRole('button', { name: 'Explain my current simulation' }).click()
  await expect(page.getByRole('log')).toContainText('This is simulated exposure.')
  expect(calls[0].simulation_id).toBeTruthy()
  await page.getByLabel('Use analysis').uncheck()
  await page.getByLabel('Ask Snorlax a question').fill('Explain the workbook')
  await page.getByRole('button', { name: 'Send message' }).click()
  await expect.poll(() => calls.length).toBe(2)
  expect(calls[1].simulation_id).toBeNull()
})

test('mobile chat fits and touch dragging moves the companion', async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })
  const page = await context.newPage()
  await page.goto(`${process.env.BLASTRADIUS_BASE_URL || 'http://127.0.0.1:5173'}/#overview`)
  await expect(page.getByRole('main')).toBeVisible()
  const launcher = page.getByRole('button', { name: /^Open Snorlax chat/ })
  const before = (await launcher.boundingBox())!
  const session = await context.newCDPSession(page)
  await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: before.x + 40, y: before.y + 45 }] })
  await session.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: before.x - 80, y: before.y - 100 }] })
  await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  expect((await launcher.boundingBox())!.x).toBeLessThan(before.x)
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await launcher.tap()
  const panel = page.getByRole('dialog', { name: 'Snorlax assistant' })
  await expect(panel).toBeVisible()
  const bounds = (await panel.boundingBox())!
  expect(bounds.x).toBeGreaterThanOrEqual(0)
  expect(bounds.x + bounds.width).toBeLessThanOrEqual(390)
  await page.screenshot({ path: '/tmp/blastradius-snorlax-mobile.png' })
  await context.close()
})
