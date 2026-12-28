import { expect, it } from 'vitest'
import { compile } from '../src/language/compiler'
import { defaultSettings, validateSettings } from '../src/engine/costs'
import { estimateProgram, Machine } from '../src/engine/runtime'
import { scenario, scenarioNames } from '../src/scenarios/library'
import { available, energyRemainder, type World } from '../src/world/model'
import { validateWorld } from '../src/playground/storage'
import { advance } from '../src/world/simulation'

const mage = 'ENT-001', crystal = 'ENT-002'
const find = (id: string) => `Observe.Detect(Identity="${id}").First`
function laboratory(index = 1) {
  const w = scenario(index)
  w.rules = structuredClone(defaultSettings)
  for (const e of Object.values(w.entities)) if (e.Energy) e.Energy.Replenishment = 0
  return w
}
function run(w: World, source: string, executor = mage) {
  const vm = new Machine(compile(source), w, executor).run()
  expect(vm.state, vm.reason).toBe('finished')
  return vm
}
const reload = (w: World) => validateWorld(JSON.parse(JSON.stringify(w)))
const balance = (w: World, id: string) => {
  const e = w.entities[id]
  return { current: e.Energy!.Current, remainder: energyRemainder(e) }
}
function debit(before: ReturnType<typeof balance>, after: ReturnType<typeof balance>) {
  return (before.current - after.current) + (before.remainder - after.remainder)
}
function totalDebit(before: World, after: World) {
  return Object.values(before.entities).filter(e => e.Energy).reduce((sum, e) =>
    sum + debit(balance(before, e.Identity), balance(after, e.Identity)), 0)
}
function paid(w: World) {
  return [w.stabilizationPaid, w.reinforcementPaid, w.spacetimePaid]
    .flatMap(ledger => Object.values(ledger ?? {})).reduce((sum, n) => sum + n, 0)
}
function receipt(vm: Machine, operation: string) {
  return vm.logs.find(l => l.details?.operation === operation)!.details!
}

it('reconciles a complete cross-mechanism cast, handoff and split clock with all three upkeep ledgers', () => {
  const w = laboratory(3)
  w.entities[mage].Energy!.Efficiency = 0.8
  w.entities[crystal].Energy!.Efficiency = 0.5
  const source = `C=${find(crystal)}
W=Create(Water,Mass=1,Position=(0,0,0))
T=Create(Ground,Mass=0.5,Position=(4,0,0))
Modify.TransferEnergy(T,1)
Spatial.Expand(W,2)
Temporal.Freeze(W)
Modify.TransferEnergy(C,10)
Modify.ReassignExecutor(C)
Modify(W.Mass,2)
Spatial.Connect(Self,W)`
  const before = structuredClone(w), preview = estimateProgram(compile(source), w)
  expect(w).toEqual(before)
  const vm = run(w, source)
  expect(vm.consumption).toEqual(preview.consumption)
  expect(w).toEqual(preview.world)
  expect(totalDebit(before, w)).toBeCloseTo(vm.spent + vm.consumption.loss, 10)
  expect(Object.values(vm.consumption.components).reduce((a,b) => a+b,0)).toBeCloseTo(vm.spent, 10)
  expect(Object.values(vm.consumption.componentsJ).reduce((a,b) => a+b,0)).toBeCloseTo(vm.consumption.physicalJ, 10)
  const whole = reload(w), split = reload(w)
  expect(advance(whole, 3)).toEqual([])
  for (let i = 0; i < 30; i++) expect(advance(split, 0.1)).toEqual([])
  for (const result of [whole, reload(split)]) {
    expect(result.stabilizationPaid![mage]).toBeCloseTo(3 * 0.0015 / 0.8, 11)
    expect(result.stabilizationPaid![crystal]).toBeCloseTo(3 * 0.001 / 0.5, 11)
    expect(result.reinforcementPaid![mage]).toBeCloseTo(3 / 0.8, 11)
    expect(result.spacetimePaid![mage]).toBeGreaterThan(0)
    expect(result.spacetimePaid![crystal]).toBeGreaterThan(0)
    expect(totalDebit(before, result)).toBeCloseTo(vm.spent + vm.consumption.loss + paid(result), 9)
    for (const e of Object.values(result.entities).filter(e => e.Energy))
      expect(available(e.Energy!, energyRemainder(e))).toBeGreaterThanOrEqual(0)
  }
  expect(paid(split)).toBeCloseTo(paid(whole), 10)
})

it('conserves permanent kilograms through reconstruction, biological intake and temporal regrowth', () => {
  const w = laboratory()
  run(w, `D=${find('ENT-003')}
R=Temporal.Record(D)
P=Create(Water,Mass=0.6,RawMaterials=[D])
Modify.Incorporate(Self,P,"Ingestion",Mass=0.2)
Temporal.Reverse(R)`)
  const donor = w.entities['ENT-003'], output = w.entities['ENT-005'], body = w.entities[mage]
  const additions = donor.provenance!.additions!
  expect(additions).toMatchObject([{ supplier: mage, massKg: expect.closeTo(0.6, 12) }])
  expect(body.Mass).toBeCloseTo(70.2, 12)
  expect(body.Mass + output.Mass + donor.Mass - additions[0].massKg).toBeCloseTo(71, 12)
  const vm = new Machine(compile(`D=${find(donor.Identity)}\nCreate(Water,Mass=0.5,RawMaterials=[D])`), w)
  while (!vm.variables.has('D') && vm.active) vm.step()
  const before = structuredClone(w)
  vm.run()
  expect(vm.reason).toContain('Insufficient permanent')
  expect(w).toEqual(before)
})

it('retains represented debits and deliveries on huge accounts across ordinary casts, clock and reload', () => {
  let w = laboratory()
  for (const id of [mage, crystal]) {
    const p = w.entities[id].Energy!
    p.Maximum = 1e16 + 1024
    p.Current = 1e16
  }
  w.entities[crystal].Energy!.Efficiency = 0.5
  w.entities[crystal].Energy!.Stability = 0.8
  const before = structuredClone(w)
  const first = run(w, `C=${find(crystal)}\nModify.TransferEnergy(C,3)`)
  expect(debit(balance(before, mage), balance(w, mage))).toBeCloseTo(3 + first.spent, 12)
  expect(-debit(balance(before, crystal), balance(w, crystal))).toBeCloseTo(1.2, 12)
  expect(totalDebit(before, w)).toBeCloseTo(first.spent + first.consumption.loss, 12)
  expect(energyRemainder(w.entities[crystal])).not.toBe(0)
  const checkpoint = reload(w)
  advance(checkpoint, 1)
  expect(balance(checkpoint, crystal)).toEqual(balance(w, crystal))
  expect(balance(checkpoint, mage)).toEqual(balance(w, mage))
  w = reload(checkpoint)
  const second = run(w, `C=${find(crystal)}\nModify.TransferEnergy(C,1)`)
  expect(totalDebit(before, w)).toBeCloseTo(first.spent + second.spent + first.consumption.loss + second.consumption.loss, 12)
})

it('rejects a hidden output-window overrun even when the visible meter cannot increment', () => {
  const w = laboratory(), p = w.entities[mage].Energy!
  p.Output = 1e16
  w.meters = { [mage]: { time: 0, input: 0, output: 1e16 } }
  const before = structuredClone(w)
  const vm = new Machine(compile('Observe(Self.Mass)'), w).run()
  expect(vm.reason).toContain('output limit')
  expect(vm.spent).toBe(0)
  expect(w).toEqual(before)
})

it('preserves recipient input remainder through reload and its own cast, then rejects the hidden overrun', () => {
  let w = laboratory()
  w.entities[crystal].Energy!.Input = 1e16 + 2
  w.meters = { [crystal]: { time: 0, input: 1e16, output: 0 } }
  run(w, `C=${find(crystal)}\nModify.TransferEnergy(C,0.25)`)
  expect(w.meters![crystal].inputRemainder).toBeCloseTo(0.25, 12)
  w = reload(w)
  run(w, 'Observe(Self.Mass)', crystal)
  expect(w.meters![crystal].inputRemainder).toBeCloseTo(0.25, 12)
  const vm = new Machine(compile(`C=${find(crystal)}\nModify.TransferEnergy(C,2)`), w)
  while (!vm.variables.has('C') && vm.active) vm.step()
  const before = structuredClone(w)
  vm.run()
  expect(vm.reason).toContain('input limit')
  expect(w).toEqual(before)
  const invalid = reload(w)
  invalid.meters![crystal].inputRemainder = Infinity
  expect(() => validateWorld(invalid)).toThrow('input meter remainder')
})

it('allows an exact sub-ULP transfer between the protected reserve and the recipient capacity', () => {
  const w = laboratory(), a = w.entities[mage], b = w.entities[crystal]
  Object.assign(a.Energy!, { Current: 1e16, VitalReserve: 1e16, Maximum: 1e16 + 100 })
  Object.assign(b.Energy!, { Current: 1e16, Maximum: 1e16 })
  a.stabilizationCarry = { balance: 1e16, remainder: 0.25 }
  b.stabilizationCarry = { balance: 1e16, remainder: -0.25 }
  w.rules!.cost.mode = 'scaled'
  w.rules!.cost.operation.Modify = 0
  w.rules!.cost.operation.Observe = 0
  const initial = reload(w)
  const vm = run(w, `C=${find(crystal)}\nModify.TransferEnergy(C,0.25)`)
  expect(vm.spent).toBe(0)
  expect(available(a.Energy!, energyRemainder(a))).toBe(0)
  expect(energyRemainder(b)).toBe(0)
  expect(totalDebit(initial, w)).toBe(0)
  expect(w.meters![mage].output).toBe(0.25)
  expect(w.meters![crystal].input).toBe(0.25)
  const exhausted = reload(w)
  const second = new Machine(compile(`C=${find(crystal)}\nModify.TransferEnergy(C,0.25)`), w).run()
  expect(second.reason).toContain('capacity')
  expect(w).toEqual(exhausted)
})

it('uses the small available balance next to a huge reserve and ends upkeep only at exhaustion', () => {
  const w = laboratory()
  w.rules!.materials.Water.StabilizationWPerKg = 5000
  run(w, 'Create(Water)')
  const p = w.entities[mage].Energy!
  p.Maximum = 1e16 + 1024
  p.VitalReserve = 1e16
  p.Current = 1e16 + 2
  expect(advance(w, 1)).toEqual([])
  expect(available(p, energyRemainder(w.entities[mage]))).toBe(1)
  expect(w.entities['ENT-005']).toBeDefined()
  expect(advance(w, 1)).toEqual([])
  expect(available(p, energyRemainder(w.entities[mage]))).toBe(0)
  expect(advance(w, 0.1)).toMatchObject([{ target: 'ENT-005', reason: 'usable energy exhausted' }])
  expect(w.stabilizationPaid![mage]).toBe(2)
  expect(p.Current).toBe(p.VitalReserve)
})

it('uses representable headroom in a huge shared output window rather than rounding it away', () => {
  const w = laboratory(), p = w.entities[mage].Energy!
  w.rules!.materials.Water.StabilizationWPerKg = 5000
  run(w, 'Create(Water)')
  p.Output = 1e16
  w.meters = { [mage]: { time: 0, input: 0, output: 1e16 - 2, outputRemainder: 0.5 } }
  const before = balance(w, mage)
  expect(advance(w, 0.5)).toEqual([])
  expect(w.entities['ENT-005']).toBeDefined()
  expect(debit(before, balance(w, mage))).toBeCloseTo(0.5, 12)
  expect(w.stabilizationPaid![mage]).toBeCloseTo(0.5, 12)
  const vm = run(w, 'Observe(Self.Mass)')
  const meter = w.meters![mage]
  expect((p.Output - meter.output) - (meter.outputRemainder ?? 0)).toBeCloseTo(1 - vm.spent, 12)
})

it('drops a material obligation whose rate cannot be represented in an already huge supply sum', () => {
  const w = laboratory(), p = w.entities[mage].Energy!
  p.Maximum = p.Current = 1e20
  p.Output = 1e16 + 100
  w.rules!.materials.Water.MaterializationJPerKg = 0
  w.rules!.materials.Water.StabilizationWPerKg = 5000
  run(w, 'Create(Water,Mass=1e16)\nCreate(Water,Mass=1)')
  expect(advance(w, 0.1)).toMatchObject([{ target: 'ENT-006', reason: 'stabilization supply below rate precision' }])
  expect(w.entities['ENT-005']).toBeDefined()
  expect(w.entities['ENT-006']).toBeUndefined()
  expect(w.stabilizationPaid![mage]).toBe(1e15)
})

it('balances explicit structural load control linearly with force, efficiency and configurable law', () => {
  const w = laboratory()
  w.entities[mage].Energy!.Efficiency = 0.5
  const low = receipt(run(structuredClone(w), `G=${find('ENT-004')}\nModify.ApplyLoad(G,100,"Compression")`), 'Modify.ApplyLoad')
  const high = receipt(run(structuredClone(w), `G=${find('ENT-004')}\nModify.ApplyLoad(G,10000,"Compression")`), 'Modify.ApplyLoad')
  expect(low.componentsJ).toEqual({ structural: 10 })
  expect(high.componentsJ).toEqual({ structural: 1000 })
  expect(high.supplyME).toBe(0.4)
  expect(high.actual).toBeGreaterThan(low.actual)
  const legacy = structuredClone(defaultSettings)
  delete legacy.cost.loadJPerN
  expect(validateSettings(legacy).cost.loadJPerN).toBe(0.1)
  legacy.cost.loadJPerN = -1
  expect(() => validateSettings(legacy)).toThrow('loadJPerN')
  w.rules!.cost.loadJPerN = 0
  expect(receipt(run(w, `G=${find('ENT-004')}\nModify.ApplyLoad(G,100,"Compression")`), 'Modify.ApplyLoad').physicalJ).toBe(0)
})

it.each([
  ['unrepresentable geometry', 'Create(Water,Radius=1e200)'],
  ['unrepresentable mass/quantity', 'Create(Water,Mass=1e308)'],
  ['unrepresentable tiny body', 'Create(Water,Mass=5e-324)'],
  ['unsupported temperature', 'Create(Fire,Temperature=2e10)'],
  ['classical speed limit', 'Create(Water,Velocity=Right*3000001)'],
  ['impulse overflow', 'Modify.ApplyForce(Self,Right*1e308,Duration=1e308)'],
  ['extreme load', 'Modify.ApplyLoad(Self,1e308,"Compression")'],
  ['unfunded massive structural load', 'Modify.ApplyLoad(Self,10000000,"Compression")'],
  ['unfunded spatial factor', 'Spatial.Expand(Self,1e308)'],
  ['time work overflow', 'Temporal.Accelerate(Self,1e308)'],
  ['precision overflow', 'Observe.Detect(Precision=1e308)'],
])('rejects %s before any paid world mutation', (_label, command) => {
  const w = laboratory(), before = structuredClone(w)
  const vm = new Machine(compile(command), w).run()
  expect(vm.state, command).toBe('failed')
  expect(vm.spent).toBe(0)
  expect(w).toEqual(before)
})

it.each([NaN, Infinity, -1, Number.MAX_VALUE])('rejects invalid clock step %s before movement or recovery', dt => {
  const w = laboratory(), before = structuredClone(w)
  expect(() => advance(w, dt)).toThrow()
  expect(w).toEqual(before)
})

it('normalizes every authored scenario through save, load and a funded clock step', () => {
  for (let i = 0; i < scenarioNames.length; i++) {
    const w = laboratory(i), saved = reload(w)
    expect(saved).toEqual(w)
    expect(advance(saved, 1)).toEqual([])
    expect(saved.time).toBe(1)
    expect(reload(saved)).toEqual(saved)
  }
})
