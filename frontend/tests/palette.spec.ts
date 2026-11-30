import { expect, test, type Locator } from '@playwright/test'

// Read rendered colors so hard-coded component styles cannot silently defeat the theme.
async function textContrast(locator: Locator) {
  return locator.evaluateAll(elements => elements.map(element => {
    const style = getComputedStyle(element)
    let ancestor: Element | null = element
    let background = 'rgb(255, 255, 255)'
    while (ancestor) {
      const color = getComputedStyle(ancestor).backgroundColor
      if (color !== 'rgba(0, 0, 0, 0)' && color !== 'transparent') { background = color; break }
      ancestor = ancestor.parentElement
    }
    const luminance = (color: string) => {
      const channels = color.match(/[\d.]+/g)!.slice(0, 3).map(Number).map(value => {
        const channel = value / 255
        return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4
      })
      return channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722
    }
    const foreground = luminance(element instanceof SVGElement ? style.fill : style.color)
    const back = luminance(background)
    return { text: element.textContent?.trim().slice(0, 50), ratio: (Math.max(foreground, back) + 0.05) / (Math.min(foreground, back) + 0.05) }
  }))
}

test('dark palette keeps simulator controls, risk labels, charts and search readable', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/#simulator')
  await page.getByLabel('Practice scenario').selectOption('CH013')
  await page.getByRole('button', { name: 'Run simulation', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Exposure results' })).toBeVisible()
  await page.getByRole('button', { name: 'Use dark theme' }).click()
  await expect(page.getByRole('button', { name: 'Run simulation', exact: true })).toHaveCSS('background-color', 'rgb(0, 200, 83)')
  const controls = page.locator('.button, .field select, .field textarea, .page-title p, .result-stats dt, .risk-badge, .graph-node')
  for (const sample of await textContrast(controls)) expect(sample.ratio, sample.text).toBeGreaterThanOrEqual(4.5)
  await page.getByRole('button', { name: 'Expand graph', exact: true }).click()
  for (const sample of await textContrast(page.getByRole('dialog').locator('.graph-node, .button'))) expect(sample.ratio, sample.text).toBeGreaterThanOrEqual(4.5)
  await page.keyboard.press('Escape')
  await page.getByRole('link', { name: 'Dataset', exact: true }).click()
  await expect(page.locator('.recharts-cartesian-axis-tick-value').first()).toBeVisible()
  for (const sample of await textContrast(page.locator('.recharts-cartesian-axis-tick-value'))) expect(sample.ratio, sample.text).toBeGreaterThanOrEqual(4.5)
  await page.keyboard.press('Control+k')
  await expect(page.getByRole('dialog', { name: 'Find your next step' })).toBeVisible()
  for (const sample of await textContrast(page.getByRole('dialog').locator('strong, small, p, input'))) expect(sample.ratio, sample.text).toBeGreaterThanOrEqual(4.5)
  await page.keyboard.press('Escape')
  await page.setViewportSize({ width: 390, height: 844 })
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
  await page.reload()
  await expect(page.locator('.workspace-shell')).toHaveAttribute('data-theme', 'dark')
})

test('homepage theme is keyboard accessible, readable and shared with the workspace', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  const toggle = page.getByRole('button', { name: 'Use dark theme' })
  await toggle.focus()
  await page.keyboard.press('Enter')
  await expect(page.locator('.home-page')).toHaveAttribute('data-theme', 'dark')
  await expect(page.getByRole('button', { name: 'Use light theme' })).toBeFocused()
  for (const sample of await textContrast(page.locator('.home-page p, .home-page .product-button, .home-page .workflow-note, .home-page .capability-track span'))) {
    expect(sample.ratio, sample.text).toBeGreaterThanOrEqual(4.5)
  }
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 })
    await expect(page.getByRole('button', { name: 'Use light theme' })).toBeInViewport()
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
  }
  await page.reload()
  await expect(page.locator('.home-page')).toHaveAttribute('data-theme', 'dark')
  await page.getByRole('link', { name: 'Explore the simulator', exact: true }).click()
  await expect(page.locator('.workspace-shell')).toHaveAttribute('data-theme', 'dark')
  await page.getByRole('button', { name: 'Use light theme' }).click()
  await page.getByRole('link', { name: 'BlastRadius home' }).click()
  await expect(page.locator('.home-page')).toHaveAttribute('data-theme', 'light')
  await page.reload()
  await expect(page.getByRole('button', { name: 'Use dark theme' })).toBeVisible()
})

test('homepage theme still toggles when preference storage is blocked', async ({ page }) => {
  await page.addInitScript(() => {
    Storage.prototype.getItem = () => { throw new Error('Storage blocked') }
    Storage.prototype.setItem = () => { throw new Error('Storage blocked') }
  })
  await page.goto('/')
  await page.getByRole('button', { name: 'Use dark theme' }).click()
  await expect(page.locator('.home-page')).toHaveAttribute('data-theme', 'dark')
  await page.getByRole('button', { name: 'Use light theme' }).click()
  await expect(page.locator('.home-page')).toHaveAttribute('data-theme', 'light')
})
