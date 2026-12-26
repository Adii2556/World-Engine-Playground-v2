import { test, expect } from '@playwright/test'

test('edits sandbox properties atomically and compiles a new spell tab', async ({
  page,
}) => {
  await page.goto(new URL('../../dist/index.html', import.meta.url).href)
  await page.getByRole('button', { name: 'Sandbox property editing' }).click()
  await page.getByRole('button', { name: 'Edit sandbox properties' }).click()
  const form = page.locator('#edit-form')
  await form.getByLabel('Position (X, Y, Z)', { exact: true }).fill('2, bad, 4')
  await form.getByRole('button', { name: 'Apply changes' }).click()
  await expect(form.getByRole('alert')).toContainText(
    'three finite coordinates',
  )
  await form.getByLabel('Position (X, Y, Z)', { exact: true }).fill('2, 3, 4')
  await form.getByRole('button', { name: 'Apply changes' }).click()
  await expect(page.locator('.inspect-body')).toContainText('2, 3, 4 m')
  await page
    .getByRole('button', { name: 'New spell', exact: true })
    .first()
    .click()
  await page.getByLabel('Spell name').fill('Measure position')
  await page.getByRole('button', { name: 'Create spell' }).click()
  await page.getByLabel('Spell source').fill('Print(Observe(Self.Position))')
  await page.getByRole('button', { name: 'Run', exact: true }).click()
  await expect(page.locator('.log.output')).toContainText('(2, 3, 4)')
  await expect(page.locator('#runtime-state')).toHaveText('Completed')
  await page.getByRole('button', { name: 'Compile', exact: true }).click()
  await expect(page.locator('#runtime-state')).toHaveText('Compiled')
})
