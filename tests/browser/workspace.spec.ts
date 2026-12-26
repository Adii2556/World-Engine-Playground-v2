import { test, expect } from '@playwright/test'
test('compile, run, inspect and edit a spell in the workspace', async ({
  page,
}) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto(new URL('../../dist/index.html', import.meta.url).href)
  await expect(
    page.getByRole('heading', { name: 'Elemental laboratory' }),
  ).toBeVisible()
  await expect(page.getByLabel('Spell source')).toContainText('Create(Water')
  await page.getByRole('button', { name: 'Compile', exact: true }).click()
  await expect(page.locator('#runtime-state')).toHaveText('Compiled')
  await page.getByRole('button', { name: 'Run', exact: true }).click()
  await expect(page.locator('#runtime-state')).toHaveText('Completed')
  await expect(page.locator('#entity-count')).toHaveText('5')
  await expect(page.locator('.log.output')).toContainText('100')
  await page.getByLabel('Selected entity').selectOption('ENT-005')
  await expect(page.locator('.inspect-body')).toContainText('100 °C')
  await page.getByRole('button', { name: 'Variables', exact: true }).click()
  await expect(page.locator('#logs')).toContainText('temperature')
  await page.getByLabel('Spell source').fill('Self = Self')
  await page.getByRole('button', { name: 'Compile', exact: true }).click()
  await expect(page.locator('#runtime-state')).toHaveText('Compiler error')
  await page
    .getByRole('button', { name: 'Diagnostics', exact: false })
    .first()
    .click()
  await expect(page.locator('#logs')).toContainText('read-only')
  expect(errors).toEqual([])
})
