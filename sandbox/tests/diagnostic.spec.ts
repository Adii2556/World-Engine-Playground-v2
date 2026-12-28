import { expect, test } from '@playwright/test'
import { readdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

test('production build renders WebGL, settles a rigid body and executes WEP offline', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', error => errors.push(error.message))
  await page.route('**/*', route => {
    const url = new URL(route.request().url())
    return url.hostname === '127.0.0.1' ? route.continue() : route.abort()
  })
  await page.goto('/')
  await expect(page.locator('#status')).toHaveAttribute('data-result', 'pass')
  await expect(page.locator('canvas')).toBeVisible()
  const details = JSON.parse((await page.locator('#details').textContent())!)
  expect(details.webgl).toContain('WebGL 2')
  expect(details.drawCalls).toBeGreaterThanOrEqual(2)
  expect(details.settledHeight).toBeCloseTo(0.5, 1)
  expect(details.magicEnergySpent).toBeGreaterThan(0)
  expect(errors).toEqual([])
  console.log(JSON.stringify(details))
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
