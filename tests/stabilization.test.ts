import { expect, it } from 'vitest'
import { defaultSettings, validateSettings } from '../src/engine/costs'
import { Machine } from '../src/engine/runtime'
import { compile } from '../src/language/compiler'
import { validateWorld } from '../src/playground/storage'
import { scenario } from '../src/scenarios/library'
import { advance } from '../src/world/simulation'
import type { World } from '../src/world/model'

const mage = 'ENT-001', crystal = 'ENT-002'
function run(w: World, source: string, executor = mage) {
  const vm = new Machine(compile(source), w, executor).run()
  expect(vm.state, vm.reason).toBe('finished')
  return vm
}
function laboratory() {
  const w = scenario()
  w.rules = structuredClone(defaultSettings)
  w.discoveries = ['Wood', 'Iron']
  w.entities[mage].Energy!.Replenishment = 0
  return w
}
function waterPair() {
  const w = laboratory()
  w.rules!.materials.Water.StabilizationWPerKg = 5000
  run(w, 'A=Create(Water)\nB=Create(Water)')
  return w
}
const reload = (w: World) => validateWorld(JSON.parse(JSON.stringify(w)))

it.each([['Wood', 0.020, 0.05], ['Iron', 0.005, 0.5]] as const)(
  'bills the %s reference after the spell finishes, by elapsed world time', (material, height, rate) => {
    const w = laboratory(), p = w.entities[mage].Energy!
    const vm = run(w, `Create(Observe.Material("${material}"),Geometry=Cuboid(1,0.04,${height}))`)
    const initial = p.Current, casting = vm.spent
    w.entities['ENT-005'].TimeRate = 0
    advance(w, 0)
    expect(w.stabilizationPaid).toBeUndefined()
    for (const elapsed of [0.25, 0.75, 9]) advance(w, elapsed)
    expect(w.stabilizationPaid![mage]).toBeCloseTo(10 * rate, 12)
    expect(p.Current).toBeCloseTo(initial - 10 * rate, 12)
    expect(w.meters![mage]).toMatchObject({ time: 9, output: expect.closeTo(rate, 12) })
    expect(vm.spent).toBe(casting)
    expect(w.entities['ENT-005']).toBeDefined()
  })

it.each([0.6, 1, 1.5, 4.5])('keeps shortage decisions stable with %s ME above reserve', funds => {
  const initial = waterPair()
  initial.entities[mage].Energy!.Current = 5 + funds
  // Reversing the serialized insertion order cannot give the younger entity priority.
  const split = reload(initial)
  split.entities = Object.fromEntries(Object.entries(split.entities).reverse())
  const whole = reload(initial)
  const elapsed = funds > 2 ? 2.75 : 0.75
  const allLosses = advance(whole, elapsed)
  let restored = split
  const splitLosses = []
  for (const part of [0.1, 0.1, 0.1, elapsed - 0.3]) {
    splitLosses.push(...advance(restored, part))
    restored = reload(restored)
  }
  expect(splitLosses).toEqual(allLosses)
  expect(Object.keys(restored.entities).sort()).toEqual(Object.keys(whole.entities).sort())
  expect(restored.entities[mage].Energy!.Current).toBeCloseTo(whole.entities[mage].Energy!.Current, 12)
  expect(restored.stabilizationPaid![mage]).toBeCloseTo(whole.stabilizationPaid![mage], 12)
  expect(whole.entities[mage].Energy!.Current).toBeGreaterThanOrEqual(5)
  expect(whole.entities['ENT-006']).toBeUndefined()
  if (funds === 1.5) {
    expect(whole.entities['ENT-005']).toBeDefined()
    expect(whole.stabilizationPaid![mage]).toBeCloseTo(1.25)
  }
})

it('shares a fractional output window with casts and transfers and renews it on the boundary', () => {
  const w = waterPair(), p = w.entities[mage].Energy!
  w.time = 0.25
  p.Output = 4
  w.meters = { [mage]: { time: 0, output: 3, input: 0.2 } }
  const [loss] = advance(w, 0.5)
  expect(loss).toMatchObject({ target: 'ENT-006', reason: 'output exhausted' })
  expect(w.meters[mage]).toEqual({ time: 0, output: 3.75, input: 0.2 })
  const failed = new Machine(compile('Modify(Self.Angle,1)'), w).run()
  expect(failed.reason).toContain('output')
  advance(w, 0.5)
  expect(w.meters[mage]).toEqual({ time: 1, output: 0.25, input: 0 })
  expect(w.stabilizationPaid![mage]).toBeCloseTo(1.25)
})

it('funds from continuous recovery at reserve and prioritizes numeric IDs across digit boundaries', () => {
  const w = laboratory(), p = w.entities[mage].Energy!
  w.next = 999
  w.rules!.materials.Water.StabilizationWPerKg = 5000
  run(w, 'Create(Water)\nCreate(Water)')
  p.Current = p.VitalReserve
  p.Replenishment = 60
  w.entities = Object.fromEntries(Object.entries(w.entities).reverse())
  expect(advance(w, 3600)).toEqual([{ target: 'ENT-1000', supplier: mage, reason: 'usable energy exhausted' }])
  expect(w.entities['ENT-999']).toBeDefined()
  expect(w.stabilizationPaid![mage]).toBe(3600)
  expect(p.Current).toBe(p.VitalReserve)
})

it.each([5, 100, 190])('keeps a fully funded reference at the exact end of its last paid window above %s ME', reserve => {
  const w = laboratory(), p = w.entities[mage].Energy!
  run(w, 'Create(Observe.Material("Wood"),Mass=0.48)')
  p.VitalReserve = reserve
  p.Current = reserve + 0.05
  const fine = reload(w)
  advance(w, 1)
  for (let i = 0; i < 1000; i++) advance(fine, 0.001)
  for (const result of [w, fine]) {
    expect(result.entities['ENT-005']).toBeDefined()
    expect(result.time).toBe(1)
    expect(advance(result, 0.01)).toHaveLength(1)
    expect(result.entities[mage].Energy!.Current).toBeCloseTo(reserve, 12)
  }
})

it('bills each supplier at its efficiency and removes only an unfunded addition to existing matter', () => {
  const w = laboratory(), storage = w.entities[crystal].Energy!
  w.rules!.materials.Water.StabilizationWPerKg = 5000
  run(w, 'X=Observe.Detect(Name="Water sample").First\nModify(X.Mass,2)')
  run(w, 'X=Observe.Detect(Name="Water sample").First\nModify(X.Mass,3)', crystal)
  storage.Efficiency = 0.5
  storage.Current = 0.5
  const losses = advance(w, 1)
  expect(losses).toMatchObject([{ supplier: crystal, target: 'ENT-003' }])
  const e = w.entities['ENT-003']
  expect(e.Mass).toBe(2)
  expect(e.provenance).toEqual({ origin: 'world', additions: [{ supplier: mage, massKg: 1 }] })
  expect(w.stabilizationPaid).toEqual({ [mage]: 1, [crystal]: 0.5 })
  expect(reload(w)).toEqual(w)
})

it('uses only the funded mass share after a zero-mass base loses its original supplier', () => {
  const w = laboratory()
  run(w, 'Create(Water,Mass=0)', crystal)
  run(w, 'X=Observe.Detect(Identity="ENT-005").First\nModify(X.Mass,1)\nDestroy(Observe.Detect(Identity="ENT-002").First)')
  expect(advance(w, 2)).toEqual([])
  expect(w.entities['ENT-005'].Mass).toBe(1)
  expect(w.stabilizationPaid).toEqual({ [mage]: 0.002 })
})

it('admits an exactly saturated output across fine steps and a mid-window reload', () => {
  const w = laboratory()
  run(w, 'Create(Observe.Material("Wood"),Mass=0.48)')
  w.entities[mage].Energy!.Output = 0.05
  w.meters = {}
  let split = reload(w)
  for (let i = 0; i < 1000; i++) {
    expect(advance(split, 0.001)).toEqual([])
    if (i === 731) split = reload(split)
  }
  advance(w, 1)
  expect(split.entities['ENT-005']).toBeDefined()
  expect(split.stabilizationPaid![mage]).toBeCloseTo(w.stabilizationPaid![mage], 12)
})

it('exempts original matter and configured zero upkeep, and fails an unrepresentable supply without blocking the clock', () => {
  const w = laboratory()
  w.rules!.materials.Water.StabilizationWPerKg = 0
  run(w, 'Create(Water,Mass=2)\nCreate(Fire)\nCreate(Energy)')
  advance(w, 1)
  expect(w.stabilizationPaid).toBeUndefined()
  w.rules!.materials.Water.StabilizationWPerKg = Number.MAX_VALUE
  expect(advance(w, 1)).toMatchObject([{ target: 'ENT-005', reason: 'stabilization rate outside numeric range' }])
  expect(w.entities['ENT-003'].Mass).toBe(1)
  expect(w.entities['ENT-006']).toBeDefined()
  expect(w.entities['ENT-007']).toBeDefined()
  expect(w.time).toBe(2)
})

it('drops a temporary object atomically when a co-supplier is missing and cleans up its portals', () => {
  const w = laboratory()
  run(w, 'A=Create(Water)\nSpatial.Connect(A,Self)')
  run(w, 'A=Observe.Detect(Identity="ENT-005").First\nModify(A.Mass,2)', crystal)
  run(w, 'Destroy(Observe.Detect(Identity="ENT-002").First)')
  const restored = reload(w)
  expect(advance(restored, 1)).toMatchObject([{ supplier: crystal, reason: 'supplier unavailable' }])
  expect(restored.entities['ENT-005']).toBeUndefined()
  expect(restored.links).toEqual([])
  expect(restored.stabilizationPaid).toBeUndefined()
})

it('keeps stabilization after a cast withdraws and accepts deliberate release by its supplier', () => {
  const w = laboratory()
  const vm = new Machine(compile('X=Create(Water)\nwhile true { Print(1) }'), w)
  while (!vm.variables.has('X')) vm.step()
  expect(vm.withdraw()).toBe(true)
  advance(w, 1)
  const source = 'Modify.ReleaseStabilization(Observe.Detect(Identity="ENT-005").First)'
  const stranger = new Machine(compile(source), w, crystal).run()
  expect(stranger.reason).toContain('does not supply')
  run(w, 'Modify.Bind(Self)')
  const bound = new Machine(compile(source), w).run()
  expect(bound.reason).toContain('binding')
  run(w, 'Modify.Unbind(Self)\n' + source)
  const paid = w.stabilizationPaid![mage]
  advance(w, 1)
  expect(w.entities['ENT-005']).toBeUndefined()
  expect(w.stabilizationPaid![mage]).toBe(paid)
})

it('scales output by supplier condition and stability, and deactivates a target at zero condition', () => {
  const w = waterPair(), p = w.entities[mage].Energy!
  p.Output = 4
  p.Stability = 0.5
  w.entities[mage].Condition = 0.5
  w.meters = {}
  expect(advance(w, 1)).toMatchObject([{ target: 'ENT-006', reason: 'output exhausted' }])
  w.entities['ENT-005'].Condition = 0
  expect(advance(w, 1)).toMatchObject([{ target: 'ENT-005', reason: 'target condition exhausted' }])
  expect(w.stabilizationPaid![mage]).toBe(1)
})

it('migrates reference upkeep once, retaining customized and explicitly zero coefficients', () => {
  const settings = structuredClone(defaultSettings)
  settings.materialRegistryVersion = 2
  settings.materials.Wood.StabilizationWPerKg = 5
  settings.materials.Iron.StabilizationWPerKg = 0
  validateSettings(settings)
  expect(settings.materials.Wood.StabilizationWPerKg).toBeCloseTo(250 / 0.48)
  expect(settings.materials.Iron.StabilizationWPerKg).toBe(0)
  settings.materials.Wood.StabilizationWPerKg = 5
  expect(validateSettings(structuredClone(settings))).toEqual(settings)
})
