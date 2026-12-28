import { expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { compile } from '../src/language/compiler'
import { defaultSettings } from '../src/engine/costs'
import { estimateProgram, Machine } from '../src/engine/runtime'
import { scenario } from '../src/scenarios/library'
import { validateWorld } from '../src/playground/storage'
import { resolveBody } from '../src/world/geometry'
import { joulesToME, meToJoules } from '../src/world/units'

it('rejects growth that would make an existing temporary supplier share impossible to remove', () => {
  const world = scenario()
  world.rules = structuredClone(defaultSettings)
  const caster = world.executor
  const other = world.entities['ENT-002']
  Object.assign(other.Energy!, { Maximum: 2e16, Current: 2e16, Output: 2e16 })
  const stock = 'X=Observe.Detect(Identity="ENT-003").First'
  const first = new Machine(compile(stock + '\nModify(X.Mass,2)'), world, caster).run()
  expect(first.state, first.reason).toBe('finished')
  const before = structuredClone(world.entities['ENT-003'])

  const growth = new Machine(compile(stock + '\nModify(X.Mass,1e16)'), world, other.Identity).run()
  expect(growth.state).toBe('failed')
  expect(growth.reason).toMatch(/mass precision/i)
  expect(world.entities['ENT-003']).toEqual(before)
  expect(validateWorld(structuredClone(world))).toEqual(world)

  const release = new Machine(compile(stock + '\nModify.ReleaseStabilization(X)'), world, caster).run()
  expect(release.state, release.reason).toBe('finished')
  expect(world.entities['ENT-003'].Mass).toBe(1)
})

it('rejects saved energy residuals that put an account outside its actual storage bounds', () => {
  const world = scenario()
  const caster = world.entities[world.executor]
  Object.assign(caster.Energy!, { Maximum: 1e16, Current: 1e16 })
  caster.stabilizationCarry = { balance: 1e16, remainder: 0.25 }
  expect(() => validateWorld(structuredClone(world))).toThrow(/balance remainder/i)
  caster.stabilizationCarry.remainder = -0.25
  expect(() => validateWorld(structuredClone(world))).not.toThrow()
  caster.Energy!.Current = 0
  caster.stabilizationCarry = { balance: 0, remainder: -Number.MIN_VALUE }
  expect(() => validateWorld(structuredClone(world))).toThrow(/balance remainder/i)
})

it('rejects a saved world clock outside the supported simulation range', () => {
  const world = scenario()
  world.time = Number.MAX_SAFE_INTEGER + 1
  expect(() => validateWorld(world)).toThrow(/world time/i)
})

it('rejects an imported supplier share that cannot be separated from a much larger body', () => {
  const world = scenario()
  const body = world.entities['ENT-003']
  Object.assign(body, resolveBody(body.kind, body, { Mass: 1e16 }), {
    provenance: { origin: 'world', additions: [{ supplier: world.executor, massKg: 1 }] },
  })
  expect(() => validateWorld(world)).toThrow(/mass precision/i)
})

it.each([[0.125, 2], [0.5, 7], [2, 15], [3, 30]])('independently reconciles mass %s and launch speed %s across equivalent casts', (mass, speed) => {
  const paths = [
    `X=Create(Water,Mass=${mass},Velocity=Right*${speed})`,
    `X=Create(Water,Quantity=${mass * 10})\nModify(X.Velocity,Right*${speed})`,
    `X=Create(Water,Mass=${mass})\nModify.ApplyForce(X,Right*${mass * speed},1)`,
  ]
  const expectedJ = 5000 * mass + 0.5 * mass * speed ** 2 + mass * speed
  for (const source of paths) {
    const world = scenario(3)
    world.rules = structuredClone(defaultSettings)
    world.entities[world.executor].Energy!.Efficiency = 0.75
    const initial = structuredClone(world)
    const program = compile(source)
    const preview = estimateProgram(program, world)
    expect(world).toEqual(initial)
    const actual = new Machine(program, world).run()
    expect(actual.state, actual.reason).toBe('finished')
    expect(actual.consumption.physicalJ).toBeCloseTo(expectedJ, 8)
    expect(actual.consumption).toEqual(preview.consumption)
    expect(actual.spent).toBe(preview.spent)
    expect(world.entities[actual.variables.get('X').id].Velocity).toEqual([speed, 0, 0])
    expect(world).toEqual(preview.world)
  }
})

it.each([[0.075, 250], [0.2, 600], [0.4, 1200]])('checks fire work at radius %s and temperature %s against the calibrated formula', (radius, temperature) => {
  const world = scenario(3)
  world.rules = structuredClone(defaultSettings)
  const program = compile(`Create(Fire,Radius=${radius},Temperature=${temperature})`)
  const estimate = estimateProgram(program, world)
  const cast = new Machine(program, world).run()
  const expected = 4 * Math.PI * radius ** 2 * 5000 * ((temperature + 273.15) / 873.15) ** 2
  expect(cast.state, cast.reason).toBe('finished')
  expect(cast.consumption.componentsJ.phenomenon).toBeCloseTo(expected, 9)
  expect(estimate.consumption).toEqual(cast.consumption)
  expect(meToJoules(joulesToME(expected))).toBeCloseTo(expected, 9)
})

it('keeps hidden activation instructions and internal thresholds out of player-facing documentation', () => {
  for (const path of ['README.md', 'FEATURES.md', 'docs/USER_GUIDE.md', 'docs/SPELL_CHEATSHEET.md',
    'docs/operations.md', 'docs/language.md', 'docs/material-registry.md']) {
    const text = readFileSync(path, 'utf8')
    expect(text, path).not.toMatch(/minMastery|minControl|advancedControl|powerMEPerSecond|mastery-gated reinforcement|modify-transferenergy-06|Modify\.TransferEnergy\(Target=S,/i)
  }
})
