import { expect, it } from 'vitest'
import { defaultSettings } from '../src/engine/costs'
import { Machine, estimateProgram } from '../src/engine/runtime'
import { compile } from '../src/language/compiler'
import { scenario } from '../src/scenarios/library'
import { formatEnergy, upkeepRequests } from '../src/playground/energy-view'
import { validateWorkspace, validateWorld } from '../src/playground/storage'
import { physical, type World } from '../src/world/model'
import { advance } from '../src/world/simulation'

const mage = 'ENT-001', crystal = 'ENT-002'
const ref = (id: string) => `Observe.Detect(Identity="${id}").First`
function run(w: World, source: string, executor = mage) {
  const vm = new Machine(compile(source), w, executor).run()
  expect(vm.state, vm.reason).toBe('finished')
  return vm
}

it('retains per-component joules across estimation, execution and detailed log eviction', () => {
  const w = scenario()
  const script = 'X=Create(Water,Mass=1,Temperature=30,Velocity=Right)\nSpatial.Expand(X,2)\nTemporal.Freeze(X)\ni=0\nwhile i<1700 { Print(i); i=i+1 }'
  const preview = estimateProgram(compile(script), w, mage, { budget: 100000 })
  const actual = run(w, script)
  expect(actual.logs.some(l => l.details?.operation === 'Create')).toBe(false)
  expect(actual.consumption).toEqual(preview.consumption)
  const ledger = actual.consumption
  expect(ledger.componentsJ).toMatchObject({ materialization: 5000, thermal: 42000,
    kinetic: 0.5, momentumControl: 1, spatial: 500, temporal: 1000 })
  expect(Object.values(ledger.componentsJ).reduce((a,b) => a+b,0)).toBeCloseTo(ledger.physicalJ)
  expect(Object.values(ledger.components).reduce((a,b) => a+b,0)).toBeCloseTo(actual.spent)
})

it('reports requested physical power and current supplier efficiency for multiple simultaneous obligations', () => {
  const w = scenario(), settings = w.rules = structuredClone(defaultSettings)
  settings.materials.Water.StabilizationWPerKg = 5000
  settings.cost.spatialScaleJPerDoubling = 5000
  settings.cost.spacetimeUpkeepPerSecond = 1
  w.entities[mage].Energy!.Replenishment = 0
  w.entities[crystal].Energy!.Efficiency = 0.5
  run(w, 'Create(Water)')
  run(w, `X=${ref('ENT-005')}\nModify(X.Mass,2)\nSpatial.Expand(X,2)`, crystal)
  const previous = structuredClone(w)
  const requests = upkeepRequests(w, settings)
  expect(w).toEqual(previous)
  expect(requests).toEqual([
    { label: 'Matter stabilization', targets: ['ENT-005'], supplier: mage, massKg: 1, powerW: 5000, rate: 1 },
    { label: 'Matter stabilization', targets: ['ENT-005'], supplier: crystal, massKg: 1, powerW: 5000, rate: 2 },
    { label: 'Spatial scale', targets: ['ENT-005'], supplier: crystal, powerW: 5000, rate: 2 },
  ])
  advance(w, 1)
  expect(w.stabilizationPaid).toEqual({ [mage]: 1, [crystal]: 2 })
  expect(w.spacetimePaid).toEqual({ [crystal]: 2 })
  delete w.entities[crystal]
  expect(upkeepRequests(w, settings).filter(x => x.supplier === crystal)).toMatchObject([
    { issue: 'Supplier unavailable' }, { issue: 'Supplier unavailable' },
  ])
  expect(formatEnergy(0.001)).toBe('0.001')
  expect(formatEnergy(0.000001)).not.toBe('0')
})

it('reports additional supply and two-anchor portal requests without exposing eligibility rules', () => {
  const w = scenario(3), settings = w.rules = structuredClone(defaultSettings)
  run(w, 'T=Create(Ground)\nModify.TransferEnergy(T,1)\nSpatial.Connect(Self,T)')
  const requests = upkeepRequests(w, settings)
  expect(requests.find(x => x.label === 'Additional supply')).toMatchObject({ supplier: mage, rate: 1, powerW: 5000 })
  expect(requests.find(x => x.label === 'Portal')).toMatchObject({ supplier: mage, targets: [mage, 'ENT-005'] })
  expect(requests.find(x => x.label === 'Additional supply')?.issue).toBeUndefined()
})

function oldWorld(name: string) {
  const w = scenario(7)
  w.name = name
  delete w.geometryVersion
  delete w.provenanceVersion
  for (const e of Object.values(w.entities)) delete e.provenance
  w.entities['ENT-003'].Geometry.dims.Radius = 0.5
  w.entities['ENT-003'].Condition = 0.65
  w.entities[mage].Energy!.Current = 100
  w.time = 3
  w.meters = { [mage]: { time: 3, input: 1, output: 2 } }
  w.blueprints = { Water: { ...physical(w.entities['ENT-003']), Energy: { Current: 1000 }, spacetime: {} } as ReturnType<typeof physical> }
  return w
}

it('migrates v2 workspace snapshots independently, preserving old physical data and custom settings', () => {
  const settings = structuredClone(defaultSettings)
  delete (settings as Partial<typeof settings>).materialRegistryVersion
  delete settings.cost.temporalRateJPerUnit
  delete settings.cost.information
  delete settings.materials.Wood
  delete settings.materials.Iron
  settings.materials.Water.StabilizationWPerKg = 0
  settings.cost.operation.Create = 0.5
  const world = oldWorld('Active'), baseline = oldWorld('Baseline'), saved = oldWorld('Saved')
  saved.rules = structuredClone(defaultSettings)
  saved.rules.cost.temporalRateJPerUnit = 0
  const data = { version: 2 as const, world, baseline, scenarios: [saved], settings,
    tabs: [{ id: 'one', source: 'Print(1)', name: 'One' }], active: 'one', library: [], font: 13 }
  const migrated = validateWorkspace(data)
  for (const snapshot of [migrated.world, migrated.baseline, ...migrated.scenarios]) {
    expect(snapshot.geometryVersion).toBe(1)
    expect(snapshot.provenanceVersion).toBe(1)
    expect(snapshot.entities['ENT-003']).toMatchObject({ Mass: 1, Condition: 0.65, provenance: { origin: 'legacy' } })
    expect(snapshot.entities[mage].Energy!.Current).toBe(100)
    expect(snapshot.meters![mage]).toEqual({ time: 3, input: 1, output: 2 })
    expect(snapshot.links).toEqual([{ a: crystal, b: 'ENT-004' }])
    expect(snapshot.blueprints!.Water).not.toHaveProperty('Energy')
    expect(snapshot.blueprints!.Water).not.toHaveProperty('spacetime')
    expect(snapshot.rules!.materialRegistryVersion).toBe(3)
    expect(snapshot.rules!.materials.Wood).toBeDefined()
  }
  expect(migrated.settings.cost.operation.Create).toBe(0.5)
  expect(migrated.world.rules!.materials.Water.StabilizationWPerKg).toBe(0)
  expect(migrated.world.rules!.cost.temporalRateJPerUnit).toBe(1000)
  expect(migrated.scenarios[0].rules!.cost.temporalRateJPerUnit).toBe(0)
  expect(migrated.world.rules).not.toBe(migrated.baseline.rules)
  expect(validateWorkspace(JSON.parse(JSON.stringify(migrated)))).toEqual(migrated)
})

it('retains scenario-specific active rules and gives standalone legacy imports their own fallback rules', () => {
  const fallback = structuredClone(defaultSettings)
  fallback.cost.spatialIsolationJ = 0
  const imported = validateWorld(oldWorld('Imported'), fallback)
  fallback.cost.spatialIsolationJ = 30
  expect(imported.rules!.cost.spatialIsolationJ).toBe(0)
  const data = { version: 2 as const, world: imported, baseline: oldWorld('Baseline'), scenarios: [],
    settings: fallback, tabs: [{ id: 'one', source: 'Print(1)', name: 'One' }], active: 'one', library: [], font: 13 }
  expect(validateWorkspace(data).settings.cost.spatialIsolationJ).toBe(0)
  expect(data.baseline.rules!.cost.spatialIsolationJ).toBe(30)
})
