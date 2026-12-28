import { expect, it } from 'vitest'
import { defaultSettings, validateSettings } from '../src/engine/costs'
import { estimateProgram, Machine } from '../src/engine/runtime'
import { compile } from '../src/language/compiler'
import { scenario } from '../src/scenarios/library'
import { advance } from '../src/world/simulation'

function run(source: string, world = scenario()) {
  const vm = new Machine(compile(source), world).run()
  expect(vm.state, vm.reason).toBe('finished')
  return vm
}

function receipt(vm: Machine, operation: string, index = 0) {
  return vm.logs.filter(entry => entry.kind === 'operation' && entry.details?.operation === operation)[index].details!
}

it.each([
  ['Velocity=(6,8,0)', '', 'Create'],
  ['Speed=10,Direction=(3,4,0)', '', 'Create'],
  ['', 'Modify(X.Velocity,(6,8,0))', 'Modify'],
  ['', 'Modify.ApplyForce(X,(3,4,0),4)', 'Modify.ApplyForce'],
])('prices the same launch with %s %s', (args, edit, op) => {
  const world = scenario()
  world.rules = structuredClone(defaultSettings)
  world.rules.cost.momentumJPerNs = 2
  world.entities[world.executor].Energy!.Efficiency = 0.5
  const source = 'X=Create(Water,Mass=2' + (args ? ',' + args : '') + ')\n' + edit
  const initial = structuredClone(world)
  const estimate = estimateProgram(compile(source), world)
  expect(world).toEqual(initial)
  const vm = run(source, world), log = receipt(vm, op)
  expect(log.componentsJ).toMatchObject({ kinetic: 100, momentumControl: 40 })
  expect(log.impulseNs).toBe(20)
  expect(vm.consumption.physicalJ).toBe(10_140)
  expect(log.supplyME).toBe(log.physicalJ / 2500)
  expect(vm.spent).toBe(estimate.spent)
  expect(vm.consumption).toEqual(estimate.consumption)
  expect(world.entities[vm.variables.get('X').id].Velocity).toEqual([6, 8, 0])
})

it('scales kinetic energy quadratically with speed and linearly with mass', () => {
  const vm = run('Create(Fire,Mass=1,Velocity=Right*5)\nCreate(Fire,Mass=1,Velocity=Right*10)\nCreate(Fire,Mass=2,Velocity=Right*10)')
  const work = [0, 1, 2].map(i => receipt(vm, 'Create', i).componentsJ)
  expect(work.map(w => w.kinetic)).toEqual([12.5, 50, 100])
  expect(work.map(w => w.momentumControl)).toEqual([5, 10, 20])
  expect(work[0].phenomenon).toBeGreaterThan(0)
})

it.each([
  ['(0,3,0)', '(-6,6,0)', 6 * Math.SQRT2, 0, 0],
  ['(-3,0,0)', '(-12,0,0)', 12, 0, 0],
  ['(1,0,0)', '(-4,0,0)', 4, 8, 0],
  ['(0,0,0)', '(-6,0,0)', 6, 9, 0],
  ['(4,0,0)', '(2,0,0)', 2, 0, 7],
  ['(3,0,0)', '(0,0,0)', 0, 0, 0],
] as const)('reconciles velocity edits and impulses ending at %s', (velocity, force, impulse, removed, kinetic) => {
  const start = 'X=Create(Water,Mass=2,Velocity=Right*3)\n'
  const edit = run(start + 'Modify(X.Velocity,' + velocity + ')')
  const pushed = run(start + 'Modify.ApplyForce(X,' + force + ',1)')
  for (const [vm, op] of [[edit, 'Modify'], [pushed, 'Modify.ApplyForce']] as const) {
    const log = receipt(vm, op)
    expect(log.impulseNs).toBeCloseTo(impulse, 12)
    expect(log.componentsJ.momentumControl ?? 0).toBeCloseTo(impulse, 12)
    expect(log.componentsJ.kinetic ?? 0).toBe(kinetic)
    expect(log.kineticRemovedJ).toBe(removed)
    expect(vm.consumption.kineticRemovedJ).toBe(removed)
    expect(log.physicalJ).toBeCloseTo(kinetic + impulse, 12)
    expect(log.remaining).toBeLessThan(receipt(vm, 'Create').remaining)
  }
})

it('charges the same force fee for equal impulses delivered over different durations', () => {
  const initial = 'X=Create(Water,Mass=2)\n'
  const short = receipt(run(initial + 'Modify.ApplyForce(X,Right*4,1)'), 'Modify.ApplyForce')
  const long = receipt(run(initial + 'Modify.ApplyForce(X,Right*0.001,4000)'), 'Modify.ApplyForce')
  expect(short.impulseNs).toBe(4)
  expect(long.actual).toBe(short.actual)
  expect(long.breakdown).toMatchObject({ duration: 0, maintenance: 0 })
})

it('prices moving copies, gained mass and restored velocity while shedding mass gives no credit', () => {
  const vm = run(`X=Create(Water,Mass=1,Velocity=Right*4)
Y=Create(Observe.Scan(X))
Modify(X.Mass,2)
R=Temporal.Record(X)
Modify(X.Mass,1)
Modify(X.Velocity,Left*4)
Temporal.Reverse(R)`)
  const first = receipt(vm, 'Create').componentsJ
  expect(first).toEqual({ materialization: 5000, kinetic: 8, momentumControl: 4 })
  expect(receipt(vm, 'Create', 1).componentsJ).toEqual(first)
  expect(receipt(vm, 'Modify').componentsJ).toEqual(first)
  expect(receipt(vm, 'Modify', 1)).toMatchObject({ physicalJ: 0, kineticRemovedJ: 0 })
  expect(receipt(vm, 'Temporal.Reverse').componentsJ).toEqual({ materialization: 5000, kinetic: 8, momentumControl: 12, temporal: 0 })
})

it('keeps displacement, facing, rotation and coasting distinct from changing velocity', () => {
  const vm = run(`X=Create(Water,Velocity=Right*3)
Modify(X.Position,(1,2,3))
Modify.Move(X,Up*2)
Modify(X.Direction,Backward)
Modify.Rotate(X,90)
Modify.ApplyForce(X,Right*100,0)`)
  const e = vm.world.entities[vm.variables.get('X').id]
  for (const op of ['Modify', 'Modify.Move', 'Modify.Rotate', 'Modify.ApplyForce'])
    expect(receipt(vm, op).physicalJ).toBe(0)
  expect(e.Position).toEqual([1, 2, 5])
  expect(e.Velocity).toEqual([3, 0, 0])
  const payer = vm.world.entities[vm.world.executor].Energy!
  payer.Replenishment = 0
  const balance = payer.Current
  advance(vm.world, 1)
  advance(vm.world, 2)
  expect(e.Position).toEqual([10, 2, 5])
  expect(e.Velocity).toEqual([3, 0, 0])
  // Clock time pays for the temporary water even while the body coasts freely.
  expect(vm.world.stabilizationPaid?.[vm.world.executor]).toBeCloseTo(0.003)
  expect(payer.Current).toBeCloseTo(balance - 0.003, 10)
})

it.each([
  ['Modify(X.Velocity,Right*10000)', /reserve|output/],
  ['Modify.ApplyForce(X,Right*10000,1)', /reserve|output/],
  ['Modify(X.Velocity,Right*3000001)', /Classical speed/],
  ['Create(Energy,Velocity=Up)', /positive mass/],
  ['Create(Water,Acceleration=Right)', /Sustained/],
  ['Modify(X.Acceleration,Up)', /Sustained/],
] as const)('rejects %s without disturbing the completed prefix', (edit, reason) => {
  const world = scenario(), paid = run('X=Create(Water)', structuredClone(world))
  const vm = new Machine(compile('X=Create(Water)\n' + edit), world).run()
  expect(vm.reason).toMatch(reason)
  expect(vm.world).toEqual(paid.world)
  expect(vm.consumption).toEqual(paid.consumption)
  expect(vm.spent).toBe(paid.spent)
})

it('migrates the momentum coefficient and validates custom pricing', () => {
  const settings = structuredClone(defaultSettings)
  delete settings.cost.momentumJPerNs
  expect(validateSettings(settings).cost.momentumJPerNs).toBe(1)
  settings.cost.momentumJPerNs = 3.5
  expect(validateSettings(settings).cost.momentumJPerNs).toBe(3.5)
  settings.cost.momentumJPerNs = 0
  expect(() => validateSettings(settings)).toThrow('Momentum')
})
