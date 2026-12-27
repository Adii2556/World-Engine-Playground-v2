import { expect, test } from '@playwright/test'

const url = new URL('../../dist/index.html', import.meta.url).href

test('retains the supplier of a calibrated Wood creation after saving and reloading', async ({ page }) => {
  await page.goto(url)
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  await button('Sandbox property editing').click()
  await button('Add sandbox entity').click()
  await page.getByLabel('Material', { exact: true }).selectOption('Wood')
  await page.getByLabel('Entity name').fill('Timber')
  await button('Add entity').click()
  await page.getByLabel('Spell source').fill('Observe.Identify(Observe.Detect(Name="Timber").First)\nCreate(Observe.Material("Wood"),Geometry=Cuboid(1,0.04,0.02))')
  await button('Run').click()
  await expect(page.locator('#runtime-state')).toHaveText('Completed')
  const create = JSON.parse((await page.locator('.log.operation pre').last().textContent())!)
  expect(create.supplyME).toBeCloseTo(10, 10)
  expect(create.actual).toBeCloseTo(11.6, 10)
  await button('Save').click()
  await page.reload()
  await page.getByLabel('Selected entity').selectOption({ label: 'Wood' })
  await expect(page.locator('#inspector .kv').filter({ hasText: 'Material origin' })).toContainText('temporary')
  await expect(page.locator('#inspector .kv').filter({ hasText: 'Responsible supplier' })).toContainText('ENT-001')
})

test('reloads legacy registry settings for the workspace, reset baseline and scenario library', async ({ page }) => {
  await page.goto(url)
  const save = page.getByRole('button', { name: 'Save', exact: true })
  await save.click()
  await page.evaluate(() => {
    const key = 'world-engine.workspace.v2'
    const workspace = JSON.parse(localStorage.getItem(key)!)
    const rules = workspace.settings
    delete rules.materialRegistryVersion
    delete rules.materials.Iron
    delete rules.materials.Wood
    rules.materials.Water = { kind: 'matter', Mass: 7, Density: 990, Temperature: 25, shape: 'Sphere' }
    rules.materials.Clay = { ...rules.materials.Water, Mass: 4 }
    workspace.world.rules = rules
    workspace.baseline.rules = rules
    workspace.scenarios = [{ ...workspace.world, name: 'Legacy clay sample' }]
    localStorage.setItem(key, JSON.stringify(workspace))
  })
  await page.reload()
  await save.click()
  const data = await page.evaluate(() => JSON.parse(localStorage.getItem('world-engine.workspace.v2')!))
  expect(data.scenarios[0].name).toBe('Legacy clay sample')
  for (const rules of [data.settings, data.world.rules, data.baseline.rules, data.scenarios[0].rules]) {
    expect(rules.materialRegistryVersion).toBe(2)
    expect(rules.materials.Water).toMatchObject({ Mass: 7, Density: 990, Temperature: 25, State: 'liquid' })
    expect(rules.materials.Clay.Mass).toBe(4)
    expect(rules.materials.Iron.State).toBe('solid')
    expect(rules.materials.Wood.State).toBe('solid')
  }
  expect(data.world.discoveries ?? []).toEqual([])
})

test('creates and discovers a material, applies laws and restores discovery on reload', async ({ page }) => {
  await page.goto(url)
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  await button('Laboratory settings').click()
  await page.getByLabel('Tier II minimum score').fill('15')
  await page.getByLabel('Tier III minimum score').fill('14')
  await button('Apply settings').click()
  await expect(page.getByRole('alert')).toContainText('Advanced threshold')
  await page.getByLabel('Tier III minimum score').fill('40')
  await button('Apply settings').click()
  await button('Sandbox property editing').click()
  await button('Add sandbox entity').click()
  await page.getByLabel('Material', {exact:true}).selectOption('Basalt')
  await page.getByLabel('Entity name').fill('Core sample')
  await button('Add entity').click()
  await button('Material registry').click()
  await expect(page.locator('.modal-body .kv').filter({hasText:'Basalt'})).toContainText('Undiscovered')
  await button('Close').click()
  await page.getByLabel('Spell source').fill('Observe.Scan(Observe.Detect(Name="Core sample")[0])\nCreate(Observe.Material("Basalt"))')
  await button('Run').click()
  await expect(page.locator('#runtime-state')).toHaveText('Completed')
  await expect(page.locator('#entity-count')).toHaveText('6')
  await expect(page.locator('#logs .source-line').last()).toHaveText('L2')
  await page.locator('#energy-detail summary').click()
  await expect(page.locator('#energy-detail')).toContainText('quantity')
  await button('Save').click()
  await page.reload()
  await button('Material registry').click()
  await expect(page.locator('.modal-body .kv').filter({hasText:'Basalt'})).toContainText('Known')
  await button('Close').click()
  await button('Laboratory settings').click()
  await expect(page.getByLabel('Tier II minimum score')).toHaveValue('15')
})

test('runs overlapping casts with distinct executors and controls the focused process', async ({ page }) => {
  await page.goto(url)
  const button = (name: string) => page.getByRole('button', {name,exact:true})
  await page.getByLabel('Spell source').fill('while true { Print(1) }')
  await button('Run').click()
  await page.getByLabel('Spell source').fill('Print(Observe(Self.Identity))')
  await button('Spell processes').click()
  await page.getByLabel('Cast executor').selectOption('ENT-002')
  await button('Start another cast').click()
  await expect(page.locator('#runtime-state')).toHaveText('Completed')
  await expect(page.locator('.log.output').filter({hasText:'ENT-002'})).toContainText('#2')
  await button('Pause').click()
  await button('Spell processes').click()
  await page.locator('[data-focus="1"]').click()
  await expect(page.locator('#runtime-state')).toHaveText('Paused')
  await button('Step').click()
  await button('Stop').click()
  await expect(page.locator('#runtime-state')).toHaveText('Interrupted')
  await button('Reset').click()
  await button('Spell processes').click()
  await expect(page.locator('#process-list')).toContainText('No casts')
})

test('shows partial status, the failing line and the retained entity', async ({page}) => {
  await page.goto(url)
  await page.getByLabel('Spell source').fill('Create(Air)\nCreate(Ground,Mass=100000)')
  await page.getByRole('button',{name:'Run',exact:true}).click()
  await expect(page.locator('#runtime-state')).toHaveText('Partial')
  await expect(page.locator('.log.error')).toContainText('L2')
  await expect(page.locator('.log.error')).toContainText('reserve')
  await expect(page.locator('#entity-count')).toHaveText('5')
})

test('draws sampled movement separately from the velocity guide and clears trails on reset', async ({page}) => {
  await page.goto(url)
  const button = (name: string) => page.getByRole('button',{name,exact:true})
  const pixels = () => page.locator('canvas').evaluate(canvas => (canvas as HTMLCanvasElement).toDataURL())
  await page.getByLabel('Spell source').fill('Modify.Move(Observe.Detect(Identity="ENT-003").First,(0,7,0))')
  await button('Run').click()
  await expect(page.locator('#runtime-state')).toHaveText('Completed')
  // Count water trail strokes at the drawing boundary. Browser canvas readback
  // can change antialiasing after the first few reads.
  await page.evaluate(() => {
    const context = document.querySelector('canvas')!.getContext('2d')!
    const original = context.stroke.bind(context)
    // Canvas color serialization varies across browsers.
    context.strokeStyle = '#69c8ff88'
    const trailColor = context.strokeStyle
    context.stroke = () => {
      if (context.strokeStyle === trailColor)
        context.canvas.dataset.waterTrails = String(Number(context.canvas.dataset.waterTrails || 0) + 1)
      original()
    }
  })
  const trail = await pixels()
  await button('Toggle movement trails').click()
  expect((await pixels()) === trail).toBe(false)
  await button('Toggle movement trails').click()
  await expect(page.locator('canvas')).toHaveAttribute('data-water-trails', '1')
  await button('Reset').click()
  const count = await page.locator('canvas').getAttribute('data-water-trails')
  await button('Toggle movement trails').click()
  await button('Toggle movement trails').click()
  expect(await page.locator('canvas').getAttribute('data-water-trails')).toBe(count)
})
