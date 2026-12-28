import { expect, it } from 'vitest'
import { defaultSettings } from '../src/engine/costs'
import { estimateProgram, Machine } from '../src/engine/runtime'
import { compile } from '../src/language/compiler'
import { validateWorld } from '../src/playground/storage'
import { scenario } from '../src/scenarios/library'
import { add, defaults, physical, type World } from '../src/world/model'
import { advance } from '../src/world/simulation'

function run(w: World, source: string) {
  const vm = new Machine(compile(source), w).run()
  expect(vm.state, vm.reason).toBe('finished')
  return vm
}
function fail(w: World, prefix: string, operation: string, reason: RegExp) {
  const paid = run(structuredClone(w), prefix)
  const vm = new Machine(compile(prefix + '\n' + operation), w).run()
  expect(vm.reason).toMatch(reason)
  expect(w).toEqual(paid.world)
  expect(vm.spent).toBe(paid.spent)
}
const reload = (w: World) => validateWorld(JSON.parse(JSON.stringify(w)))
const stock = 'S=Observe.Detect(Name="Water sample").First'

it.each(['Ingestion', 'Absorption', 'Injection', 'Incorporation'])(
  'discards temporary kilograms at the explicit %s boundary while external overlap alone is allowed', mode => {
    const w = scenario(), body = w.entities[w.executor]
    body.Energy!.Replenishment = 0
    body.Condition = 0.7
    const created = run(w, 'T=Create(Water,Mass=1,Name="Temporary",Position=Observe(Self.Position))')
    const t = w.entities[created.variables.get('T').id], mass = body.Mass
    advance(w, 0.1)
    expect(w.entities[t.Identity]).toBe(t)
    const before = body.Energy!.Current
    const prefix = 'T=Observe.Detect(Name="Temporary").First'
    const cast = run(w, prefix + '\nN=Modify.Incorporate(Self,T,"' + mode + '",0.25)')
    expect(cast.variables.get('N')).toBe(0)
    expect(t.Mass).toBe(0.75)
    expect(t.provenance).toEqual({ origin: 'temporary', supplier: body.Identity })
    expect(body.Mass).toBe(mass)
    expect(body.Condition).toBe(0.7)
    expect(cast.logs.find(l => l.details?.incorporation)?.details?.incorporation)
      .toMatchObject({ target: body.Identity, source: t.Identity, vanishedKg: 0.25, retainedKg: 0, mode })
    run(w, prefix + '\nModify.Incorporate(Self,T,"' + mode + '")')
    expect(w.entities[t.Identity]).toBeUndefined()
    expect(body.Mass).toBe(mass)
    expect(body.Energy!.Current).toBeLessThan(before)
    expect(reload(w).entities[body.Identity].Mass).toBe(mass)
  },
)

it('consumes temporary additions first and adds only verified compatible permanent kilograms', () => {
  const w = scenario(), body = w.entities[w.executor], mass = body.Mass
  run(w, stock + '\nModify(S.Mass,2)\nModify.Incorporate(Self,S,"Absorption",0.5)')
  const s = w.entities['ENT-003']
  expect(s.Mass).toBe(1.5)
  expect(s.provenance).toEqual({ origin: 'world', additions: [{ supplier: body.Identity, massKg: 0.5 }] })
  expect(body.Mass).toBe(mass)
  const source = stock + '\nN=Modify.Incorporate(Self,S,"Incorporation",1)'
  const preview = estimateProgram(compile(source), w)
  const cast = run(w, source)
  expect(w).toEqual(preview.world)
  expect(cast.variables.get('N')).toBe(0.5)
  expect(s.Mass).toBe(0.5)
  expect(s.provenance).toEqual({ origin: 'world' })
  expect(body.Mass).toBe(mass + 0.5)
  expect(body.provenance).toEqual({ origin: 'world' })
  expect(cast.logs.find(l => l.details?.incorporation)?.details).toMatchObject({
    incorporation: { crossedKg: 1, vanishedKg: 0.5, retainedKg: 0.5 },
    componentsJ: { reconstruction: 500 },
  })
  expect(reload(w).entities[body.Identity].Mass + reload(w).entities[s.Identity].Mass).toBe(mass + 1)
})

it('rejects incompatible or unverified permanent input, excess crossing, invalid targets and unpaid incorporation atomically', () => {
  const w = scenario()
  fail(w, stock, 'Modify.Incorporate(Self,S,"Ingestion",2)', /range/)
  fail(w, stock, 'Modify.Incorporate(Self,S,"Touch")', /mode/)
  fail(w, stock, 'Modify.Incorporate(S,Self,"Absorption")', /living organism/)
  fail(w, stock, 'Modify.Incorporate(Self,Self,"Injection")', /physical input/)
  fail(w, 'G=Observe.Detect(Name="Ground sample").First', 'Modify.Incorporate(Self,G,"Incorporation")', /compatible/)
  w.entities['ENT-003'].Temperature = -1
  fail(w, stock, 'Modify.Incorporate(Self,S,"Ingestion")', /compatible/)
  w.entities['ENT-003'].Temperature = 20
  w.entities['ENT-003'].provenance = { origin: 'legacy' }
  fail(w, stock, 'Modify.Incorporate(Self,S,"Ingestion")', /compatible/)
  w.entities['ENT-003'].provenance = { origin: 'world' }
  w.entities[w.executor].Energy!.Current = w.entities[w.executor].Energy!.VitalReserve + 1
  fail(w, stock, 'Modify.Incorporate(Self,S,"Ingestion")', /reserve/)
})

it('blocks spontaneous tissue mass, quantity and temporal regrowth while still allowing healing existing condition', () => {
  const w = scenario(), living = w.entities[w.executor], mass = living.Mass
  fail(w, '', 'Modify(Self.Mass,100)', /permanent inputs/)
  fail(w, '', 'Modify(Self.Quantity,1000)', /permanent inputs/)
  fail(w, 'R=Temporal.Record(Self)\nModify(Self.Mass,60)', 'Temporal.Reverse(R)', /permanent inputs/)
  run(w, 'Modify(Self.Condition,0.8)\nModify(Self.Condition,0.9)')
  expect(living.Mass).toBe(mass - 10)
  expect(living.Condition).toBe(0.9)
})

it('keeps reshaped and phase-changed temporary matter dependent, and rejects its reconstruction', () => {
  const w = scenario()
  run(w, 'T=Create(Water,Mass=0.01,Name="Temporary")\nModify(T.Temperature,105)\nModify.Transform(T,Sphere(0.01))')
  const sample = Object.values(w.entities).find(e => e.Name === 'Temporary')!
  expect(sample.Temperature).toBe(105)
  expect(sample.provenance).toEqual({ origin: 'temporary', supplier: w.executor })
  const prefix = 'T=Observe.Detect(Name="Temporary").First'
  fail(w, prefix, 'Create(Water,Mass=0.001,RawMaterials=[T])', /permanent raw matter/)
  const mass = w.entities[w.executor].Mass
  run(w, prefix + '\nModify.Incorporate(Self,T,"Incorporation")')
  expect(w.entities[sample.Identity]).toBeUndefined()
  expect(w.entities[w.executor].Mass).toBe(mass)
})

it('creates paid temporary projections from biological scans and prevents them from becoming organisms or stock', () => {
  const w = scenario(), source = 'B=Observe.Scan(Self)\nX=Create(B,Mass=1,Name="Projection",Position=(10,0,0))'
  const vm = run(w, source), p = w.entities[vm.variables.get('X').id]
  expect(p).toMatchObject({ kind: 'projection', Mass: 1, provenance: { origin: 'temporary', supplier: w.executor } })
  expect(p.Energy).toBeUndefined()
  expect(p.discipline).toBeUndefined()
  expect(vm.logs.find(l => l.details?.operation === 'Create')?.details?.componentsJ).toMatchObject({ materialization: 5000 })
  expect(physical(p)).not.toHaveProperty('provenance')
  const prefix = 'X=Observe.Detect(Name="Projection").First'
  fail(w, prefix, 'Modify.Incorporate(X,X,"Incorporation")', /living organism/)
  fail(w, prefix, 'Create(Water,Mass=0.5,RawMaterials=[X])', /permanent raw matter/)
  run(w, prefix + '\nR=Temporal.Record(X)\nModify(X.Mass,0.5)\nTemporal.Reverse(R)')
  expect(p.Mass).toBe(1)
  const copied = run(w, prefix + '\nC=Create(Observe.Scan(X),Mass=0.5,Position=(20,0,0))')
  expect(w.entities[copied.variables.get('C').id]).toMatchObject({ kind: 'projection', provenance: p.provenance })
  w.blueprints = { Copy: Object.assign(physical(p), { provenance: { origin: 'world' }, Energy: { Current: 999 } }) }
  const saved = reload(w)
  const restored = saved.entities[p.Identity]
  expect(restored.provenance).toEqual(p.provenance)
  expect(saved.blueprints!.Copy).not.toHaveProperty('provenance')
  const imported = run(saved, 'C=Create(Observe.Blueprint("Copy"),Mass=0.5,Position=(30,0,0))')
  expect(saved.entities[imported.variables.get('C').id]).toMatchObject({ kind: 'projection', provenance: p.provenance })
  expect(saved.entities[imported.variables.get('C').id].Energy).toBeUndefined()
  run(saved, prefix + '\nModify.ReleaseStabilization(X)')
  expect(saved.entities[restored.Identity]).toBeUndefined()
})

it('charges projection upkeep and removes it on shortage or structural failure without refunds', () => {
  const w = scenario()
  const vm = run(w, 'B=Observe.Scan(Self)\nX=Create(B,Mass=1,Geometry=Cube(0.1),Position=(10,0,0),Name="Projection")')
  const id = vm.variables.get('X').id, p = w.entities[w.executor].Energy!
  p.Replenishment = 0
  const balance = p.Current
  advance(w, 1)
  expect(p.Current).toBeCloseTo(balance - 0.001)
  const loaded = reload(w)
  run(loaded, 'X=Observe.Detect(Name="Projection").First\nModify.ApplyLoad(X,100,"Compression")')
  expect(loaded.entities[id]).toBeUndefined()
  p.Current = p.VitalReserve
  advance(w, 1)
  expect(w.entities[id]).toBeUndefined()
  expect(p.Current).toBe(p.VitalReserve)
})

it('retains actual external impact damage and impulse after temporary matter disappears and across reload', () => {
  const w = scenario(0)
  const victim = add(w, 'Living specimen', 'Human', [2, 0, 0], { ...defaults.Ground, kind: 'living', Mass: 10, Temperature: 37 })
  w.rules = structuredClone(defaultSettings)
  run(w, 'T=Create(Ground,Mass=1,Geometry=Cube(0.1),Position=(0,0,0),Velocity=Right,Name="Temporary")')
  const source = Object.values(w.entities).find(e => e.Name === 'Temporary')!
  const impacts: unknown[] = []
  advance(w, 2, w.rules, impact => impacts.push(impact))
  expect(impacts).toHaveLength(1)
  expect(victim.Condition).toBeLessThan(1)
  expect(victim.Condition).toBeGreaterThan(0)
  expect(victim.Velocity[0]).toBeCloseTo(1 / 11)
  expect(victim.Mass).toBe(10)
  expect(w.entities[source.Identity]).toBe(source)
  const before = physical(victim)
  run(w, 'T=Observe.Detect(Name="Temporary").First\nModify.ReleaseStabilization(T)')
  expect(w.entities[source.Identity]).toBeUndefined()
  expect(physical(reload(w).entities[victim.Identity])).toEqual(before)
})

it('migrates old living records conservatively and rejects temporary living or untethered projection saves', () => {
  const w = scenario(), mage = w.entities[w.executor]
  delete mage.provenance
  expect(reload(w).entities[mage.Identity].provenance).toEqual({ origin: 'legacy' })
  mage.provenance = { origin: 'temporary', supplier: 'ENT-002' }
  expect(() => reload(w)).toThrow(/Living tissue/)
  mage.provenance = { origin: 'world' }
  const vm = run(w, 'X=Create(Observe.Scan(Self),Mass=1)')
  delete w.entities[vm.variables.get('X').id].provenance
  expect(() => reload(w)).toThrow(/Projections require/)
})
