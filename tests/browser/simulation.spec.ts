import { test, expect } from '@playwright/test'
const url = new URL('../../dist/index.html', import.meta.url).href
test('resumes a fractional stabilization shortage from a saved world', async ({ page }) => {
  await page.goto(url)
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  await page.getByLabel('Spell source').fill('Create(Water,Name="Older")\nCreate(Water,Name="Younger")')
  await button('Run').click()
  await expect(page.locator('#runtime-state')).toHaveText('Completed')
  await button('Save').click()
  await page.evaluate(() => {
    const key = 'world-engine.workspace.v2', data = JSON.parse(localStorage.getItem(key)!)
    data.settings.materials.Water.StabilizationWPerKg = 5000
    data.world.rules = data.settings
    const p = data.world.entities[data.world.executor].Energy
    p.Replenishment = 0
    p.Current = p.VitalReserve + 1.15
    localStorage.setItem(key, JSON.stringify(data))
  })
  await page.reload()
  await button('Step clock').click()
  await expect(page.locator('#entity-count')).toHaveText('6')
  await button('Save').click()
  await page.reload()
  await button('Step clock').click()
  await expect(page.locator('#entity-count')).toHaveText('5')
  await expect(page.locator('#logs')).toContainText('Stabilization ended for ENT-006')
  await button('Save').click()
  const world = await page.evaluate(() => JSON.parse(localStorage.getItem('world-engine.workspace.v2')!).world)
  expect(world.entities['ENT-005'].Name).toBe('Older')
  expect(world.stabilizationPaid[world.executor]).toBeCloseTo(0.35, 10)
  expect(world.entities[world.executor].Energy.Current).toBeCloseTo(5.8, 10)
})
test('canvas selects world entities and reflects simulation controls', async ({
  page,
}) => {
  await page.goto(url)
  const canvas = page.locator('#canvas')
  const rect = (await canvas.boundingBox())!
  const s = Math.min(rect.width / 11.4, rect.height / 8.76)
  await canvas.click({
    position: {
      x: rect.width * 0.5 + 4 * 0.84 * s,
      y: rect.height * 0.52 - (16 * s) / 35,
    },
  })
  await expect(page.getByLabel('Selected entity')).toHaveValue('ENT-002')
  const pixels = () => canvas.evaluate((c: HTMLCanvasElement) => c.toDataURL())
  const before = await pixels()
  await page.getByRole('button', { name: 'Zoom in', exact: true }).click()
  expect(await pixels()).not.toBe(before)
  await page.getByRole('button', { name: 'Temperature labels' }).click()
  await page
    .getByLabel('Spell source')
    .fill('W=Create(Water,Position=(0,0,0),Velocity=Right)')
  await page.getByRole('button', { name: 'Run', exact: true }).click()
  await expect(page.locator('#runtime-state')).toHaveText('Completed')
  await page.getByLabel('Selected entity').selectOption('ENT-005')
  await page.getByRole('button', { name: 'Step clock' }).click()
  await expect(page.locator('.inspect-body')).toContainText('0.1, 0, 0 m')
  await page.getByRole('button', { name: 'Expand viewport' }).click()
  await expect(page.locator('#view-panel')).toHaveClass(/expanded/)
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'Reset', exact: true }).click()
  await expect(page.locator('#entity-count')).toHaveText('4')
})
