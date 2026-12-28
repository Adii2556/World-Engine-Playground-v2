import { expect, test, type Page } from '@playwright/test'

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
