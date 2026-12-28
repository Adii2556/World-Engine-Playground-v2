import { existsSync } from 'node:fs'
import { writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { platform, arch, cpus } from 'node:os'
import { chromium } from '@playwright/test'
import { compile } from '../src/language/compiler'
import { parse } from '../src/language/parser'
import { Machine } from '../src/engine/runtime'
import { scenario, spells } from '../src/scenarios/library'
import { referenceSwords } from '../src/world/materials'
import { advance } from '../src/world/simulation'
import { joulesToME } from '../src/world/units'
function stats(samples: number[]) {
  samples.sort((a, b) => a - b)
  return {
    samples: samples.length,
    medianMs: samples[Math.floor(samples.length * 0.5)],
    p95Ms: samples[Math.floor(samples.length * 0.95)],
  }
}
function measure(fn: () => void, iterations: number, batch = 10) {
  for (let i = 0; i < 20; i++) fn()
  const samples = []
  for (let i = 0; i < iterations; i++) {
    const t = performance.now()
    for (let j = 0; j < batch; j++) fn()
    samples.push((performance.now() - t) / batch)
  }
  return stats(samples)
}
// Re-run M0's reference spell cases alongside the calibrated material and load
// experiments, separately from the timing workloads.
function balanceReferences() {
  const fireSources = [
    'F=Create(Fire,Radius=0.2)\nModify(F.Velocity,Forward*20)',
    'Create(Fire,Radius=0.2,Velocity=Forward*20)',
    'Create(Fire,Radius=2,Velocity=Forward*200)',
    'Create(Fire,Radius=0.2,Temperature=600,Velocity=Forward*20)',
    'Create(Fire,Radius=0.2,Temperature=20000000000,Velocity=Forward*20)',
  ]
  const fire = fireSources.map(source => {
    const w = scenario(), vm = new Machine(compile(source), w).run()
    return { source, state: vm.state, reason: vm.reason, feeME: vm.spent, workJ: vm.consumption.componentsJ }
  })
  const materials = Object.entries(referenceSwords).map(([name, reference]) => {
    const w = scenario()
    w.discoveries = [name]
    w.entities[w.executor].Energy!.Replenishment = 0
    const { Length, Width, Height } = reference.geometry.dims
    const source = `Create(Observe.Material("${name}"),Geometry=Cuboid(${Length},${Width},${Height}))`
    const vm = new Machine(compile(source), w).run()
    if (vm.state !== 'finished') throw Error(name + ' reference failed: ' + vm.reason)
    const create = vm.logs.find(l => l.details?.operation === 'Create')!.details!
    const losses = advance(w, 1)
    if (losses.length) throw Error(name + ' reference lost stabilization.')
    return { name, massKg: reference.massKg, materializationME: joulesToME(create.componentsJ.materialization),
      createFeeME: create.actual, totalCastME: vm.spent, upkeepMEPerSecond: w.stabilizationPaid?.[w.executor] ?? 0 }
  })
  const loads = [100, 10000, 1000000, 10000000].map(forceN => {
    const w = scenario()
    const vm = new Machine(compile(`G=Observe.Detect(Identity="ENT-004").First\nModify.ApplyLoad(G,${forceN},"Compression")`), w).run()
    const load = vm.logs.find(l => l.details?.operation === 'Modify.ApplyLoad')!.details!
    return { forceN, state: vm.state, setupRequiredME: load.required, setupPaidME: load.actual, workJ: load.componentsJ.structural }
  })
  return { fire, materials, loads }
}
async function main() {
  const src = spells[0].source,
    program = compile(src),
    world = scenario()
  const parser = measure(() => {
      parse(src)
    }, 150),
    compiler = measure(() => {
      compile(src)
    }, 150)
  const interpreter = measure(() => {
    const vm = new Machine(program, structuredClone(world)).run()
    if (vm.state !== 'finished') throw Error(vm.reason)
  }, 150)
  const survey = compile(spells.find(s => s.id === 'survey_masses')!.source)
  const concurrentSurvey = measure(() => {
    const w = structuredClone(world)
    const casts = Array.from({ length: 4 }, () => new Machine(survey, w))
    while (casts.some(c => c.active)) for (const cast of casts) cast.step()
    for (const cast of casts) if (cast.state !== 'finished') throw Error(cast.reason)
  }, 100, 3)
  const executablePath =
    process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE ??
    [
      'C:/Program Files/Google/Chrome/Application/chrome.exe',
      'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    ].find(existsSync)
  const browser = await chromium.launch({ executablePath })
  try {
    const page = await browser.newPage({
      viewport: { width: 1440, height: 900 },
      deviceScaleFactor: 1,
    })
    await page.goto(pathToFileURL(resolve('dist/index.html')).href)
    await page.getByRole('button', { name: 'Save', exact: true }).click()
    const viewport = []
    for (const count of [4, 64]) {
      if (count > 4) {
        await page.evaluate((n) => {
          const key = 'world-engine.workspace.v2',
            s = JSON.parse(localStorage.getItem(key)!)
          for (let i = 4; i < n; i++) {
            const e = structuredClone(s.world.entities['ENT-003']),
              id = 'ENT-' + String(i + 1).padStart(3, '0')
            Object.assign(e, {
              Identity: id,
              Name: 'Sample ' + i,
              Position: [(i % 8) - 4, Math.floor(i / 8) - 4, 0],
            })
            s.world.entities[id] = e
          }
          s.world.next = n + 1
          localStorage.setItem(key, JSON.stringify(s))
        }, count)
        await page.reload()
      }
      const samples = await page.evaluate(() => {
        const c = document.querySelector('canvas')!,
          ctx = c.getContext('2d')!,
          b = document.querySelector<HTMLButtonElement>('[data-act="grid"]')!,
          times: number[] = []
        for (let i = 0; i < 65; i++) {
          const t = performance.now()
          b.click()
          ctx.getImageData(0, 0, 1, 1)
          if (i >= 5) times.push(performance.now() - t)
        }
        return times
      })
      viewport.push({ entities: count, ...stats(samples) })
    }
    const result = {
      date: new Date().toISOString(),
      platform: platform() + ' ' + arch(),
      cpu: cpus()[0]?.model,
      node: process.version,
      browser: browser.version(),
      parser,
      compiler,
      interpreter,
      concurrentSurvey,
      viewport,
      balance: balanceReferences(),
    }
    await writeFile(
      'docs/benchmark.json',
      JSON.stringify(result, null, 2) + '\n',
    )
    console.log(JSON.stringify(result, null, 2))
  } finally {
    await browser.close()
  }
}
main().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
