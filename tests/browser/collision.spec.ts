import { expect, test } from '@playwright/test'

test('steps through an impact, reports the impulse and retains permanent motion after reload', async ({ page }) => {
  await page.goto(new URL('../../dist/index.html', import.meta.url).href)
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  await button('Save').click()
  await page.evaluate(() => {
    const key = 'world-engine.workspace.v2', data = JSON.parse(localStorage.getItem(key)!)
    Object.assign(data.settings.materials.Ground, { Density: 1, CompressiveStrengthPa: 120, StabilizationWPerKg: 5000 })
    data.world.rules = data.settings
    localStorage.setItem(key, JSON.stringify(data))
  })
  await page.reload()
  await page.getByLabel('Spell source').fill(`S=Observe.Detect(Name="Ground sample").First
T=Create(Ground,Name="Projectile",Position=(0,0,0),Velocity=Right*2,Geometry=Cube(1))
P=Create(Ground,Name="Specimen",Position=(1.1,0,0),RawMaterials=[S],Geometry=Cube(1))`)
  await button('Run').click()
  await expect(page.locator('#runtime-state')).toHaveText('Completed')
  await button('Step clock').click()
  await expect(page.locator('#entity-count')).toHaveText('5')
  await expect(page.locator('#logs')).toContainText('Impact ENT-005 / ENT-006 (1 N·s)')
  await button('Save').click()
  await page.reload()
  await button('Step clock').click()
  await button('Save').click()
  const world = await page.evaluate(() => JSON.parse(localStorage.getItem('world-engine.workspace.v2')!).world)
  expect(world.entities['ENT-005']).toBeUndefined()
  expect(world.entities['ENT-006']).toMatchObject({ Name: 'Specimen', Velocity: [1, 0, 0], provenance: { origin: 'reconstructed' } })
  expect(world.entities['ENT-006'].Position[0]).toBeCloseTo(1.25)
  expect(world.entities['ENT-006'].Condition).toBeCloseTo(1 - 0.15 * ((100 / 120 - 0.3) / 0.7) ** 2)
  expect(world.stabilizationPaid[world.executor]).toBeCloseTo(0.05)
})
