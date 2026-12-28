import { expect, it } from 'vitest'
import { defaultSettings, validateSettings, type Settings } from '../src/engine/costs'
import { compile } from '../src/language/compiler'
import { estimateProgram, Machine } from '../src/engine/runtime'
import { validateWorld } from '../src/playground/storage'
import { scenario } from '../src/scenarios/library'
import { add, physical, pool, type World } from '../src/world/model'
import { defaultBody } from '../src/world/geometry'
import { reinforcementFactor } from '../src/world/reinforcement'
import { advance } from '../src/world/simulation'

function lab(mastered = true) {
  const w = scenario(0)
  w.rules = structuredClone(defaultSettings)
  Object.assign(w.rules.materials.Ground, { Density: 1, Mass: 1, CompressiveStrengthPa: 120, StabilizationWPerKg: 5000 })
  const mage = w.entities[w.executor]
  if (mastered) mage.discipline = { mastery: 0.95, control: 0.95 }
  mage.Energy!.Replenishment = 0
  return w
}
function run(w: World, source: string) {
  const vm = new Machine(compile(source), w).run()
  expect(vm.state, vm.reason).toBe('finished')
  return vm
}
const create = 'Create(Ground,Name="Specimen",Geometry=Cube(1),Position=(0,0,0))'
const target = 'T=Observe.Detect(Name="Specimen").First'
const transfer = (amount: number) => target + '\nModify.TransferEnergy(T,' + amount + ')'
const reload = (w: World) => validateWorld(JSON.parse(JSON.stringify(w)))
const specimen = (w: World) => Object.values(w.entities).find(e => e.Name === 'Specimen')!
const factor = (w: World) => reinforcementFactor(w, specimen(w), w.rules!.materials)

it('requires separate mastery and control instead of high energy reserves alone', () => {
  for (const profile of [undefined, { mastery: 0.84, control: 1 }, { mastery: 1, control: 0.79 }]) {
    const w = lab(false), mage = w.entities[w.executor]
    mage.discipline = profile
    mage.Energy!.Maximum = mage.Energy!.Current = 10000
    run(w, create)
    const paid = run(structuredClone(w), target)
    const rejected = new Machine(compile(transfer(10)), w).run()
    expect(rejected.state).not.toBe('finished')
    expect(rejected.reason).toMatch(/compatible recipient/)
    expect(w).toEqual(paid.world)
    expect(rejected.spent).toBe(paid.spent)
    expect(factor(w)).toBe(1)
  }
  expect(scenario(3).entities['ENT-001'].discipline).toEqual({ mastery: 0.95, control: 0.95 })
  expect(scenario(1).entities['ENT-001'].discipline).toBeUndefined()
})

it('also gates setup on stability, condition-adjusted output and available energy', () => {
  for (const change of [
    (w: World) => { w.entities[w.executor].Energy!.Stability = 0.79 },
    (w: World) => { w.entities[w.executor].Energy!.Output = 4 },
    (w: World) => { w.entities[w.executor].Condition = 0.04 },
    (w: World) => { w.entities[w.executor].Energy!.Current = w.entities[w.executor].Energy!.VitalReserve + 1 },
  ]) {
    const w = lab()
    run(w, create)
    change(w)
    const paid = run(structuredClone(w), target)
    const vm = new Machine(compile(transfer(1)), w).run()
    expect(vm.state).not.toBe('finished')
    expect(w).toEqual(paid.world)
    expect(specimen(w).reinforcement).toBeUndefined()
  }
})

it('quotes setup once with efficiency, applies diminishing returns and does not stack repeated requests', () => {
  const w = lab(), p = w.entities[w.executor].Energy!
  run(w, create)
  p.Efficiency = 0.5
  const initial = structuredClone(w)
  const preview = estimateProgram(compile(transfer(1)), w)
  expect(w).toEqual(initial)
  const vm = run(w, transfer(1))
  expect(w).toEqual(preview.world)
  const receipt = vm.logs.find(l => l.details?.operation === 'Modify.TransferEnergy')!.details
  expect(receipt).toMatchObject({ componentsJ: { structural: 5000 }, supplyME: 2 })
  const first = factor(w)
  expect(first).toBeCloseTo(1 + 0.75 * 0.95 ** 2 * Math.log(2))
  run(w, transfer(2))
  const second = factor(w)
  run(w, transfer(3))
  const third = factor(w)
  expect(second - first).toBeGreaterThan(third - second)
  run(w, transfer(3))
  expect(factor(w)).toBe(third)
  expect(specimen(w).reinforcement).toEqual({ supplier: w.executor, powerMEPerSecond: 3 })
})

it('caps strength when minimum stabilization is zero and validates configurable limits', () => {
  const w = lab()
  w.rules!.materials.Ground.StabilizationWPerKg = 0
  w.rules!.advancedControl = { maxFactor: 1.5, minMaintenanceMEPerSecond: 0.001 }
  run(w, create + '\n' + transfer(5))
  expect(factor(w)).toBe(1.5)
  const p = w.entities[w.executor].Energy!, before = p.Current
  advance(w, 2)
  expect(p.Current).toBeCloseTo(before - 10)
  expect(w.reinforcementPaid![w.executor]).toBeCloseTo(10)
  expect(w.stabilizationPaid).toBeUndefined()
  w.rules!.advancedControl.maxFactor = 1
  expect(advance(w, 1)).toMatchObject([{ control: true }])
  expect(w.reinforcementPaid![w.executor]).toBeCloseTo(10)
  for (const override of [{ minMastery: 0 }, { maxFactor: Infinity }, { minMaintenanceMEPerSecond: -1 }, { gain: NaN }]) {
    const settings: Settings = structuredClone(defaultSettings)
    settings.advancedControl = override
    expect(() => validateSettings(settings)).toThrow()
  }
})

it('rejects additional power beyond the cap, permanent stock, and another caster’s temporary target', () => {
  const w = lab()
  run(w, create)
  const def = w.rules!.materials.Ground
  const other = add(w, 'Other caster', 'Human', [5, 0, 0], { ...def, kind: 'living' })
  other.Energy = pool(200)
  other.discipline = { mastery: 1, control: 1 }
  add(w, 'Permanent', 'Ground', [10, 0, 0], def)
  for (const [source, executor] of [
    [transfer(21), w.executor],
    [target + '\nModify.TransferEnergy(T,1)', other.Identity],
    ['T=Observe.Detect(Name="Permanent").First\nModify.TransferEnergy(T,1)', w.executor],
  ]) {
    const vm = new Machine(compile(source), w, executor).run()
    expect(vm.reason).toMatch(/compatible recipient/)
    expect(specimen(w).reinforcement).toBeUndefined()
  }
})

it('bills baseline and additional power separately through the shared rate meter and save/load', () => {
  const w = lab()
  run(w, create + '\n' + transfer(2))
  w.entities[w.executor].Energy!.Efficiency = 0.5
  const saved = reload(w), before = saved.entities[w.executor].Energy!.Current
  advance(saved, 1.5)
  expect(saved.stabilizationPaid![w.executor]).toBeCloseTo(3)
  expect(saved.reinforcementPaid![w.executor]).toBeCloseTo(6)
  expect(saved.entities[w.executor].Energy!.Current).toBeCloseTo(before - 9)
  expect(saved.meters![w.executor].output).toBeCloseTo(3)
  expect(factor(reload(saved))).toBe(factor(w))
})

it('drops only optional power at a deterministic fractional shortage, preserving baseline and damage', () => {
  const w = lab()
  run(w, create + '\n' + transfer(1))
  specimen(w).Condition = 0.85
  const p = w.entities[w.executor].Energy!
  p.Current = p.VitalReserve + 1.5
  const whole = reload(w), split = reload(w)
  const losses = advance(whole, 1)
  const first = advance(split, 0.25), resumed = reload(split)
  expect([...first, ...advance(resumed, 0.75)]).toEqual(losses)
  expect(losses).toEqual([{ target: specimen(w).Identity, supplier: w.executor, reason: 'usable energy exhausted', control: true }])
  for (const result of [whole, resumed]) {
    expect(specimen(result).Condition).toBe(0.85)
    expect(specimen(result).reinforcement).toBeUndefined()
    expect(factor(result)).toBe(1)
    expect(result.stabilizationPaid![w.executor]).toBeCloseTo(1)
    expect(result.reinforcementPaid![w.executor]).toBeCloseTo(0.5)
    expect(result.entities[w.executor].Energy!.Current).toBeCloseTo(p.VitalReserve)
  }
})

it('gives even younger baseline obligations priority over additional supply and sheds extras at output shortage', () => {
  const w = lab()
  run(w, create + '\n' + transfer(1) + '\nCreate(Ground,Name="Younger",Position=(5,0,0),Geometry=Cube(1))')
  const p = w.entities[w.executor].Energy!
  p.Current = p.VitalReserve + 2.25
  expect(advance(w, 1)[0]).toMatchObject({ control: true })
  expect(w.stabilizationPaid![w.executor]).toBeCloseTo(2)
  expect(w.reinforcementPaid![w.executor]).toBeCloseTo(0.25)
  expect(Object.values(w.entities).filter(e => e.kind === 'matter')).toHaveLength(2)
  p.Current = 100
  run(w, transfer(1))
  p.Output = 10
  w.meters![w.executor] = { time: 1, output: 7.75, input: 0 }
  expect(advance(w, 1)[0]).toMatchObject({ control: true, reason: 'output exhausted' })
  expect(w.stabilizationPaid![w.executor]).toBeCloseTo(4)
  expect(w.reinforcementPaid![w.executor]).toBeCloseTo(0.5)
})

it('survives a load that ordinary temporary matter cannot, then removes the extra supply without repairing condition', () => {
  const w = lab(), normal = lab()
  run(w, create + '\n' + transfer(1))
  run(normal, create)
  const load = target + '\nModify.ApplyLoad(T,100,"Compression")'
  run(normal, load)
  expect(specimen(normal)).toBeUndefined()
  run(w, load)
  const damaged = specimen(w).Condition
  expect(damaged).toBeGreaterThan(0)
  expect(damaged).toBeLessThan(1)
  run(w, transfer(0))
  expect(factor(w)).toBe(1)
  expect(specimen(w).Condition).toBe(damaged)
  advance(w, 0.1)
  expect(w.reinforcementPaid).toBeUndefined()
})

it('applies additional strength to actual collisions and retains delivered momentum', () => {
  const w = lab()
  run(w, create + '\n' + transfer(1))
  specimen(w).Velocity = [2, 0, 0]
  const def = w.rules!.materials.Ground
  const other = add(w, 'Stock', 'Ground', [2, 0, 0], def,
    defaultBody(def, { Geometry: { tag: 'geometry', shape: 'Cube', dims: { Length: 1 } } }))
  advance(w, 1)
  expect(specimen(w).Condition).toBeGreaterThan(0)
  expect(other.Velocity).toEqual([1, 0, 0])
  expect(specimen(w).Velocity).toEqual([1, 0, 0])
  expect(w.reinforcementPaid![w.executor]).toBeCloseTo(1)
})

it('does not preserve authority in scans, copies or temporal records and revokes it when eligibility changes', () => {
  const w = lab()
  run(w, create + '\n' + transfer(1))
  expect(physical(specimen(w))).not.toHaveProperty('reinforcement')
  expect(physical(w.entities[w.executor])).not.toHaveProperty('discipline')
  const vm = run(w, target + '\nB=Observe.Scan(T)\nC=Create(B,Position=(4,0,0))\nR=Temporal.Record(T)')
  expect(w.entities[vm.variables.get('C').id].reinforcement).toBeUndefined()
  expect(vm.variables.get('R').data.reinforcement).toBeUndefined()
  w.entities[w.executor].discipline!.mastery = 0.5
  expect(factor(w)).toBe(1)
  expect(advance(w, 0.1)[0]).toMatchObject({ control: true })
  expect(specimen(w).reinforcement).toBeUndefined()
})

it('rejects malformed saved discipline, assignment, and ledger', () => {
  const w = lab()
  run(w, create + '\n' + transfer(1))
  for (const mutate of [
    (v: World) => { v.entities[v.executor].discipline!.mastery = 2 },
    (v: World) => { specimen(v).reinforcement!.supplier = 'ENT-999' },
    (v: World) => { specimen(v).reinforcement!.powerMEPerSecond = 0 },
    (v: World) => { v.reinforcementPaid = { [v.executor]: -1 } },
  ]) {
    const bad = structuredClone(w)
    mutate(bad)
    expect(() => reload(bad)).toThrow()
  }
})
