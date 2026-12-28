import { expect, test } from '@playwright/test'

test('charges a saved temporal effect on the world clock and restores its normal rate on shortage', async ({ page }) => {
  await page.goto(new URL('../../dist/index.html', import.meta.url).href)
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  await button('Save').click()
  await page.evaluate(() => {
    const key = 'world-engine.workspace.v2', data = JSON.parse(localStorage.getItem(key)!)
    data.settings.cost.temporalRateJPerUnit = 5000
    data.settings.cost.spacetimeUpkeepPerSecond = 1
    data.world.rules = data.settings
    data.world.entities[data.world.executor].Energy.Replenishment = 0
    localStorage.setItem(key, JSON.stringify(data))
  })
  await page.reload()
  await page.getByLabel('Spell source').fill('Temporal.Freeze(Self)')
  await button('Run').click()
  await expect(page.locator('#runtime-state')).toHaveText('Completed')
  await button('Save').click()
  await page.evaluate(() => {
    const key = 'world-engine.workspace.v2', data = JSON.parse(localStorage.getItem(key)!)
    const p = data.world.entities[data.world.executor].Energy
    p.Current = p.VitalReserve + 0.15
    localStorage.setItem(key, JSON.stringify(data))
  })
  await page.reload()
  await button('Step clock').click()
  await button('Save').click()
  const savedWorld = () => page.evaluate(() => JSON.parse(localStorage.getItem('world-engine.workspace.v2')!).world)
  let world = await savedWorld()
  expect(world.entities[world.executor].TimeRate).toBe(0)
  expect(world.entities[world.executor].spacetime.time).toEqual({ supplier: world.executor, powerW: 5000 })
  expect(world.spacetimePaid[world.executor]).toBeCloseTo(0.1)
  await page.reload()
  await button('Step clock').click()
  await expect(page.locator('#logs')).toContainText('Spacetime time ended for ' + world.executor)
  await button('Save').click()
  world = await savedWorld()
  expect(world.entities[world.executor].TimeRate).toBe(1)
  expect(world.entities[world.executor].spacetime).toBeUndefined()
  expect(world.spacetimePaid[world.executor]).toBeCloseTo(0.15)
  expect(world.entities[world.executor].Energy.Current).toBeCloseTo(5)
})
