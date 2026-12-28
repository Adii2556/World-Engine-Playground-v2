import { expect, test } from '@playwright/test'

test('compares identical structural loads and restores the surviving specimen’s condition', async ({ page }) => {
  await page.goto(new URL('../../dist/index.html', import.meta.url).href)
  await page.getByLabel('Spell source').fill(`stock=Observe.Detect(Name="Ground sample").First
t=Create(Ground,Name="Temporary",Geometry=Cube(0.01))
p=Create(Ground,Name="Permanent",Geometry=Cube(0.01),RawMaterials=[stock])
Modify.ApplyLoad(t,85,"Tension")
Modify.ApplyLoad(p,85,"Tension")`)
  await page.getByRole('button', { name: 'Run', exact: true }).click()
  await expect(page.locator('#runtime-state')).toHaveText('Completed')
  const entries = (await page.locator('.log.operation pre').allTextContents()).map(text => JSON.parse(text))
  const loads = entries.filter(entry => entry.operation === 'Modify.ApplyLoad').map(entry => entry.structuralLoad)
  expect(loads).toHaveLength(2)
  expect(loads[0]).toMatchObject({ forceN: 85, breakingForceN: 77.5, conditionAfter: 0 })
  expect(loads[1]).toMatchObject({ forceN: 85, breakingForceN: 100 })
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await page.reload()
  const selected = page.getByLabel('Selected entity')
  await expect(selected.getByRole('option', { name: 'Temporary', exact: true })).toHaveCount(0)
  await selected.selectOption({ label: 'Permanent' })
  const condition = page.locator('#inspector .kv').filter({ hasText: 'Condition' })
  await expect(condition).toContainText('90.7')
})
