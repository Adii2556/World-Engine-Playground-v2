import { test, expect } from '@playwright/test'
const url = new URL('../../dist/index.html', import.meta.url).href
test('shows the same braking work and dissipated energy in the preview and completed cast', async ({ page }) => {
  await page.goto(url)
  await page.getByLabel('Spell source').fill('X=Create(Water,Mass=2,Velocity=Right*3)\nModify.ApplyForce(X,Left*2,3)')
  await page.getByRole('button', { name: 'Estimate spell cost' }).click()
  const preview = JSON.parse((await page.locator('.log.estimate pre').last().textContent())!)
  expect(preview).toMatchObject({ physicalJ: 10021, kineticRemovedJ: 9 })
  await page.getByRole('button', { name: 'Run', exact: true }).click()
  await expect(page.locator('#runtime-state')).toHaveText('Completed')
  const brake = JSON.parse((await page.locator('.log.operation pre').last().textContent())!)
  expect(brake).toMatchObject({ operation: 'Modify.ApplyForce', componentsJ: { momentumControl: 6 },
    impulseNs: 6, physicalJ: 6, kineticRemovedJ: 9, actual: preview.operations.at(-1).estimated })
  await page.locator('#energy-detail summary').click()
  await expect(page.locator('#energy-detail')).toContainText('Kinetic energy dissipated')
})
test('reconciles cooling work and released heat in the estimate and the live ledger', async ({ page }) => {
  await page.goto(url)
  await page.getByLabel('Spell source').fill('W=Create(Water,Mass=0.01,Temperature=-10)')
  await page.getByRole('button', { name: 'Estimate spell cost' }).click()
  const preview = JSON.parse((await page.locator('.log.estimate pre').last().textContent())!)
  expect(preview).toMatchObject({ physicalJ: 1200, heatRemovedJ: 4600 })
  await expect(page.locator('#entity-count')).toHaveText('4')
  await page.getByRole('button', { name: 'Run', exact: true }).click()
  await expect(page.locator('#runtime-state')).toHaveText('Completed')
  const details = JSON.parse((await page.locator('.log.operation pre').last().textContent())!)
  expect(details).toMatchObject({ physicalJ: preview.physicalJ, heatRemovedJ: preview.heatRemovedJ,
    componentsJ: { materialization: 50, thermal: 315, phaseChange: 835 } })
  await page.locator('#energy-detail summary').click()
  await expect(page.locator('#energy-detail')).toContainText('Heat released to surroundings')
})
test('uses the estimated materialization work and fee in the live operation log', async ({ page }) => {
  await page.goto(url)
  await page.getByLabel('Spell source').fill('W=Create(Water,Mass=2)')
  await page.getByRole('button', { name: 'Estimate spell cost' }).click()
  const estimate = JSON.parse((await page.locator('.log.estimate pre').last().textContent())!)
  const quoted = estimate.operations.find((entry: { operation: string }) => entry.operation === 'Create')
  expect(quoted).toMatchObject({ physicalJ: 10_000, supplyME: 2, estimated: 3.55 })
  await expect(page.locator('#entity-count')).toHaveText('4')
  await page.getByRole('button', { name: 'Run', exact: true }).click()
  await expect(page.locator('#runtime-state')).toHaveText('Completed')
  const actual = JSON.parse((await page.locator('.log.operation pre').last().textContent())!)
  expect(actual).toMatchObject({
    actual: quoted.estimated, componentsJ: quoted.componentsJ, remaining: quoted.remaining,
    efficiency: quoted.efficiency, breakdown: quoted.breakdown,
  })
  await expect(page.locator('#entity-count')).toHaveText('5')
})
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
