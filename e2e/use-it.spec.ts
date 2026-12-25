import { expect, test } from '@playwright/test'

test('the arrow keys step from the regex to the smallest DFA', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Regex', exact: true }).click()
  const step = page.getByRole('slider', { name: 'Step' })
  await step.focus()
  for (let i = Number(await step.getAttribute('max')); i > 0; i--) await page.keyboard.press('ArrowRight')
  await expect(page.getByText('Nothing splits any more.')).toBeVisible()
  await expect(page.getByRole('table').getByRole('row')).toHaveCount(5)
})

test('a string runs to its answer', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('textbox', { name: 'Regular expression' }).fill('a*b')
  await page.getByRole('textbox', { name: 'String to try' }).fill('aab')
  await expect(page.getByRole('status').filter({ hasText: 'Accepted' })).toBeVisible({ timeout: 15_000 })
  await page.getByRole('textbox', { name: 'String to try' }).fill('aba')
  await expect(page.getByRole('status').filter({ hasText: 'Rejected' })).toBeVisible({ timeout: 15_000 })
})

test('a wrong machine gets the shortest string it gets wrong, and a mended one passes', async ({ page }) => {
  await page.goto('/challenges')
  // The question is the strings that end in ab. This machine also takes a after ab.
  await page.getByRole('button', { name: 'Add a state' }).click()
  await page.getByRole('button', { name: 'Add a state' }).click()
  const move = (from: string, letter: string, to: string) => page.getByRole('textbox', { name: `${from} on ${letter}` }).fill(to)
  await move('A', 'a', 'B')
  await move('A', 'b', 'A')
  await move('B', 'a', 'B')
  await move('B', 'b', 'C')
  await move('C', 'a', 'C')
  await move('C', 'b', 'A')
  await page.getByRole('checkbox', { name: 'C accepts' }).check()
  await page.getByRole('button', { name: 'Check it' }).click()
  await expect(page.getByRole('heading', { name: 'It gets this one wrong' })).toBeVisible()
  await expect(page.locator('.verdict-word .sr-only')).toHaveText('aba')

  await move('C', 'a', 'B')
  await page.getByRole('button', { name: 'Check it' }).click()
  await expect(page.getByRole('heading', { name: /^Right\./ })).toBeVisible()
})

test('a copied link opens the same regex', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await page.goto('/')
  await page.getByRole('textbox', { name: 'Regular expression' }).fill('(ab)*')
  await page.getByRole('button', { name: 'Copy a link' }).click()
  await expect(page.getByText('Link copied.')).toBeVisible()
  const link = await page.evaluate(() => navigator.clipboard.readText())
  const other = await context.newPage()
  await other.goto(link)
  await expect(other.getByRole('textbox', { name: 'Regular expression' })).toHaveValue('(ab)*')
})
