import { expect, test } from '@playwright/test'
import { readFile } from 'node:fs/promises'

const url = new URL('../../dist/index.html', import.meta.url).href

test('configures physical pricing, displays estimate and live components, and inspects supplied effects', async ({ page }) => {
  await page.goto(url)
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  await button('Laboratory settings').click()
  await page.getByText('Spatial and temporal energy', { exact: true }).click()
  await page.getByLabel('Spatial scale (J/doubling)').fill('5000')
  await page.getByLabel('Spacetime upkeep fraction (1/s)').fill('0.5')
  await page.getByText('Material energy and structural condition', { exact: true }).click()
  await page.getByLabel('Material to configure').selectOption('Water')
  await page.getByLabel('Materialization (J/kg)').fill('10000')
  await page.getByLabel('Stabilization (W/kg)').fill('5000')
  await page.getByLabel('Material to configure').selectOption('Ground')
  await page.getByLabel('Damage coefficient', { exact: true }).fill('0.2')
  const area = page.getByLabel('Laboratory configuration')
  const draft = JSON.parse(await area.inputValue())
  expect(draft.materials.Water).toMatchObject({ MaterializationJPerKg: 10000, StabilizationWPerKg: 5000 })
  expect(draft.materials.Ground.DamageCoefficient).toBe(0.2)
  draft.cost.temporalRateJPerUnit = 777
  await area.fill(JSON.stringify(draft))
  await expect(page.getByLabel('Local time rate (J/unit)')).toHaveValue('777')
  await button('Apply settings').click()
  await page.getByLabel('Spell source').fill('X=Create(Water,Name="Supplied sample",Mass=1,Position=(0,0,0))\nModify(X.Condition,0.7)\nSpatial.Expand(X,2)')
  await button('Estimate spell cost').click()
  const estimate = page.locator('#estimate-detail')
  await expect(estimate).toContainText('Materialization10,000 J')
  await expect(estimate).toContainText('Spatial work5,000 J')
  await expect(estimate).toContainText('Physical work15,000 J')
  await expect(page.locator('#entity-count')).toHaveText('4')
  await button('Run').click()
  await expect(page.locator('#runtime-state')).toHaveText('Completed')
  await page.locator('#energy-detail summary').click()
  const live = page.locator('#energy-detail')
  await expect(live).toContainText('Materialization10,000 J')
  await expect(live).toContainText('Spatial work5,000 J')
  await expect(live).toContainText('Physical work15,000 J')
  await expect(live).toContainText('Physical work equivalent3 ME')
  await page.getByLabel('Selected entity').selectOption('ENT-005')
  await expect(page.getByRole('meter', { name: 'Condition' })).toHaveAttribute('aria-valuenow', '70')
  await expect(page.locator('.inspect-body')).toContainText('70%')
  await button('Upkeep').click()
  const entries = page.locator('.inspect-body .upkeep-entry')
  const matter = entries.filter({ hasText: 'Matter stabilization' })
  await expect(matter).toContainText('Magician · ENT-001')
  await expect(matter).toContainText('5,000 W')
  await expect(matter).toContainText('1 ME/s')
  const space = entries.filter({ hasText: 'Spatial scale' })
  await expect(space).toContainText('2,500 W')
  await expect(space).toContainText('0.5 ME/s')
  await expect(page.locator('.energy-card')).toContainText('Requested upkeep1.5 ME/s')
  await button('Step clock').click()
  await expect(page.locator('.energy-card')).toContainText('Stabilization supplied0.1 ME')
  await expect(page.locator('.energy-card')).toContainText('Spacetime supply paid0.05 ME')
  await button('Save').click()
  await page.reload()
  await button('Upkeep').click()
  await expect(page.locator('.inspect-body')).toContainText('Supplied sample · ENT-005')
  await expect(page.locator('.energy-card')).toContainText('Spacetime supply paid0.05 ME')
  await button('Manage scenarios').click()
  const download = page.waitForEvent('download')
  await button('Export current').click()
  const data = JSON.parse(await readFile((await (await download).path())!, 'utf8'))
  expect(data.world.entities['ENT-005']).toMatchObject({ provenance: { origin: 'temporary', supplier: 'ENT-001' },
    Condition: 0.7, spacetime: { scale: { supplier: 'ENT-001', powerW: 2500 } } })
  expect(data.world.spacetimePaid['ENT-001']).toBeCloseTo(0.05)
  data.world.name = 'Supplied round trip'
  const chooser = page.waitForEvent('filechooser')
  await button('Import scenario').click()
  await (await chooser).setFiles({ name: 'supplied.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(data)) })
  await button('Supplied round trip Saved scenario').click()
  await button('Step clock').click()
  await expect(page.locator('.energy-card')).toContainText('Stabilization supplied0.2 ME')
  await expect(page.locator('.energy-card')).toContainText('Spacetime supply paid0.1 ME')
})

test('imports old v2 scenarios, restores the migrated baseline and exports the same protected state and rules', async ({ page }) => {
  await page.goto(url)
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  await button('Laboratory settings').click()
  const config = page.getByLabel('Laboratory configuration')
  const settings = JSON.parse(await config.inputValue())
  settings.cost.spatialIsolationJ = 0
  settings.materials.Water.StabilizationWPerKg = 0
  await config.fill(JSON.stringify(settings))
  await button('Apply settings').click()
  await button('Manage scenarios').click()
  const firstDownload = page.waitForEvent('download')
  await button('Export current').click()
  const old = JSON.parse(await readFile((await (await firstDownload).path())!, 'utf8'))
  old.world.name = 'Legacy v2 research'
  delete old.world.rules
  delete old.world.geometryVersion
  delete old.world.provenanceVersion
  for (const e of Object.values(old.world.entities) as any[]) delete e.provenance
  const water = old.world.entities['ENT-003']
  water.Mass = 2
  water.Geometry.dims.Radius = 0.5
  water.Condition = 0.65
  old.world.entities['ENT-001'].Energy.Current = 50
  old.world.time = 3
  old.world.meters = { 'ENT-001': { time: 3, input: 1, output: 2 } }
  old.world.links = [{ a: 'ENT-002', b: 'ENT-004' }]
  const chooser = page.waitForEvent('filechooser')
  await button('Import scenario').click()
  await (await chooser).setFiles({ name: 'legacy.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(old)) })
  await button('Legacy v2 research Saved scenario').click()
  await page.getByLabel('Selected entity').selectOption('ENT-003')
  await expect(page.locator('.inspect-body')).toContainText('legacy')
  await expect(page.locator('.inspect-body')).toContainText('65%')
  await button('Save').click()
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Legacy v2 research' })).toBeVisible()
  await button('Laboratory settings').click()
  const changed = JSON.parse(await config.inputValue())
  expect(changed.cost.spatialIsolationJ).toBe(0)
  expect(changed.materials.Water.StabilizationWPerKg).toBe(0)
  changed.cost.spatialIsolationJ = 2000
  await config.fill(JSON.stringify(changed))
  await button('Apply settings').click()
  await page.getByLabel('Spell source').fill('Spatial.Isolate(Self)')
  await button('Run').click()
  await expect(page.locator('#runtime-state')).toHaveText('Completed')
  await button('Reset').click()
  await button('Manage scenarios').click()
  const download = page.waitForEvent('download')
  await button('Export current').click()
  const exported = JSON.parse(await readFile((await (await download).path())!, 'utf8')).world
  expect(exported).toMatchObject({ version: 2, geometryVersion: 1, provenanceVersion: 1, time: 3,
    links: [{ a: 'ENT-002', b: 'ENT-004' }], meters: { 'ENT-001': { time: 3, input: 1, output: 2 } } })
  expect(exported.entities['ENT-001']).toMatchObject({ Energy: { Current: 50 }, isolated: false, provenance: { origin: 'legacy' } })
  expect(exported.entities['ENT-003']).toMatchObject({ Mass: 2, Condition: 0.65, provenance: { origin: 'legacy' } })
  expect(1000 * 4 / 3 * Math.PI * exported.entities['ENT-003'].Geometry.dims.Radius ** 3).toBeCloseTo(2, 12)
  expect(exported.rules.cost.spatialIsolationJ).toBe(0)
  expect(exported.rules.materials.Water.StabilizationWPerKg).toBe(0)
  expect(exported.spacetimePaid).toBeUndefined()
  await button('Close').click()
  await button('Editor options').click()
  const bpPicker = page.waitForEvent('filechooser')
  await button('Import blueprint').click()
  const legacyBlueprint = { version: 2, kind: 'blueprint', name: 'Legacy water',
    data: { ...water, Energy: { Current: 999, Maximum: 999 }, spacetime: { time: { supplier: 'ENT-001', powerW: 5 } } } }
  await (await bpPicker).setFiles({ name: 'legacy-blueprint.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(legacyBlueprint)) })
  await expect(page.locator('dialog')).not.toBeVisible()
  await page.getByLabel('Spell source').fill('Create(Observe.Blueprint("Legacy water"),Name="Migrated copy")')
  await button('Run').click()
  await expect(page.locator('#runtime-state')).toHaveText('Completed')
  await button('Save').click()
  await page.reload()
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('world-engine.workspace.v2')!).world)
  expect(saved.blueprints['Legacy water']).not.toHaveProperty('Energy')
  expect(saved.blueprints['Legacy water']).not.toHaveProperty('spacetime')
  expect(saved.entities['ENT-005']).toMatchObject({ Name: 'Migrated copy', Mass: 2, Condition: 0.65,
    provenance: { origin: 'temporary', supplier: 'ENT-001' } })
  expect(saved.entities['ENT-005'].Energy).toBeUndefined()
  expect(saved.entities['ENT-005'].spacetime).toBeUndefined()
})
