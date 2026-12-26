import { test, expect } from '@playwright/test'
const url = new URL('../../dist/index.html', import.meta.url).href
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
