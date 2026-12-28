import { expect, test } from '@playwright/test'

test('preserves an active additional supply across reload and charges it independently', async ({ page }) => {
  await page.goto(new URL('../../dist/index.html', import.meta.url).href)
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  await button('Save').click()
  await page.evaluate(() => {
    const key = 'world-engine.workspace.v2', data = JSON.parse(localStorage.getItem(key)!)
    Object.assign(data.settings.materials.Ground, { Density: 1, CompressiveStrengthPa: 120, StabilizationWPerKg: 5000 })
    data.world.rules = data.settings
    const owner = data.world.entities[data.world.executor]
    owner.discipline = { mastery: 0.95, control: 0.95 }
    owner.Energy.Replenishment = 0
    localStorage.setItem(key, JSON.stringify(data))
  })
  await page.reload()
  await page.getByLabel('Spell source').fill(`T=Create(Ground,Name="Specimen",Geometry=Cube(1),Position=(0,0,0))
Modify.TransferEnergy(T,1)
Modify.ApplyLoad(T,100,"Compression")`)
  await button('Run').click()
  await expect(page.locator('#runtime-state')).toHaveText('Completed')
  await expect(page.locator('#entity-count')).toHaveText('5')
  await button('Save').click()
  await page.reload()
  await button('Step clock').click()
  await button('Save').click()
  const world = await page.evaluate(() => JSON.parse(localStorage.getItem('world-engine.workspace.v2')!).world)
  expect(world.entities['ENT-005'].reinforcement).toEqual({ supplier: world.executor, powerMEPerSecond: 1 })
  expect(world.entities['ENT-005'].Condition).toBeGreaterThan(0)
  expect(world.stabilizationPaid[world.executor]).toBeCloseTo(0.1)
  expect(world.reinforcementPaid[world.executor]).toBeCloseTo(0.1)
})
