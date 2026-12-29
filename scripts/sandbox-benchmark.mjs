import { chromium } from '@playwright/test'
import { existsSync } from 'node:fs'
import { startSandboxServer } from './sandbox-server.mjs'

// Run after npm run sandbox:build. The isolated preview and browser are owned
// by this script; all gameplay happens through the real field controls.
const chrome = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE ?? [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
].find(existsSync)
const { server, url } = await startSandboxServer({ port: 4175, stdio: 'ignore' })
let browser
try {
  browser = await chromium.launch({ executablePath: chrome })
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 })
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  await page.route('**/*', route => new URL(route.request().url()).origin === url ? route.continue() : route.abort())
  const start = Date.now()
  await page.goto(url)
  await page.locator('#status[data-result=pass]').waitFor()
  const startupMs = Date.now() - start
  const hardware = await page.evaluate(() => {
    const gl = document.querySelector('canvas').getContext('webgl2')
    const debug = gl.getExtension('WEBGL_debug_renderer_info')
    return { renderer: debug ? gl.getParameter(debug.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER),
      logicalProcessors: navigator.hardwareConcurrency, browserMemoryGiB: navigator.deviceMemory, userAgent: navigator.userAgent }
  })
  await page.locator('#enter').click()
  await page.waitForFunction(() => document.pointerLockElement?.tagName === 'CANVAS')
  await page.keyboard.press('KeyM')

  async function measure(name, action) {
    await page.evaluate(() => {
      const sample = { intervals: [], started: performance.now(), frame: 0, heapStart: performance.memory?.usedJSHeapSize }
      let last = sample.started
      const tick = now => { sample.intervals.push(now - last); last = now; sample.frame = requestAnimationFrame(tick) }
      sample.frame = requestAnimationFrame(tick)
      window.sandboxBenchmark = sample
    })
    const initialSeconds = Number((await page.locator('#world-time').textContent()).split(' ')[0])
    await action()
    const samples = await page.evaluate(() => {
      const sample = window.sandboxBenchmark
      cancelAnimationFrame(sample.frame)
      return { intervals: sample.intervals.slice(1), elapsed: performance.now() - sample.started,
        heapStart: sample.heapStart, heapEnd: performance.memory?.usedJSHeapSize }
    })
    const sorted = samples.intervals.sort((a, b) => a - b)
    const percentile = p => Number(sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * p))].toFixed(2))
    return { name, elapsedSeconds: samples.elapsed / 1000, averageFps: sorted.length / (samples.elapsed / 1000),
      p50FrameMs: percentile(0.5), p95FrameMs: percentile(0.95), p99FrameMs: percentile(0.99),
      heapStartMiB: samples.heapStart / 1048576, heapEndMiB: samples.heapEnd / 1048576,
      simulationSeconds: Number((await page.locator('#world-time').textContent()).split(' ')[0]) - initialSeconds,
      bodies: await page.locator('#body-count').textContent() }
  }
  const walking = await measure('exploration', async () => {
    await page.keyboard.down('ShiftLeft')
    await page.keyboard.down('KeyW')
    await page.waitForTimeout(10000)
    await page.keyboard.press('Space')
    await page.waitForTimeout(10000)
    await page.keyboard.up('KeyW')
    await page.keyboard.down('KeyD')
    await page.waitForTimeout(10000)
    await page.keyboard.up('KeyD')
    await page.keyboard.up('ShiftLeft')
  })

  await page.keyboard.press('KeyE')
  await page.getByLabel('Spell source', { exact: true }).fill('P=Observe(Self.Position)+Forward*2+Up*2\nCreate(Ground, Mass=1, Position=P, Name="Benchmark stone")')
  await page.getByLabel('Spell name').fill('Benchmark creation')
  await page.getByRole('button', { name: 'Save & equip' }).click()
  await page.getByRole('button', { name: 'Return to field' }).click()
  await page.waitForFunction(() => document.pointerLockElement?.tagName === 'CANVAS')
  let finished = 0
  const casting = await measure('repeated creation and movement', async () => {
    for (let i = 0; i < 15; i++) {
      await page.keyboard.press('KeyF')
      await page.waitForTimeout(1000)
      if (await page.locator('#cast-status').getAttribute('data-state') === 'finished') finished++
      await page.keyboard.down('KeyW')
      await page.waitForTimeout(1000)
      await page.keyboard.up('KeyW')
    }
  })
  let stressFinished = 0
  const stressRejections = new Map()
  let unexpectedStressFailure = false
  const stress = await measure('dense supplied bodies and movement', async () => {
    for (let i = 0; i < 70; i++) {
      await page.keyboard.press('KeyF')
      await page.waitForTimeout(250)
      const state = await page.locator('#cast-status').getAttribute('data-state')
      if (state === 'finished') stressFinished++
      else {
        const reason = await page.locator('#cast-status').textContent()
        stressRejections.set(reason, (stressRejections.get(reason) ?? 0) + 1)
        if (state !== 'failed' || !/Usable energy exhausted|Executor output limit reached|active bodies/i.test(reason)) unexpectedStressFailure = true
      }
      await page.keyboard.down('KeyW')
      await page.waitForTimeout(250)
      await page.keyboard.up('KeyW')
    }
  })
  await page.keyboard.press('KeyE')
  await page.getByText('World & controls', { exact: true }).click()
  await page.getByRole('button', { name: 'Save world now' }).click()
  const save = await page.evaluate(() => {
    const raw = localStorage.getItem('wep-sandbox-world-v1')
    const snapshot = JSON.parse(raw)
    return { characters: raw.length, visitedChunks: snapshot.archive.visited.length,
      proceduralRecords: snapshot.archive.procedural.length, fullRecords: snapshot.archive.dormant.length,
      residentEntities: Object.keys(snapshot.world.entities).length, player: snapshot.world.entities[snapshot.world.executor].Position }
  })
  const finalEnergy = await page.locator('#energy-value').textContent()
  console.log(JSON.stringify({ startupMs, viewport: '1920×1080', hardware, walking, casting, stress, finished, stressFinished,
    stressRejections: Object.fromEntries(stressRejections), finalEnergy, save, errors }, null, 2))
  if (errors.length || finished !== 15 || unexpectedStressFailure || stressFinished + [...stressRejections.values()].reduce((a, b) => a + b, 0) !== 70) process.exitCode = 1
} finally {
  await browser?.close()
  server.kill()
}
