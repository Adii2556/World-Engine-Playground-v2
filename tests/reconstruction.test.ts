import { expect, it } from 'vitest'
import { defaultSettings, validateSettings } from '../src/engine/costs'
import { estimateProgram, Machine } from '../src/engine/runtime'
import { prepare } from '../src/engine/native'
import { compile } from '../src/language/compiler'
import { validateWorld } from '../src/playground/storage'
import { scenario } from '../src/scenarios/library'
import { add, defaults, physical, pool, ref, type World } from '../src/world/model'
import { measure } from '../src/world/geometry'
import { advance } from '../src/world/simulation'

const water = 'S=Observe.Detect(Name="Water sample").First'
function run(w: World, source: string) {
  const vm = new Machine(compile(source), w).run()
  expect(vm.state, vm.reason).toBe('finished')
  return vm
}
function rejected(w: World, prefix: string, operation: string, reason: RegExp) {
  const paid = run(structuredClone(w), prefix)
  const vm = new Machine(compile(prefix + '\n' + operation), w).run()
  expect(vm.reason).toMatch(reason)
  expect(w).toEqual(paid.world)
  expect(vm.spent).toBe(paid.spent)
  expect(vm.consumption).toEqual(paid.consumption)
}

it('consumes multiple named stocks in order, preserving identity and density of leftovers', () => {
  const w = scenario()
  const a = w.entities['ENT-003'], b = add(w, 'Second', 'Water', [3, 0, 0])
  w.links.push({ a: a.Identity, b: b.Identity })
  const source = water + '\nT=Observe.Detect(Name="Second").First\nX=Create(Observe.Scan(S),RawMaterials=[S,T],Mass=1.25)'
  const preview = estimateProgram(compile(source), w)
  expect(a.Mass).toBe(1)
  const vm = run(w, source)
  const x = w.entities[vm.variables.get('X').id]
  expect(x.provenance).toEqual({ origin: 'reconstructed', inputs: [
    { id: a.Identity, material: 'Water', massKg: 1 }, { id: b.Identity, material: 'Water', massKg: 0.25 },
  ] })
  expect(w.entities[a.Identity]).toBeUndefined()
  expect(w.links).toEqual([])
  expect(w.entities[b.Identity]).toBe(b)
  expect(b.Mass).toBe(0.75)
  expect(measure(b.Geometry).Volume * b.Density).toBeCloseTo(b.Mass, 12)
  expect(b.Mass + x.Mass).toBe(2)
  const log = vm.logs.find(l => l.details?.operation === 'Create')!.details!
  expect(log).toMatchObject({ componentsJ: { reconstruction: 1250 }, supplyME: 0.25,
    reconstructionInputs: x.provenance?.origin === 'reconstructed' && x.provenance.inputs })
  expect(log.componentsJ).not.toHaveProperty('materialization')
  expect(vm.spent).toBe(preview.spent)
  expect(w).toEqual(preview.world)
})

it('reuses a permanent result after reload and keeps it without a supplier or stabilization', () => {
  const w = scenario()
  const vm = run(w, water + '\nX=Create(Water,Name="Rebuilt",RawMaterials=[S],Quantity=10)')
  const restored = validateWorld(JSON.parse(JSON.stringify(w)))
  const first = restored.entities[vm.variables.get('X').id]
  expect(first.provenance).toEqual(w.entities[first.Identity].provenance)
  expect(physical(first)).not.toHaveProperty('provenance')
  const next = run(restored, 'X=Observe.Detect(Name="Rebuilt").First\nY=Create(Water,Mass=0.5,RawMaterials=[X])')
  const y = restored.entities[next.variables.get('Y').id]
  expect(y.provenance).toEqual({ origin: 'reconstructed', inputs: [{ id: first.Identity, material: 'Water', massKg: 0.5 }] })
  const p = restored.entities[restored.executor].Energy!
  p.Current = p.VitalReserve
  p.Replenishment = 0
  expect(advance(restored, 3600)).toEqual([])
  expect(restored.entities[y.Identity]).toBe(y)
  expect(first.Mass).toBe(0.5)
  expect(restored.stabilizationPaid).toBeUndefined()
  expect(p.Current).toBe(p.VitalReserve)
})

it('prices each consumed portion from its actual thermal and kinetic state', () => {
  const w = scenario(), stock = w.entities['ENT-003']
  stock.Temperature = 21
  stock.Velocity = [2, 0, 0]
  w.rules = structuredClone(defaultSettings)
  w.rules.materials.Water.ReconstructionJPerKg = 2000
  w.entities[w.executor].Energy!.Efficiency = 0.5
  const vm = run(w, water + '\nCreate(Water,Mass=0.5,Temperature=20,Velocity=Left*2,RawMaterials=[S])')
  const log = vm.logs.find(l => l.details?.operation === 'Create')!.details!
  expect(log.componentsJ).toEqual({ reconstruction: 1000, thermal: 525, momentumControl: 2 })
  expect(log.heatRemovedJ).toBe(2100)
  expect(log.supplyME).toBeCloseTo(1527 / 2500)
  expect(stock).toMatchObject({ Mass: 0.5, Temperature: 21, Velocity: [2, 0, 0] })
})

function recipeWorld() {
  const w = scenario()
  w.rules = structuredClone(defaultSettings)
  w.rules.materials.Composite = { ...defaults.Ground, ReconstructionInputs: { Ground: 0.75, Wood: 0.25 } }
  w.discoveries = ['Composite']
  add(w, 'Timber', 'Wood', [0, 0, 0])
  add(w, 'Offcut', 'Composite', [0, 0, 0], w.rules.materials.Composite)
  return w
}
const stocks = 'G=Observe.Detect(Name="Ground sample").First\nT=Observe.Detect(Name="Timber").First\nC=Observe.Detect(Name="Offcut").First\nM=Observe.Material("Composite")'
it('uses matching stock first and assembles the remaining mass from the configured fractions', () => {
  const w = recipeWorld()
  const vm = run(w, stocks + '\nX=Create(M,Mass=4,RawMaterials=[G,T,C])')
  expect(w.entities[vm.variables.get('X').id].provenance).toEqual({ origin: 'reconstructed', inputs: [
    { id: 'ENT-006', material: 'Composite', massKg: 2 },
    { id: 'ENT-005', material: 'Wood', massKg: 0.5 },
    { id: 'ENT-004', material: 'Ground', massKg: 1.5 },
  ] })
  expect(w.entities['ENT-004'].Mass).toBe(0.5)
  expect(w.entities['ENT-005'].Mass).toBe(0.5)
})

it('requires each recipe ingredient even when the supplied total mass is enough', () => {
  rejected(recipeWorld(), stocks, 'Create(M,Mass=3,RawMaterials=[G,C])', /Insufficient permanent Wood/)
})

it('leaves temporary additions and their supplier on the donor when taking its permanent base', () => {
  const w = scenario()
  run(w, water + '\nModify(S.Mass,2)\nCreate(Water,Mass=1,RawMaterials=[S])')
  const donor = w.entities['ENT-003']
  expect(donor).toMatchObject({ Mass: 1, provenance: { origin: 'world', additions: [{ supplier: w.executor, massKg: 1 }] } })
  rejected(w, water, 'Create(Water,Mass=0.1,RawMaterials=[S])', /Insufficient permanent/)
  advance(w, 10)
  expect(w.stabilizationPaid![w.executor]).toBeCloseTo(0.01)
})

it('keeps lineage through release of an addition and prevents temporal regrowth from funding permanent copies', () => {
  const w = scenario()
  const vm = run(w, water + `
X=Create(Water,Name="Piece",RawMaterials=[S])
Modify(X.Mass,2)
Modify.ReleaseStabilization(X)
R=Temporal.Record(X)
Y=Create(Water,Mass=0.75,RawMaterials=[X])
Temporal.Reverse(R)`)
  expect(w.entities[vm.variables.get('X').id].provenance).toEqual({ origin: 'reconstructed',
    inputs: [{ id: 'ENT-003', material: 'Water', massKg: 1 }], additions: [{ supplier: w.executor, massKg: 0.75 }] })
  rejected(w, 'X=Observe.Detect(Name="Piece").First', 'Create(Water,RawMaterials=[X])', /Insufficient permanent/)
  expect(validateWorld(structuredClone(w))).toEqual(w)
})

it.each([
  ['S=Create(Water)', 'Create(Water,RawMaterials=[S])', /verified permanent/],
  [water, 'Create(Water,Mass=2,RawMaterials=[S])', /Insufficient permanent/],
  [water, 'Create(Water,RawMaterials=[S,S])', /Duplicate/],
  [water + '\nG=Observe.Detect(Name="Ground sample").First', 'Create(Water,RawMaterials=[S,G])', /Incompatible/],
  [water + '\nDestroy(S)', 'Create(Water,RawMaterials=[S])', /no longer exists/],
  [water, 'Create(Fire,RawMaterials=[S])', /ordinary matter/],
  ['L=Observe.Detect(Name="Absent")', 'Create(Water,RawMaterials=L)', /nonempty/],
])('keeps the completed prefix and all balances when %s / %s is rejected', (prefix, op, reason) => {
  rejected(scenario(), prefix, op, reason)
})

it.each(['legacy', 'storage', 'precision', 'reserve', 'output'])('rejects %s before reducing stock', cause => {
  const w = scenario()
  const stock = w.entities['ENT-003'], p = w.entities[w.executor].Energy!
  if (cause === 'legacy') stock.provenance = { origin: 'legacy' }
  if (cause === 'storage') stock.Energy = pool(1)
  if (cause === 'reserve') p.Current = p.VitalReserve + 1
  if (cause === 'output') p.Output = 1
  const mass = cause === 'precision' ? '0.000000000000000001' : '0.5'
  rejected(w, water, 'Create(Water,Mass=' + mass + ',RawMaterials=[S])',
    cause === 'legacy' || cause === 'storage' ? /verified permanent/ : new RegExp(cause, 'i'))
})

it('makes competing activations recheck live stock at their Create instructions', () => {
  const w = scenario(), program = compile(water + '\nX=Create(Water,Mass=0.75,RawMaterials=[S])')
  const a = new Machine(program, w), b = new Machine(program, w)
  while (!a.variables.has('S')) a.step()
  while (!b.variables.has('S')) b.step()
  a.run()
  const after = structuredClone(w)
  b.run()
  expect(a.state).toBe('finished')
  expect(b.reason).toContain('Insufficient permanent')
  expect(w).toEqual(after)
})

it('type-checks RawMaterials as a list of entities and validates mass fractions', () => {
  for (const raw of ['Self', '[1,2]', '[Water]'])
    expect(() => compile('Create(Water,RawMaterials=' + raw + ')')).toThrow(/List:Entity/)
  const invalidRecipes: Record<string, number>[] = [{ Ground: 0.1 }, { Ground: 1.5 }, { Missing: 1 }, { Fire: 1 }, { Composite: 1 }]
  for (const recipe of invalidRecipes) {
    const w = recipeWorld()
    w.rules!.materials.Composite.ReconstructionInputs = recipe
    expect(() => validateSettings(w.rules!)).toThrow()
  }
})

it('fulfills an exact request from decimal stock masses without rounding it into a shortage', () => {
  const w = scenario()
  for (const mass of [0.7, 0.2, 0.1]) add(w, 'Batch', 'Water', [0, 0, 0], { ...defaults.Water, Mass: mass })
  const vm = run(w, 'X=Create(Water,Mass=1,RawMaterials=Observe.Detect(Name="Batch"))')
  expect(w.entities[vm.variables.get('X').id].Mass).toBe(1)
  expect(Object.values(w.entities).filter(e => e.Name === 'Batch')).toHaveLength(0)
})

it('rejects a stale prepared exchange before inserting or reducing either input', () => {
  const w = scenario(), other = add(w, 'Second', 'Water', [0, 0, 0])
  const action = prepare('Create', { Source: { tag: 'material', name: 'Water' }, Mass: 1.5,
    RawMaterials: [ref('ENT-003'), ref(other.Identity)] }, { world: w, materials: defaults, self: w.entities[w.executor] })
  run(w, 'Destroy(Observe.Detect(Name="Second").First)')
  const before = structuredClone(w)
  expect(() => action.apply()).toThrow('Raw material changed')
  expect(w).toEqual(before)
})
