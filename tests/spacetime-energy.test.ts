import { expect, it } from 'vitest'
import { defaultSettings, spacetimeDefaults, validateSettings } from '../src/engine/costs'
import { Machine, estimateProgram } from '../src/engine/runtime'
import { compile } from '../src/language/compiler'
import { validateWorld } from '../src/playground/storage'
import { scenario } from '../src/scenarios/library'
import { add, physical, type World } from '../src/world/model'
import { advance } from '../src/world/simulation'

const mage = 'ENT-001', crystal = 'ENT-002'
const crystalRef = 'C=Observe.Detect(Identity="ENT-002").First\n'
function lab() {
  const w = scenario()
  w.rules = structuredClone(defaultSettings)
  Object.assign(w.rules.cost, {
    portalJPerMeter: 1000, spatialScaleJPerDoubling: 5000, spatialIsolationJ: 5000,
    temporalRateJPerUnit: 5000, temporalReverseJPerSecond: 1000, temporalReverseJPerMeter: 500,
    spacetimeUpkeepPerSecond: 1,
  })
  w.entities[mage].Energy!.Replenishment = 0
  return w
}
function run(w: World, source: string, executor = mage) {
  const vm = new Machine(compile(source), w, executor).run()
  expect(vm.state, vm.reason).toBe('finished')
  return vm
}
function receipt(vm: Machine, name: string) {
  return vm.logs.filter(l => l.details?.operation === name).at(-1)!.details!
}
const reload = (w: World) => validateWorld(JSON.parse(JSON.stringify(w)))

it('prices equivalent spatial and temporal operations consistently with their physical supply and upkeep', () => {
  const w = lab()
  w.entities[mage].Energy!.Efficiency = 0.5
  const source = 'Spatial.Compress(Self,4)\nTemporal(Self,"Accelerate",3)\nSpatial.Isolate(Self)\n' + crystalRef + 'Spatial.Connect(Self,C)'
  const before = structuredClone(w), program = compile(source)
  const estimate = estimateProgram(program, w)
  expect(w).toEqual(before)
  const actual = run(w, source)
  expect(actual.spent).toBe(estimate.spent)
  for (const [name, key, joules] of [
    ['Spatial.Compress', 'spatial', 10000], ['Temporal', 'temporal', 10000],
    ['Spatial.Isolate', 'spatial', 5000], ['Spatial.Connect', 'spatial', 5000],
  ] as const) {
    const event = receipt(actual, name)
    expect(event.componentsJ).toEqual({ [key]: joules })
    expect(event.supplyME).toBe(joules / 2500)
    expect(event.maintenanceW).toBe(joules)
    expect(event.actual).toBe(receipt(estimate, name).actual)
  }
  const explicit = run(structuredClone(before), 'Temporal.Accelerate(Self,3)')
  const generic = run(structuredClone(before), 'Temporal(Self,"Accelerate",3)')
  expect(receipt(generic,'Temporal').actual).toBe(receipt(explicit,'Temporal.Accelerate').actual)
  expect(receipt(run(structuredClone(before), 'Spatial.Expand(Self,4)'), 'Spatial.Expand').physicalJ).toBe(10000)
  const pool = w.entities[mage].Energy!, initial = pool.Current
  advance(w, 2)
  expect(w.spacetimePaid![mage]).toBeCloseTo(24)
  expect(pool.Current).toBeCloseTo(initial - 24)
  expect(w.meters![mage].output).toBeCloseTo(12)
})

it('keeps commitments with the paid caster across handoff and replaces them only on a paid recast', () => {
  let w = lab()
  run(w, crystalRef + 'Spatial.Connect(Self,C)\nTemporal.Freeze(Self)\nModify.ReassignExecutor(C)\nSpatial.Expand(Self,2)')
  const a = w.entities[mage], b = w.entities[crystal]
  expect(a.spacetime!.time!.supplier).toBe(mage)
  expect(b.spacetime!.scale!.supplier).toBe(crystal)
  expect(w.links[0].supply!.supplier).toBe(mage)
  w = reload(w)
  advance(w, 1)
  expect(w.spacetimePaid).toEqual({ [mage]: 2, [crystal]: 1 })
  run(w, 'A=Observe.Detect(Identity="ENT-001").First\nSpatial.Connect(Self,A)', crystal)
  expect(w.links).toHaveLength(1)
  expect(w.links[0].supply!.supplier).toBe(crystal)
  run(w, 'Temporal.Accelerate(Self,1)')
  run(w, 'Spatial.Compress(Self,1)', crystal)
  expect(w.entities[mage].spacetime).toBeUndefined()
  expect(w.entities[crystal].spacetime).toBeUndefined()
  advance(w, 1)
  expect(w.spacetimePaid).toEqual({ [mage]: 2, [crystal]: 2 })
})

it('does not accelerate energy recovery or growth and charges maintenance even to a frozen supplier', () => {
  const w = lab(), p = w.entities[mage].Energy!
  p.Current = 100
  p.Replenishment = 60
  w.rules!.growthPerCycle = 60
  w.rules!.cost.spacetimeUpkeepPerSecond = 0
  run(w, 'Temporal.Accelerate(Self,10)')
  const start = p.Current, max = p.Maximum
  advance(w, 2)
  expect(p.Current).toBeCloseTo(start + 2)
  expect(p.Maximum).toBe(max + 2)
  w.rules!.cost.spacetimeUpkeepPerSecond = 1
  run(w, 'Temporal.Freeze(Self)\nCreate(Water)')
  const frozen = p.Current, frozenMax = p.Maximum
  advance(w, 1)
  expect(p.Current).toBeCloseTo(frozen - 1 - 0.001)
  expect(p.Maximum).toBe(frozenMax)
  expect(w.spacetimePaid![mage]).toBe(1)
  expect(w.stabilizationPaid![mage]).toBe(0.001)
})

it('ends unfunded effects at the paid boundary without deleting targets or rolling back movement', () => {
  const initial = lab()
  const target = initial.entities[crystal]
  target.Velocity = [1, 0, 0]
  run(initial, crystalRef + 'Temporal.Accelerate(C,2)\nSpatial.Isolate(C)')
  initial.entities[mage].Energy!.Current = 5.5
  initial.meters = {}
  const whole = reload(initial), split = reload(initial)
  // Local effect order is scale, isolation, time. Only isolation lasts half a second.
  const losses = advance(whole, 1)
  expect(losses.map(l => l.spacetime?.effect)).toEqual(['time', 'isolation'])
  const parts = [...advance(split, 0.25), ...advance(split, 0.75)]
  expect(parts).toEqual(losses)
  for (const w of [whole, split]) {
    expect(w.entities[crystal]).toMatchObject({ Position: [3, 2, 0], TimeRate: 1, isolated: false })
    expect(w.entities[crystal].spacetime).toBeUndefined()
    expect(w.entities[mage].Energy!.Current).toBe(5)
    expect(w.spacetimePaid![mage]).toBeCloseTo(0.5)
  }
})

it('uses only funded portals and removes portal obligations with their anchors or supplier', () => {
  const w = lab()
  const a = add(w, 'A', 'Ground', [2, 0, 0]), b = add(w, 'B', 'Ground', [10, 0, 0])
  const traveler = add(w, 'Traveler', 'Water', [0, 0, 0])
  traveler.Velocity = [2, 0, 0]
  run(w, 'A=Observe.Detect(Name="A").First\nB=Observe.Detect(Name="B").First\nSpatial.Connect(A,B)')
  const funded = reload(w), expired = reload(w)
  expired.entities[mage].Energy!.Current = 5.8
  expired.meters = {}
  advance(funded, 1)
  expect(funded.entities[traveler.Identity].Position).toEqual([10, 0, 0])
  expect(funded.entities[traveler.Identity].Velocity).toEqual([2, 0, 0])
  expect(funded.spacetimePaid![mage]).toBeCloseTo(1.6)
  expect(advance(expired, 1)).toMatchObject([{ spacetime: { effect: 'portal', target: a.Identity, destination: b.Identity } }])
  expect(expired.entities[traveler.Identity].Position).toEqual([2, 0, 0])
  expect(expired.links).toEqual([])
  expect(expired.spacetimePaid![mage]).toBeCloseTo(0.8)
  run(funded, 'Destroy(Observe.Detect(Name="B").First)')
  expect(funded.links).toEqual([])
  delete w.entities[mage].Energy
  expect(advance(w, 0.1)).toMatchObject([{ reason: 'supplier unavailable', spacetime: { effect: 'portal' } }])
  expect(w.links).toEqual([])
})

it('shares the output meter with minimum stabilization and preserves protected reserves', () => {
  const w = lab(), p = w.entities[mage].Energy!
  w.rules!.materials.Water.StabilizationWPerKg = 5000
  run(w, 'Create(Water)\nSpatial.Expand(Self,2)')
  p.Output = 2
  w.meters = { [mage]: { time: 0, output: 0.5, input: 0 } }
  advance(w, 1)
  expect(w.entities[mage].scale).toBe(1)
  expect(w.entities['ENT-005']).toBeDefined()
  expect(w.spacetimePaid![mage]).toBeCloseTo(0.5)
  expect(w.stabilizationPaid![mage]).toBeCloseTo(1)
  expect(w.meters![mage].output).toBe(2)
})

it('prices reversal by record age and displacement while preserving live energy and obligation state', () => {
  const w = lab(), p = w.entities[mage].Energy!
  const source = crystalRef + 'R=Temporal.Record(C)\nModify(C.Position,(8,2,0))\nSpatial.Expand(C,2)\nModify.TransferEnergy(C,10)\nTemporal.Reverse(R)'
  const vm = new Machine(compile(source), w)
  while (!vm.variables.has('R')) vm.step()
  advance(w, 2)
  vm.run()
  expect(vm.state, vm.reason).toBe('finished')
  expect(receipt(vm,'Temporal.Reverse').componentsJ.temporal).toBe(5000)
  expect(w.time).toBe(2)
  expect(w.entities[crystal].Position).toEqual([2, 2, 0])
  expect(w.entities[crystal].Energy!.Current).toBe(50)
  expect(p.Current).toBeCloseTo(200 - 10 - vm.spent)
  expect(w.entities[crystal].scale).toBe(2)
  expect(w.entities[crystal].spacetime!.scale!.supplier).toBe(mage)
  expect(physical(w.entities[crystal])).not.toHaveProperty('spacetime')
  advance(w, 1)
  expect(w.spacetimePaid![mage]).toBe(1)
})

it.each(['reserve', 'output', 'overflow'])('rejects setup atomically when %s is insufficient', reason => {
  const w = lab(), p = w.entities[mage].Energy!
  if (reason === 'reserve') p.Current = 5.1
  if (reason === 'output') p.Output = 0.1
  if (reason === 'overflow') w.rules!.cost.temporalRateJPerUnit = Number.MAX_VALUE
  const before = structuredClone(w)
  const vm = new Machine(compile('Temporal.Accelerate(Self,4)'), w).run()
  expect(vm.state).toBe('failed')
  expect(vm.spent).toBe(0)
  expect(w).toEqual(before)
})

it('migrates omitted coefficients, honors zero and validates saved obligations', () => {
  const settings = structuredClone(defaultSettings)
  for (const key of Object.keys(spacetimeDefaults) as (keyof typeof spacetimeDefaults)[])
    delete settings.cost[key]
  expect(validateSettings(settings).cost).toMatchObject(spacetimeDefaults)
  settings.cost.spatialIsolationJ = -1
  expect(() => validateSettings(settings)).toThrow('spatialIsolationJ')
  const w = lab()
  w.rules!.cost.spatialIsolationJ = 0
  const vm = run(w, 'Spatial.Isolate(Self)')
  expect(receipt(vm,'Spatial.Isolate').physicalJ).toBe(0)
  advance(w, 10)
  expect(w.spacetimePaid).toBeUndefined()
  expect(w.entities[mage].isolated).toBe(true)
  const saved = reload(w)
  saved.entities[mage].spacetime!.isolation!.powerW = -1
  expect(() => validateWorld(saved)).toThrow('Spacetime power')
  // Previously saved and scenario-authored effects have no spell supplier.
  const legacy = reload(scenario(7))
  advance(legacy, 1)
  expect(legacy.links).toHaveLength(1)
  expect(legacy.spacetimePaid).toBeUndefined()
})
