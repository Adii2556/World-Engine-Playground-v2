import { expect, it } from 'vitest'
import { classify } from '../src/engine/classification'
import { defaultSettings, validateSettings, type Settings } from '../src/engine/costs'
import { estimateProgram, Machine } from '../src/engine/runtime'
import { compile } from '../src/language/compiler'
import { scenario } from '../src/scenarios/library'
import { add, defaults, physical, type World } from '../src/world/model'

function run(source: string, w = scenario()) {
  const vm = new Machine(compile(source), w).run()
  expect(vm.state, vm.reason).toBe('finished')
  return vm
}
function receipt(vm: Machine, name: string) {
  return vm.logs.filter(l => l.details?.operation === name).at(-1)!.details!
}
const fee = (source: string, name: string, w = scenario()) => receipt(run(source, w), name)

it('prices property accessibility and information depth without adding mechanical work', () => {
  const w = scenario()
  const shallow = fee('Observe(Self.Mass)', 'Observe', structuredClone(w))
  const internal = fee('Observe(Self.Energy.Current)', 'Observe', structuredClone(w))
  const remote = fee('X=Observe.Detect(Identity="ENT-003").First\nObserve(X.Mass)', 'Observe', structuredClone(w))
  const structure = fee('Observe(Self.Geometry)', 'Observe', structuredClone(w))
  expect(shallow.information).toEqual({ access: 0, depth: 1 })
  expect(internal.informationUnits).toBeGreaterThan(shallow.informationUnits)
  expect(remote.informationUnits).toBeGreaterThan(shallow.informationUnits)
  expect(structure.informationUnits).toBeGreaterThan(shallow.informationUnits)
  expect(remote.breakdown.information).toBeGreaterThan(shallow.breakdown.information)
  expect(remote.physicalJ).toBe(0)
  expect(remote.supplyME).toBe(0)
  w.entities[w.executor].Energy!.Efficiency = 0.2
  expect(fee('Observe(Self.Mass)', 'Observe', w).actual).toBe(shallow.actual)
})

it('prices search scope, examined candidates, filters and returned results, with identical alias pricing', () => {
  const w = scenario(0)
  const self = w.entities[w.executor]
  add(w, 'Near', 'Water', [...self.Position])
  add(w, 'Far', 'Ground', [100, 0, 0])
  const narrow = fee('Observe.Detect(Radius=1)', 'Observe.Detect', structuredClone(w))
  const broad = fee('Observe.Detect(Radius=200)', 'Observe.Detect', structuredClone(w))
  const filtered = fee('Observe.Search(Radius=200,Name="Near")', 'Observe.Search', structuredClone(w))
  const alias = fee('Observe.Detect(Name="Near",Radius=200)', 'Observe.Detect', structuredClone(w))
  const missing = fee('Observe.Search(Radius=200,Name="Missing")', 'Observe.Search', structuredClone(w))
  expect(broad.information.scope).toBeGreaterThan(narrow.information.scope)
  expect(broad.information.candidates).toBeGreaterThan(narrow.information.candidates)
  expect(broad.information.results).toBe(3)
  expect(filtered.information.filtering).toBeGreaterThan(0)
  expect(filtered.information.results).toBe(1)
  expect(filtered.actual).toBe(alias.actual)
  expect(missing.information.results).toBe(0)
  expect(missing.breakdown.information).toBeGreaterThan(0)
  expect(broad.actual).toBeGreaterThan(narrow.actual)
})

it('prices identification, scanning and blueprint retrieval by depth and structural detail', () => {
  const w = scenario()
  const simple = w.entities['ENT-003']
  w.blueprints = { Sample: physical(simple) }
  const prefix = 'X=Observe.Detect(Identity="ENT-003").First\n'
  const identify = fee(prefix + 'Observe.Identify(X)', 'Observe.Identify', structuredClone(w))
  const scan = fee(prefix + 'Observe.Scan(X)', 'Observe.Scan', structuredClone(w))
  const blueprint = fee('Observe.Blueprint("Sample")', 'Observe.Blueprint', structuredClone(w))
  const living = fee('Observe.Identify(Self)', 'Observe.Identify', structuredClone(w))
  expect(scan.information.depth).toBeGreaterThan(identify.information.depth)
  expect(blueprint.information.depth).toBe(scan.information.depth)
  expect(blueprint.information.access).toBe(0)
  expect(living.information.depth).toBeGreaterThan(identify.information.depth)
  expect(scan.actual).toBeGreaterThan(identify.actual)
  w.rules = structuredClone(defaultSettings)
  w.rules.materials.Composite = { ...defaults.Water, ReconstructionInputs: { Water: 0.5, Ground: 0.5 } }
  w.discoveries = ['Composite']
  const composite = add(w, 'Composite sample', 'Composite', [...simple.Position], w.rules.materials.Composite)
  const compositeReceipt = fee('X=Observe.Detect(Identity="' + composite.Identity + '").First\nObserve.Identify(X)', 'Observe.Identify', w)
  expect(compositeReceipt.information.depth).toBeGreaterThan(identify.information.depth)
})

it('quotes hidden identification without revealing its result or running branches until live discovery', () => {
  function custom(name: string) {
    const w = scenario()
    w.rules = structuredClone(defaultSettings)
    w.rules.materials[name] = { ...defaults.Ground, SpecificHeatJPerKgK: name.length * 100 }
    add(w, 'Unknown sample', name, [0, 0, 0], w.rules.materials[name])
    return w
  }
  const prefix = 'X=Observe.Detect(Name="Unknown sample").First\nI=Observe.Identify(X)'
  const source = prefix + '\nif I=="Unknown sample · UnknownA · ENT-005" { Create(Water,Mass=10) }'
  const a = custom('UnknownA'), b = custom('LongerUnknownB')
  const estimate = estimateProgram(compile(source), a)
  const other = estimateProgram(compile(source), b)
  expect(receipt(estimate, 'Observe.Identify').information).toEqual(receipt(other, 'Observe.Identify').information)
  expect(estimate.spent).toBe(other.spent)
  expect(a.discoveries).toBeUndefined()
  expect(estimate.world.discoveries).toBeUndefined()
  expect(estimate.rehearsalBlocked).toBe(true)
  expect(estimate.logs.some(l => l.details?.operation === 'Create')).toBe(false)
  expect(JSON.stringify(estimate.logs)).not.toContain('UnknownA')
  expect(estimateProgram(compile('X=Observe.Detect(Name="Unknown sample").First\nObserve(X.Material)'), a).rehearsalBlocked).toBe(true)
  expect(run(prefix, a).spent).toBe(estimate.spent)
  expect(a.discoveries).toEqual(['UnknownA'])
  expect(estimateProgram(compile(source), a).rehearsalBlocked).toBe(false)
})

it('charges equivalent physical creation tasks equally across aliases and redundant defaults', () => {
  const a = fee('Create(Water,Mass=2)', 'Create')
  const b = fee('Create(Water,Quantity=20,Name="Renamed",Position=(-1,0,0),Temperature=20,Density=1000,Velocity=(0,0,0),Direction=Forward,Pressure=101325,Angle=0,Precision=0)', 'Create')
  const radius = Math.cbrt(3 * 2 / (4 * Math.PI * 1000))
  const c = fee('Create(Water,Radius=' + radius + ')', 'Create')
  expect(b.taskComplexity).toBe(a.taskComplexity)
  expect(b.actual).toBeCloseTo(a.actual, 12)
  expect(c.taskComplexity).toBe(a.taskComplexity)
  expect(c.actual).toBeCloseTo(a.actual, 12)
  expect(b.breakdown).toEqual(a.breakdown)
})

it('distinguishes geometry and independent state channels at the same materialization work', () => {
  const simple = fee('Create(Water,Geometry=Cube(0.1))', 'Create')
  const shaped = fee('Create(Water,Geometry=Cuboid(0.1,0.1,0.1))', 'Create')
  const moving = fee('Create(Water,Geometry=Cube(0.1),Velocity=(1,2,3))', 'Create')
  expect(shaped.physicalJ).toBeCloseTo(simple.physicalJ)
  expect(shaped.taskComplexity).toBeGreaterThan(simple.taskComplexity)
  expect(moving.taskComplexity).toBeGreaterThan(simple.taskComplexity)
  expect(moving.breakdown.complexity).toBeGreaterThan(simple.breakdown.complexity)
})

it('reconciles task pricing across equivalent velocity, movement and geometry operations', () => {
  const start = 'X=Create(Water,Mass=1,Position=(0,0,0))\n'
  const edit = fee(start + 'Modify(X.Velocity,Right*2,Precision=4)', 'Modify')
  const impulse = fee(start + 'Modify.ApplyForce(X,Right*2,1,Precision=4)', 'Modify.ApplyForce')
  expect(impulse.breakdown).toEqual(edit.breakdown)
  expect(impulse.physicalJ).toBe(edit.physicalJ)
  const move = fee(start + 'Modify.Move(X,(2,0,0),Precision=3)', 'Modify.Move')
  const position = fee(start + 'Modify(X.Position,(2,0,0),Precision=3)', 'Modify')
  expect(move.breakdown).toEqual(position.breakdown)
  const shape = fee(start + 'Modify.Transform(X,Cuboid(0.1,0.2,0.3),Precision=2)', 'Modify.Transform')
  const geometry = fee(start + 'Modify(X.Geometry,Cuboid(0.1,0.2,0.3),Precision=2)', 'Modify')
  expect(shape.breakdown).toEqual(geometry.breakdown)
})

it('prices additional resolution once per actual channel without changing observation values or physical work', () => {
  const base = fee('Create(Water,Geometry=Cuboid(0.1,0.1,0.1))', 'Create')
  const fine = fee('Create(Water,Geometry=Cuboid(0.1,0.1,0.1),Precision=4)', 'Create')
  const finer = fee('Create(Water,Geometry=Cuboid(0.1,0.1,0.1),Precision=8)', 'Create')
  expect(fine.physicalJ).toBe(base.physicalJ)
  expect(fine.taskComplexity).toBe(base.taskComplexity)
  expect(fine.precisionChannels).toBe(3)
  expect(fine.precisionUnits).toBe(12)
  expect(finer.breakdown.precision).toBeCloseTo(2 * fine.breakdown.precision)
  const scalar = fee('Observe(Self.Mass,Precision=4)', 'Observe')
  const vector = fee('Observe(Self.Position,Precision=4)', 'Observe')
  const name = fee('Observe(Self.Name,Precision=4)', 'Observe')
  expect(scalar.precisionUnits).toBe(4)
  expect(vector.precisionUnits).toBe(12)
  expect(name.precisionUnits).toBe(0)
  expect(vector.informationUnits).toBe(fee('Observe(Self.Position)', 'Observe').informationUnits)
  const vm = run('V=Observe(Self.Position,Precision=4)')
  expect(vm.variables.get('V')).toEqual({ tag: 'vector', v: [-2, -1, 0] })
})

it('charges for simultaneous control commitments and target resistance without changing physical joules', () => {
  const vm = run('A=Create(Water)\nB=Create(Water)')
  const [first, second] = vm.logs.filter(l => l.details?.operation === 'Create').map(l => l.details!)
  expect(second.physicalJ).toBe(first.physicalJ)
  expect(second.taskComplexity).toBeCloseTo(first.taskComplexity + 0.25)
  const w = scenario()
  const before = fee('X=Observe.Detect(Identity="ENT-003").First\nModify(X.Velocity,Right)', 'Modify', structuredClone(w))
  w.entities['ENT-003'].Resistance = 5
  const after = fee('X=Observe.Detect(Identity="ENT-003").First\nModify(X.Velocity,Right)', 'Modify', w)
  expect(after.physicalJ).toBe(before.physicalJ)
  expect(after.breakdown.resistance).toBeGreaterThan(before.breakdown.resistance)
})

it('uses actual dynamic precision and information in preview classification and reconciles fee totals', () => {
  const w = scenario(), code = compile('p=4\nObserve(Self.Position,Precision=p)\nCreate(Water,Precision=p)')
  const preview = estimateProgram(code, w)
  const vm = new Machine(code, w).run()
  expect(vm.state).toBe('finished')
  expect(vm.taskMetrics).toEqual(preview.taskMetrics)
  expect(vm.consumption).toEqual(preview.consumption)
  expect(vm.spent).toBe(preview.spent)
  expect(vm.taskMetrics.precision).toBe(12)
  expect(classify(code, preview, defaultSettings.classification)).toMatchObject({
    precision: 12, informationDemand: preview.taskMetrics.information, taskComplexity: preview.taskMetrics.complexity,
  })
  expect(Object.values(vm.consumption.components).reduce((total, n) => total + n, 0)).toBeCloseTo(vm.spent)
})

it('migrates the information coefficient, preserves custom zero, and rejects invalid requests before discovery', () => {
  const old: Settings = structuredClone(defaultSettings)
  delete old.cost.information
  expect(validateSettings(old).cost.information).toBe(defaultSettings.cost.information)
  old.cost.information = 0
  old.cost.precision = 0
  expect(validateSettings(old).cost.information).toBe(0)
  const w = scenario()
  w.rules = old
  const noCharge = fee('Observe(Self.Position,Precision=10)', 'Observe', w)
  expect(noCharge.breakdown).toMatchObject({ information: 0, precision: 0 })
  for (const value of [-1, Infinity, NaN]) {
    const invalid = structuredClone(defaultSettings)
    invalid.cost.information = value
    expect(() => validateSettings(invalid)).toThrow()
  }
  const hidden = add(w, 'Timber', 'Wood', [0, 0, 0])
  const prefix = 'X=Observe.Detect(Identity="' + hidden.Identity + '").First'
  const paid = run(prefix, structuredClone(w))
  const rejected = new Machine(compile(prefix + '\nObserve.Scan(X,Precision=-1)'), w).run()
  expect(rejected.reason).toMatch(/Precision/)
  expect(w).toEqual(paid.world)
  expect(w.discoveries).toBeUndefined()
})
