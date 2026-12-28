import { test, expect } from '@playwright/test'

test('migrates saved water geometry and keeps a sandbox mass edit consistent across reload', async ({ page }) => {
  await page.goto(new URL('../../dist/index.html', import.meta.url).href)
  const save = page.getByRole('button', { name: 'Save', exact: true })
  await save.click()
  await page.evaluate(() => {
    const key = 'world-engine.workspace.v2'
    const workspace = JSON.parse(localStorage.getItem(key)!)
    workspace.scenarios = [structuredClone(workspace.world)]
    for (const world of [workspace.world, workspace.baseline, ...workspace.scenarios]) {
      delete world.geometryVersion
      world.entities['ENT-003'].Geometry.dims.Radius = 0.5
    }
    localStorage.setItem(key, JSON.stringify(workspace))
  })
  await page.reload()
  await page.getByLabel('Selected entity').selectOption('ENT-003')
  await page.getByRole('button', { name: 'Sandbox property editing' }).click()
  await page.getByRole('button', { name: 'Edit sandbox properties' }).click()
  await page.locator('#edit-form').getByLabel('Mass', { exact: true }).fill('8')
  await page.getByRole('button', { name: 'Apply changes' }).click()
  await save.click()
  await page.reload()
  await save.click()
  const workspace = await page.evaluate(() => JSON.parse(localStorage.getItem('world-engine.workspace.v2')!))
  for (const [world, mass] of [[workspace.world, 8], [workspace.baseline, 1], [workspace.scenarios[0], 1]]) {
    const water = world.entities['ENT-003']
    expect(world.geometryVersion).toBe(1)
    expect(water.Mass).toBe(mass)
    expect(water.Density * 4 / 3 * Math.PI * water.Geometry.dims.Radius ** 3).toBeCloseTo(mass, 12)
  }
})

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

test('shows property suggestions after typing a dot on Target', async ({
  page,
}) => {
  await page.goto(new URL('../../dist/index.html', import.meta.url).href)
  const editor = page.getByLabel('Spell source')
  await editor.click()
  await page.keyboard.press('Control+a')
  await page.keyboard.type('pos = Observe(Target.')
  const tooltip = page.locator('.cm-tooltip-autocomplete')
  await expect(tooltip).toBeVisible()
  await expect(tooltip).toContainText('Position')
})
