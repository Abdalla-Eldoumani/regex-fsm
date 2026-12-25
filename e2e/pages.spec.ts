import { AxeBuilder } from '@axe-core/playwright'
import { expect, test } from '@playwright/test'

const PAGES = ['/', '/multi', '/editor', '/challenges', '/closure', '/n2r', '/pumping', '/no-such-page']

for (const path of PAGES) {
  test(`${path} opens clean, fits a phone and passes axe`, async ({ page }) => {
    const errors: string[] = []
    page.on('console', message => { if (message.type() === 'error') errors.push(message.text()) })
    page.on('pageerror', error => errors.push(String(error)))

    await page.goto(path)
    await expect(page.locator('h1')).toBeVisible()
    expect((await new AxeBuilder({ page }).analyze()).violations.map(v => `${v.id}: ${v.nodes[0].html}`)).toEqual([])

    await page.setViewportSize({ width: 375, height: 700 })
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(375)
    expect(errors).toEqual([])
  })
}

test('the old address for running a string still goes somewhere', async ({ page }) => {
  await page.goto('/simulate')
  await expect(page.getByRole('textbox', { name: 'String to try' })).toBeVisible()
})
