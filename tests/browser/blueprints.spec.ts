import { test, expect } from '@playwright/test'
import { readFile } from 'node:fs/promises'
test('imports scanned physical blueprints without copying protected energy storage', async ({
  page,
}) => {
  await page.goto(new URL('../../dist/index.html', import.meta.url).href)
  await page.getByLabel('Selected entity').selectOption('ENT-002')
  await page.getByRole('button', { name: 'Editor options' }).click()
  const d = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Scan selected blueprint' }).click()
  const data = JSON.parse(await readFile((await (await d).path())!, 'utf8'))
  expect(data.data.Energy).toBeUndefined()
  data.name = 'Prism'
  data.data.Energy = { Current: 999, Maximum: 999 }
  const f = page.waitForEvent('filechooser')
  await page.getByRole('button', { name: 'Import blueprint' }).click()
  await (
    await f
  ).setFiles({
    name: 'prism.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(data)),
  })
  await expect(page.locator('dialog')).not.toBeVisible()
  await page
    .getByLabel('Spell source')
    .fill('P=Create(Observe.Blueprint("Prism"),Name="Copy")')
  await page.getByRole('button', { name: 'Run', exact: true }).click()
  await expect(page.locator('#runtime-state')).toHaveText('Completed')
  await expect(
    page.getByLabel('Executor', { exact: true }).locator('option'),
  ).toHaveCount(2)
})
