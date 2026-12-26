import { test, expect } from '@playwright/test'
const url = new URL('../../dist/index.html', import.meta.url).href
test('works offline, estimates without mutation, pauses, steps and withdraws from a spell', async ({
  page,
  context,
}) => {
  const external: string[] = []
  page.on('request', (r) => {
    if (/^https?:/.test(r.url())) external.push(r.url())
  })
  await context.setOffline(true)
  await page.goto(url)
  await page.getByRole('button', { name: 'Estimate spell cost' }).click()
  await expect(page.locator('#logs')).toContainText('Projected consumption')
  await expect(page.locator('#entity-count')).toHaveText('4')
  await page
    .getByLabel('Spell source')
    .fill('Modify.Bind(Self)\nwhile true { Print(1) }')
  await page.getByRole('button', { name: 'Run', exact: true }).click()
  await expect(page.locator('#logs')).toContainText('Modify.Bind')
  await page.getByRole('button', { name: 'Pause', exact: true }).click()
  await expect(page.locator('#runtime-state')).toHaveText('Paused')
  await page.getByRole('button', { name: 'Stop', exact: true }).click()
  await expect(page.locator('#logs')).toContainText('Binding prevents')
  await page.getByRole('button', { name: 'Step', exact: true }).click()
  await page.getByRole('button', { name: 'Timeline', exact: true }).click()
  await expect(page.locator('#logs')).toContainText('line')
  await page.getByRole('button', { name: 'Unbind', exact: true }).click()
  await page.getByRole('button', { name: 'Withdraw', exact: true }).click()
  await expect(page.locator('#runtime-state')).toHaveText('Interrupted')
  expect(external).toEqual([])
})
test('opens library examples and supports a small screen', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto(url)
  await page.getByRole('button', { name: 'Spell library', exact: true }).click()
  await page
    .getByRole('button', { name: 'Object detection Observation' })
    .click()
  await expect(page.getByLabel('Spell source')).toContainText('Observe.Detect')
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(390)
})
