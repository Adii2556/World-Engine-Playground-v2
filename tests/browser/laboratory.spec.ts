import { test, expect } from '@playwright/test'
import { readFile } from 'node:fs/promises'
const url = new URL('../../dist/index.html', import.meta.url).href
test('saves and restores source, world, experimental settings and scenario JSON', async ({
  page,
}) => {
  await page.goto(url)
  await page.getByRole('button', { name: 'Laboratory settings' }).click()
  const area = page.getByLabel('Laboratory configuration')
  const config = JSON.parse(await area.inputValue())
  config.cost.operation.Create = 2
  await area.fill(JSON.stringify(config))
  await page.getByRole('button', { name: 'Apply settings' }).click()
  await page.getByLabel('Spell source').fill('Create(Air, Name="Saved sample")')
  await page.getByRole('button', { name: 'Run', exact: true }).click()
  await expect(page.locator('#entity-count')).toHaveText('5')
  await expect(page.locator('#runtime-state')).toHaveText('Completed')
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await page.reload()
  await expect(page.getByLabel('Spell source')).toContainText('Saved sample')
  await expect(page.locator('#entity-count')).toHaveText('5')
  await page.getByRole('button', { name: 'Manage scenarios' }).click()
  await page.getByLabel('Scenario name').fill('Round trip')
  await page.getByRole('button', { name: 'Save scenario', exact: true }).click()
  const downloadPromise = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Export current' }).click()
  const download = await downloadPromise
  const data = JSON.parse(await readFile((await download.path())!, 'utf8'))
  expect(data.world.rules.cost.operation.Create).toBe(2)
  expect(data.world.entities['ENT-005'].Name).toBe('Saved sample')
  data.world.name = 'Imported research'
  const chooserPromise = page.waitForEvent('filechooser')
  await page.getByRole('button', { name: 'Import scenario' }).click()
  await (
    await chooserPromise
  ).setFiles({
    name: 'scenario.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(data)),
  })
  await page
    .getByRole('button', { name: 'Imported research Saved scenario' })
    .click()
  await expect(
    page.getByRole('heading', { name: 'Imported research' }),
  ).toBeVisible()
})
