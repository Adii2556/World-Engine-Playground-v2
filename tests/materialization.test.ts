import { expect, it } from 'vitest'
import { defaultSettings, validateSettings } from '../src/engine/costs'
import { estimateProgram, Machine } from '../src/engine/runtime'
import { compile } from '../src/language/compiler'
import { validateWorld } from '../src/playground/storage'
import { scenario } from '../src/scenarios/library'
import { physical } from '../src/world/model'

function run(source: string, world = scenario()) {
  const vm = new Machine(compile(source), world).run()
  expect(vm.state, vm.reason).toBe('finished')
  return vm
}
const caster = 'ENT-001'
const crystal = 'ENT-002'
const handoff = 'Modify.ReassignExecutor(Observe.Detect(Identity="ENT-002").First)'

it.each([
  ['Wood', '0.020', 0.48, 50_000, 10],
  ['Iron', '0.005', 1.574, 300_000, 60],
] as const)('calibrates the reference %s geometry through the spell runtime', (material, height, kg, joules, me) => {
  const world = scenario()
  world.discoveries = [material]
  const source = `M=Observe.Material("${material}")
X=Create(M,Geometry=Cuboid(1,0.04,${height}))
Modify(X.Mass,${kg * 1.5})`
  const preview = estimateProgram(compile(source), world)
  const vm = run(source, world)
  expect(vm.consumption).toEqual(preview.consumption)
  const create = vm.logs.find(l => l.details?.operation === 'Create')!.details!
  expect(create.quantity).toBeCloseTo(kg, 12)
  expect(create.componentsJ.materialization).toBeCloseTo(joules, 9)
  expect(create.supplyME).toBeCloseTo(me, 12)
  expect(create.actual).toBeCloseTo(me + 1.6, 12)
  const resize = vm.logs.find(l => l.details?.operation === 'Modify')!.details!
  expect(resize.componentsJ.materialization).toBeCloseTo(joules / 2, 8)
  expect(world.entities[vm.variables.get('X').id].provenance).toEqual({ origin: 'temporary', supplier: caster })
})

it('charges the configured material coefficient and executor efficiency for a custom reference cast', () => {
  const world = scenario()
  world.discoveries = ['Wood']
  world.rules = structuredClone(defaultSettings)
  world.rules.materials.Wood.MaterializationJPerKg = 25_000
  world.entities[caster].Energy!.Efficiency = 0.5
  const vm = run('Create(Observe.Material("Wood"),Mass=0.48)', world)
  const create = vm.logs.find(l => l.details?.operation === 'Create')!.details!
  expect(create).toMatchObject({ physicalJ: 12_000, supplyME: 4.8 })
})

it('keeps the original supplier across handoff and gives a scanned copy its own payer', () => {
  const vm = run(`A=Create(Water)
B=Observe.Scan(A)
R=Temporal.Record(A)
${handoff}
Modify.Transform(A,Cube(0.1))
Temporal.Reverse(R)
C=Create(B)
F=Create(Fire)
E=Create(Energy)`)
  const value = (key: string) => vm.world.entities[vm.variables.get(key).id]
  expect(value('A').provenance).toEqual({ origin: 'temporary', supplier: caster })
  expect(value('C').provenance).toEqual({ origin: 'temporary', supplier: crystal })
  expect(value('F').provenance).toBeUndefined()
  expect(value('E').provenance).toBeUndefined()
  expect(vm.variables.get('B').data).not.toHaveProperty('provenance')
  expect(vm.variables.get('R').data).not.toHaveProperty('provenance')
})

it('tracks new kilograms separately when two suppliers grow world matter, including temporal regrowth', () => {
  const world = scenario(), e = world.entities['ENT-003']
  expect(e.provenance).toEqual({ origin: 'world' })
  run(`X=Observe.Detect(Name="Water sample").First
Modify(X.Mass,2)
${handoff}
Modify(X.Quantity,30)
Modify(X.Mass,2.5)`, world)
  expect(e.provenance).toEqual({ origin: 'world', additions: [
    { supplier: caster, massKg: 1 }, { supplier: crystal, massKg: 0.5 },
  ] })
  expect(validateWorld(JSON.parse(JSON.stringify(world)))).toEqual(world)
  run(`X=Observe.Detect(Name="Water sample").First
Modify(X.Mass,1)
R=Temporal.Record(X)
Modify(X.Mass,0.5)
Temporal.Reverse(R)`, world)
  expect(e.provenance).toEqual({ origin: 'world', additions: [{ supplier: caster, massKg: 0.5 }] })
})

it('keeps a deleted supplier identity on save and treats old unmarked matter as legacy', () => {
  const world = scenario()
  const vm = run(handoff + '\nX=Create(Water)', world)
  const id = vm.variables.get('X').id
  run('Destroy(Observe.Detect(Identity="ENT-002").First)', world)
  const saved = JSON.parse(JSON.stringify(world))
  delete saved.provenanceVersion
  delete saved.entities['ENT-003'].provenance
  validateWorld(saved)
  expect(saved.entities[id].provenance).toEqual({ origin: 'temporary', supplier: crystal })
  expect(saved.entities['ENT-003'].provenance).toEqual({ origin: 'legacy' })
  expect(saved.provenanceVersion).toBe(1)
  expect(validateWorld(structuredClone(saved))).toEqual(saved)
  expect(physical(saved.entities[id])).not.toHaveProperty('provenance')
})

it('round-trips supplier IDs in the numeric formats accepted by scenario import', () => {
  const world = scenario()
  const mage = world.entities[caster]
  delete world.entities[caster]
  mage.Identity = 'ENT-1'
  world.entities[mage.Identity] = mage
  world.executor = mage.Identity
  const vm = run('X=Create(Water)', validateWorld(world))
  const saved = validateWorld(JSON.parse(JSON.stringify(world)))
  expect(saved.entities[vm.variables.get('X').id].provenance).toEqual({ origin: 'temporary', supplier: 'ENT-1' })
})

it.each([undefined, { origin: 'temporary' }, { origin: 'temporary', supplier: 'ENT-999' },
  { origin: 'world', supplier: caster }, { origin: 'world', additions: [{ supplier: caster, massKg: 1000 }] },
])('rejects incomplete or inconsistent provenance in a marked save', invalid => {
  const world = scenario()
  Object.assign(world.entities['ENT-003'], { provenance: invalid })
  const before = structuredClone(world)
  expect(() => validateWorld(world)).toThrow()
  expect(world).toEqual(before)
})

it('keeps provenance and balances intact when a materialization cannot be funded', () => {
  const world = scenario()
  world.discoveries = ['Iron']
  const source = 'X=Create(Observe.Material("Iron"),Mass=0.1)'
  const paid = run(source, structuredClone(world))
  const failed = new Machine(compile(source + '\nModify(X.Mass,100)'), world).run()
  expect(failed.reason).toMatch(/reserve|output/)
  expect(failed.world).toEqual(paid.world)
  expect(failed.consumption).toEqual(paid.consumption)
})

it('removes ownership from imported blueprints and rejects an ordinary material disguised as energy', () => {
  const world = scenario()
  const source = physical(world.entities['ENT-003'])
  world.blueprints = { sample: Object.assign(source, { provenance: { origin: 'world' } }) }
  validateWorld(world)
  expect(world.blueprints.sample).not.toHaveProperty('provenance')
  const vm = run('X=Create(Observe.Blueprint("sample"))', world)
  expect(world.entities[vm.variables.get('X').id].provenance).toEqual({ origin: 'temporary', supplier: caster })
  world.blueprints.sample.kind = 'energy'
  const paid = run('B=Observe.Blueprint("sample")', structuredClone(world))
  const rejected = new Machine(compile('B=Observe.Blueprint("sample")\nCreate(B)'), world).run()
  expect(rejected.reason).toContain('Blueprint category conflicts')
  expect(world).toEqual(paid.world)
})

it('migrates the old Wood and Iron preset once while retaining custom values and absent entries', () => {
  const settings = structuredClone(defaultSettings)
  settings.materialRegistryVersion = 1
  settings.materials.Wood.MaterializationJPerKg = 5000
  settings.materials.Wood.Density = 650
  settings.materials.Iron.MaterializationJPerKg = 0
  validateSettings(settings)
  expect(settings.materials.Wood).toMatchObject({ Density: 650,
    MaterializationJPerKg: defaultSettings.materials.Wood.MaterializationJPerKg })
  expect(settings.materials.Iron.MaterializationJPerKg).toBe(0)
  settings.materials.Wood.MaterializationJPerKg = 5000
  delete settings.materials.Iron
  expect(validateSettings(structuredClone(settings))).toEqual(settings)
})
