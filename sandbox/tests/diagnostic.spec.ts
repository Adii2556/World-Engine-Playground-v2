import { expect, test } from '@playwright/test'
import { readdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

test('the offline first-person field runs a real paid WEP rock spell', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', error => errors.push(error.message))
  await page.route('**/*', route => {
    const url = new URL(route.request().url())
    return url.hostname === '127.0.0.1' ? route.continue() : route.abort()
  })
  await page.goto('/')
  await expect(page.locator('#status')).toHaveAttribute('data-result', 'pass')
  await expect(page.locator('canvas')).toBeVisible()
  const webgl = await page.locator('#scene canvas').evaluate((canvas: HTMLCanvasElement) => {
    const gl = canvas.getContext('webgl2')
    return gl?.getParameter(gl.VERSION)
  })
  expect(webgl).toContain('WebGL 2')
  await expect(page.locator('#body-count')).toContainText('objects')
  await page.locator('#open-editor').click()
  await expect(page.locator('#spell-panel')).toBeVisible()
  await page.getByRole('button', { name: 'Compile', exact: true }).click()
  await expect(page.locator('#editor-message')).toContainText('Compiled successfully')
  await page.getByRole('button', { name: 'Cast spell', exact: true }).click()
  await expect(page.locator('#cast-status')).toHaveAttribute('data-state', 'finished')
  await expect(page.locator('#log')).toContainText('Modify.Move')
  await expect(page.locator('#log')).toContainText('Modify.ApplyForce')
  await expect(page.locator('#log')).toContainText(/output: \(2(?:\.0+)?[,)]/)
  await expect.poll(() => page.locator('#energy-meter').evaluate(meter => (meter as HTMLProgressElement).value)).toBeLessThan(199)
  const fee = await page.locator('#cast-fee').textContent()
  expect(Number(fee?.match(/[\d.]+(?= ME)/)?.[0])).toBeGreaterThan(0)
  expect(errors).toEqual([])
  await page.screenshot({ path: 'test-results/sandbox-field-editor.png' })
})

test('prepared assets are served locally and have readable formats', async ({ page }) => {
  await page.goto('/')
  const names = readdirSync(fileURLToPath(new URL('../public/assets', import.meta.url)))
  expect(names).toHaveLength(20)
  const assets = await page.evaluate(async names => {
    const audio = new AudioContext()
    try {
      return await Promise.all(names.map(async name => {
        const response = await fetch(`./assets/${name}`)
        if (!response.ok) throw Error(`Missing ${name}`)
        const data = await response.arrayBuffer()
        if (name.endsWith('.png')) {
          const bitmap = await createImageBitmap(new Blob([data], { type: 'image/png' }))
          const dimensions = [bitmap.width, bitmap.height]
          bitmap.close()
          return { name, valid: dimensions.every(v => v > 0) }
        }
        if (name.endsWith('.wav')) {
          const decoded = await audio.decodeAudioData(data)
          return { name, valid: decoded.duration > 0 && decoded.numberOfChannels === 1 }
        }
        const view = new DataView(data)
        const jsonLength = view.getUint32(12, true)
        const gltf = JSON.parse(new TextDecoder().decode(data.slice(20, 20 + jsonLength)))
        return { name, valid: view.getUint32(0, true) === 0x46546c67 && view.getUint32(8, true) === data.byteLength && gltf.accessors[0].count === 42 }
      }))
    } finally {
      await audio.close()
    }
  }, names)
  expect(assets.filter(asset => !asset.valid)).toEqual([])
})
