import { expect, test, type Page } from '@playwright/test'
import { readFile } from 'node:fs/promises'

async function launch(page: Page) {
  await page.goto('/')
  await expect(page.locator('#status')).toHaveAttribute('data-result', 'pass')
}

async function openEditor(page: Page) {
  await page.locator('#open-editor').click()
  await expect(page.locator('#spell-panel')).toBeVisible()
}

async function setSource(page: Page, source: string) {
  await page.getByLabel('Spell source', { exact: true }).fill(source)
}

test('compiler and host errors have source feedback, consume no ME, and saves are retained', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', error => errors.push(error.message))
  await launch(page)
  await openEditor(page)
  await setSource(page, 'Self = Observe.Detect().First')
  await page.getByRole('button', { name: 'Compile', exact: true }).click()
  await expect(page.locator('#cast-status')).toHaveAttribute('data-state', 'compile-error')
  await expect(page.locator('#editor-message')).toContainText('Line 1')
  await setSource(page, 'Spatial.Isolate(Self)')
  await page.getByRole('button', { name: 'Cast spell', exact: true }).click()
  await expect(page.locator('#cast-status')).toHaveAttribute('data-state', 'failed')
  await expect(page.locator('#cast-status')).toContainText('not supported')
  await expect(page.locator('#cast-fee')).toContainText('0.000 ME')
  await expect(page.locator('#energy-value')).toContainText('200.00 / 200 ME')

  await setSource(page, 'Print(Observe(Self.Position))')
  await page.getByLabel('Spell name').fill('Position check')
  await page.getByRole('button', { name: 'Save & equip' }).click()
  await expect(page.locator('#equipped-name')).toHaveText('Position check')
  await page.reload()
  await expect(page.locator('#status')).toHaveAttribute('data-result', 'pass')
  await expect(page.locator('#equipped-name')).toHaveText('Position check')
  await openEditor(page)
  await expect(page.getByLabel('Spell source', { exact: true })).toHaveText('Print(Observe(Self.Position))')
  expect(errors).toEqual([])
})

test('player input changes the physical position and direction and F casts equipped WEP code', async ({ page }) => {
  await launch(page)
  await openEditor(page)
  await setSource(page, 'Print(Observe(Self.Position))\nPrint(Observe(Self.Direction))')
  await page.getByLabel('Spell name').fill('Player readout')
  await page.getByRole('button', { name: 'Save & equip' }).click()
  await page.getByRole('button', { name: 'Return to field' }).click()
  await expect.poll(() => page.evaluate(() => document.pointerLockElement?.tagName)).toBe('CANVAS')

  await page.keyboard.down('KeyW')
  await page.waitForTimeout(650)
  await page.keyboard.up('KeyW')
  await page.mouse.move(650, 260)
  await page.keyboard.press('KeyF')
  await expect(page.locator('#cast-status')).toHaveAttribute('data-state', 'finished')
  await page.keyboard.press('KeyE')
  await expect(page.locator('#spell-panel')).toBeVisible()
  await expect.poll(() => page.evaluate(() => document.pointerLockElement === null)).toBe(true)
  const output = (await page.locator('#log').textContent())!.match(/output: \(([-\d., ]+)\)/g)!
  expect(output).toHaveLength(2)
  const position = output[0].match(/\(([^)]+)\)/)![1].split(',').map(Number)
  const direction = output[1].match(/\(([^)]+)\)/)![1].split(',').map(Number)
  expect(Math.hypot(position[0], position[1])).toBeGreaterThan(0.5)
  expect(Math.hypot(...direction)).toBeCloseTo(1, 3)
  await page.screenshot({ path: 'test-results/sandbox-player-readout.png' })
})

test('a running infinite spell can be interrupted and eventually aborts at its instruction budget', async ({ page }) => {
  await launch(page)
  await openEditor(page)
  await setSource(page, 'while true { x = 1 }')
  const button = page.getByRole('button', { name: 'Cast spell', exact: true })
  await button.click()
  await expect(page.getByRole('button', { name: 'Interrupt', exact: true })).toBeEnabled()
  await page.getByRole('button', { name: 'Interrupt', exact: true }).click()
  await expect(page.locator('#cast-status')).toHaveAttribute('data-state', 'interrupted')
  const time = Number((await page.locator('#world-time').textContent())!.split(' ')[0])
  await button.click()
  await expect(page.locator('#cast-status')).toHaveAttribute('data-state', 'failed', { timeout: 25_000 })
  await expect(page.locator('#cast-status')).toContainText('instruction budget')
  await expect(page.locator('#cast-fee')).toContainText('0.000 ME')
  const later = Number((await page.locator('#world-time').textContent())!.split(' ')[0])
  expect(later).toBeGreaterThan(time)
})

test('saved quick-cast slots survive reload, reject invalid code, and protect unsaved drafts', async ({ page }) => {
  await launch(page)
  await openEditor(page)
  const name = page.getByLabel('Spell name')
  const selection = page.locator('#spell-select')
  const slot1 = page.getByLabel('Quick cast slot 1')
  const slot2 = page.getByLabel('Quick cast slot 2')
  const castStatus = page.locator('#cast-status')

  await name.fill('Slot readout')
  await setSource(page, 'Print(314159)')
  await page.getByRole('button', { name: 'Save & equip' }).click()
  const validId = await selection.inputValue()
  await slot1.selectOption(validId)
  await page.getByRole('button', { name: 'New spell', exact: true }).click()
  await name.fill('Invalid slot')
  await setSource(page, 'Self = Observe.Detect().First')
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  const invalidId = await selection.inputValue()
  await slot2.selectOption(invalidId)
  await expect(page.locator('#equipped-name')).toHaveText('Slot readout')

  await name.fill('Unsaved rename')
  page.once('dialog', dialog => dialog.dismiss())
  await selection.selectOption(validId)
  await expect(selection).toHaveValue(invalidId)
  await expect(name).toHaveValue('Unsaved rename')
  page.once('dialog', dialog => dialog.accept())
  await selection.selectOption(validId)
  await expect(name).toHaveValue('Slot readout')
  await name.press('1')
  await expect(castStatus).toHaveAttribute('data-state', 'idle')
  await name.fill('Slot readout')

  await page.reload()
  await expect(page.locator('#status')).toHaveAttribute('data-result', 'pass')
  await openEditor(page)
  await expect(slot1).toHaveValue(validId)
  await expect(slot2).toHaveValue(invalidId)
  await page.getByRole('button', { name: 'Return to field' }).click()
  await expect.poll(() => page.evaluate(() => document.pointerLockElement?.tagName)).toBe('CANVAS')

  await page.keyboard.press('Digit3')
  await expect(castStatus).toHaveText('No spell assigned.')
  await expect(castStatus).toBeVisible()
  await page.keyboard.press('Digit2')
  await expect(castStatus).toHaveAttribute('data-state', 'compile-error')
  await expect(castStatus).toContainText('Line 1')
  await page.keyboard.press('Digit1')
  await expect(castStatus).toHaveAttribute('data-state', 'finished')
  await expect(page.locator('#log')).toContainText('314159')

  await page.keyboard.press('KeyE')
  await expect(selection).toHaveValue(validId)
  page.once('dialog', dialog => dialog.accept())
  await page.getByRole('button', { name: 'Delete', exact: true }).click()
  await expect(slot1).toHaveValue('')
  await expect(slot2).toHaveValue(invalidId)
  await expect(page.locator('#equipped-name')).toHaveText('Lift & push')
})

test('saves committed effects during an active cast and reloads without replaying instructions', async ({ page }) => {
  await launch(page)
  await openEditor(page)
  await page.getByText('World & controls', { exact: true }).click()
  await setSource(page, 'T=Create(Ground, Mass=1, Name="Saved mid-cast", Position=(4,3,2))\nwhile true { n=1 }')
  // Save from the running frame that first publishes the committed operation.
  await page.evaluate(() => {
    const log = document.querySelector('#log')!
    const observer = new MutationObserver(() => {
      if (!log.textContent?.includes('Create') || document.querySelector('#cast-status')?.getAttribute('data-state') !== 'running') return
      observer.disconnect()
      document.querySelector<HTMLButtonElement>('#save-world')!.click()
    })
    observer.observe(log, { childList: true, subtree: true })
  })
  await page.getByRole('button', { name: 'Cast spell', exact: true }).click()
  await expect(page.locator('#world-save-state')).toHaveText('Saved locally')
  await page.reload()
  await expect(page.locator('#status')).toHaveAttribute('data-result', 'pass')
  await expect(page.locator('#cast-status')).toHaveAttribute('data-state', 'idle')
  await openEditor(page)
  await setSource(page, 'Print(Count(Observe.Search(Name="Saved mid-cast")))')
  await page.getByRole('button', { name: 'Cast spell', exact: true }).click()
  await expect(page.locator('#cast-status')).toHaveAttribute('data-state', 'finished')
  await expect(page.locator('#log')).toContainText('output: 1')
})

test('retains corrupt world data until the player explicitly replaces it', async ({ page }) => {
  await page.addInitScript(() => {
    if (!sessionStorage.getItem('corrupt-fixture')) {
      localStorage.setItem('wep-sandbox-world-v1', '{unreadable')
      sessionStorage.setItem('corrupt-fixture', 'yes')
    }
  })
  await launch(page)
  await expect(page.locator('#world-save-state')).toHaveText('Previous save unavailable')
  await openEditor(page)
  await page.getByText('World & controls', { exact: true }).click()
  await expect(page.getByRole('button', { name: 'Download previous save' })).toBeVisible()
  page.once('dialog', dialog => dialog.dismiss())
  await page.getByRole('button', { name: 'Save world now' }).click()
  expect(await page.evaluate(() => localStorage.getItem('wep-sandbox-world-v1'))).toBe('{unreadable')
  page.once('dialog', dialog => dialog.accept())
  await page.getByRole('button', { name: 'Save world now' }).click()
  await expect(page.locator('#world-save-state')).toHaveText('Saved locally')
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('wep-sandbox-world-v1')!).version)).toBe(2)
  await expect(page.getByRole('button', { name: 'Download previous save' })).toBeHidden()
  await page.evaluate(() => {
    const original = Storage.prototype.setItem
    Storage.prototype.setItem = function (key, value) {
      if (key === 'wep-sandbox-world-v1') throw new DOMException('Quota exceeded', 'QuotaExceededError')
      return original.call(this, key, value)
    }
    window.addEventListener('restore-test-storage', () => { Storage.prototype.setItem = original }, { once: true })
  })
  const before = await page.evaluate(() => localStorage.getItem('wep-sandbox-world-v1'))
  await page.getByRole('button', { name: 'Save world now' }).click()
  await expect(page.locator('#world-save-state')).toContainText('Save failed')
  expect(await page.evaluate(() => localStorage.getItem('wep-sandbox-world-v1'))).toBe(before)
  await page.evaluate(() => window.dispatchEvent(new Event('restore-test-storage')))
  await page.getByRole('button', { name: 'Save world now' }).click()
  await expect(page.locator('#world-save-state')).toHaveText('Saved locally')
})

test('imports and exports a desktop WEP spell and round-trips a world through reset', async ({ page }) => {
  await launch(page)
  await openEditor(page)
  const source = 'Create(Air, Mass=0.1, Name="Imported effect", Position=(4,4,3))'
  const input = page.locator('section[aria-label="Spell management"] input[type=file]')
  await input.setInputFiles({ name: 'wep-example.json', mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify({ version: 2, kind: 'spell', id: 'desktop-example', name: 'Imported example', source })) })
  await expect(page.getByLabel('Spell name')).toHaveValue('Imported example')
  await expect(page.getByLabel('Spell source', { exact: true })).toHaveText(source)
  const [spellFile] = await Promise.all([
    page.waitForEvent('download'), page.getByRole('button', { name: 'Export spell' }).click(),
  ])
  expect(JSON.parse(await readFile((await spellFile.path())!, 'utf8'))).toMatchObject({ version: 2, kind: 'spell', name: 'Imported example', source })
  await page.getByRole('button', { name: 'Equip saved spell' }).click()
  await page.getByRole('button', { name: 'Cast spell', exact: true }).click()
  await expect(page.locator('#cast-status')).toHaveAttribute('data-state', 'finished')
  await page.getByText('World & controls', { exact: true }).click()
  const [worldFile] = await Promise.all([
    page.waitForEvent('download'), page.getByRole('button', { name: 'Download world', exact: true }).click(),
  ])
  const raw = await readFile((await worldFile.path())!)
  const snapshot = JSON.parse(raw.toString())
  expect(Object.values(snapshot.world.entities).some((e: any) => e.Name === 'Imported effect')).toBe(true)
  page.once('dialog', dialog => dialog.accept())
  await Promise.all([page.waitForEvent('load'), page.getByRole('button', { name: 'Reset world' }).click()])
  await expect(page.locator('#status')).toHaveAttribute('data-result', 'pass')
  await expect(page.locator('#equipped-name')).toHaveText('Imported example')
  await openEditor(page)
  await page.getByText('World & controls', { exact: true }).click()
  page.once('dialog', dialog => dialog.accept())
  await Promise.all([page.waitForEvent('load'), page.locator('#world-file').setInputFiles({ name: 'world.json', mimeType: 'application/json', buffer: raw })])
  await expect(page.locator('#status')).toHaveAttribute('data-result', 'pass')
  await openEditor(page)
  await setSource(page, 'Print(Count(Observe.Search(Name="Imported effect")))')
  await page.getByRole('button', { name: 'Cast spell', exact: true }).click()
  await expect(page.locator('#cast-status')).toHaveAttribute('data-state', 'finished')
  await expect(page.locator('#log')).toContainText('output: 1')
})
