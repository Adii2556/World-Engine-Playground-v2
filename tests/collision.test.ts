import { expect, it } from 'vitest'
import { defaultSettings } from '../src/engine/costs'
import { compile } from '../src/language/compiler'
import { Machine } from '../src/engine/runtime'
import { validateWorld } from '../src/playground/storage'
import { defaultBody } from '../src/world/geometry'
import { add, newWorld, pool, type Vec, type World } from '../src/world/model'
import { advance } from '../src/world/simulation'
import type { Impact } from '../src/world/collision'

function lab(strength = 120) {
  const w = newWorld('Impact laboratory')
  w.rules = structuredClone(defaultSettings)
  Object.assign(w.rules.materials.Ground, { Density: 1, Mass: 1, CompressiveStrengthPa: strength, StabilizationWPerKg: 5000 })
  return w
}
function cube(w: World, x: number, velocity: Vec = [0, 0, 0], mass = 1, y = 0) {
  const material = w.rules!.materials.Ground
  const body = defaultBody(material, { Geometry: { tag: 'geometry', shape: 'Cube', dims: { Length: 1 } }, Mass: mass })
  const e = add(w, 'Specimen', 'Ground', [x, y, 0], material, body)
  e.Velocity = velocity
  return e
}
function step(w: World, seconds: number) {
  const impacts: Impact[] = []
  const losses = advance(w, seconds, w.rules, impact => impacts.push(impact))
  return { impacts, losses }
}
const reload = (w: World) => validateWorld(JSON.parse(JSON.stringify(w)))

it('finds first swept contact and accounts for momentum, dissipated energy, time and damage', () => {
  const w = lab(), a = cube(w, 0, [2, 0, 0]), b = cube(w, 3)
  const { impacts, losses } = step(w, 3)
  expect(losses).toEqual([])
  expect(impacts).toHaveLength(1)
  expect(impacts[0]).toMatchObject({ a: a.Identity, b: b.Identity, time: 1, normal: [1, 0, 0],
    relativeSpeed: 2, impulseNs: 1, impactEnergyJ: 1, duration: 0.01, forceN: 100, repeatedContact: false })
  expect(a.Velocity).toEqual([1, 0, 0])
  expect(b.Velocity).toEqual([1, 0, 0])
  expect(a.Position).toEqual([4, 0, 0])
  expect(b.Position).toEqual([5, 0, 0])
  for (const e of [a, b]) expect(e.Condition).toBeCloseTo(1 - 0.15 * ((100 / 120 - 0.3) / 0.7) ** 2)
  expect(w.collisionContacts).toEqual([[a.Identity, b.Identity]])
})

it('conserves normal momentum for unequal masses and retains tangential motion', () => {
  const w = lab(1e6), a = cube(w, 0, [3, 0.2, 0], 2), b = cube(w, 3, [-1, 0.2, 0])
  const { impacts } = step(w, 1)
  expect(impacts[0].time).toBe(0.5)
  expect(impacts[0].impulseNs).toBeCloseTo(8 / 3)
  expect(impacts[0].impactEnergyJ).toBeCloseTo(16 / 3)
  expect(a.Velocity[0]).toBeCloseTo(5 / 3)
  expect(b.Velocity).toEqual(a.Velocity)
  expect(a.Velocity[1]).toBe(0.2)
  expect(a.Condition).toBe(1)
  expect(b.Condition).toBe(1)
})

it('detects fast crossing without tunneling and preserves broken permanent material', () => {
  const w = lab(), a = cube(w, 0, [1000, 0, 0]), b = cube(w, 10)
  const { impacts } = step(w, 0.1)
  expect(impacts).toHaveLength(1)
  expect(impacts[0].time).toBeCloseTo(0.009)
  expect(w.entities[a.Identity]).toBe(a)
  expect(w.entities[b.Identity]).toBe(b)
  expect(a.Condition).toBe(0)
  expect(b.Condition).toBe(0)
  expect(a.Mass + b.Mass).toBe(2)
  expect(b.Position[0] - a.Position[0]).toBeCloseTo(1)
})

it('applies impact damage to actual spell-created and reconstructed objects, retaining momentum and billing only up to failure', () => {
  const w = lab()
  const caster = add(w, 'Caster', 'Human', [100, 0, 0], { ...w.rules!.materials.Ground, kind: 'living' })
  caster.Energy = pool(200)
  caster.Energy.Replenishment = 0
  w.executor = caster.Identity
  const stock = cube(w, 10)
  stock.Name = 'Stock'
  const vm = new Machine(compile(`S=Observe.Detect(Name="Stock").First
T=Create(Ground,Position=(0,0,0),Velocity=Right*2,Geometry=Cube(1))
P=Create(Ground,Position=(2,0,0),RawMaterials=[S],Geometry=Cube(1))`), w).run()
  expect(vm.state, vm.reason).toBe('finished')
  const t = w.entities[vm.variables.get('T').id], p = w.entities[vm.variables.get('P').id]
  const before = caster.Energy.Current
  const { impacts, losses } = step(w, 2)
  expect(losses).toEqual([])
  expect(impacts).toHaveLength(1)
  expect(impacts[0].time).toBe(0.5)
  expect(w.entities[t.Identity]).toBeUndefined()
  expect(p).toMatchObject({ provenance: { origin: 'reconstructed' }, Mass: 1, Velocity: [1, 0, 0], Position: [3.5, 0, 0] })
  expect(p.Condition).toBeGreaterThan(0)
  expect(w.stabilizationPaid![caster.Identity]).toBeCloseTo(0.5)
  expect(caster.Energy.Current).toBeCloseTo(before - 0.5)
  expect(w.collisionContacts).toBeUndefined()
})

it('turns a paid ApplyForce impulse into a later impact without charging for momentum transfer again', () => {
  const w = lab(), caster = add(w, 'Caster', 'Human', [100, 0, 0], { ...w.rules!.materials.Ground, kind: 'living' })
  caster.Energy = pool(200)
  caster.Energy.Replenishment = 0
  w.executor = caster.Identity
  const a = cube(w, 0), b = cube(w, 2)
  a.Name = 'Pushed'
  const vm = new Machine(compile('A=Observe.Detect(Name="Pushed").First\nModify.ApplyForce(A,Right*2,1)'), w).run()
  expect(vm.state, vm.reason).toBe('finished')
  expect(a.Velocity).toEqual([2, 0, 0])
  const afterCast = caster.Energy.Current
  expect(step(w, 1).impacts[0]).toMatchObject({ impulseNs: 1, impactEnergyJ: 1 })
  expect(a.Velocity).toEqual([1, 0, 0])
  expect(b.Velocity).toEqual([1, 0, 0])
  expect(caster.Energy.Current).toBe(afterCast)
})

it('does not repeat damage during continued contact across clock steps and save/load, but damages on recontact', () => {
  const w = lab(), a = cube(w, 0, [2, 0, 0]), b = cube(w, 2)
  step(w, 0.5)
  const condition = a.Condition, saved = reload(w)
  const x = saved.entities[a.Identity], y = saved.entities[b.Identity]
  for (let i = 0; i < 10; i++) expect(step(saved, 0.1).impacts).toEqual([])
  expect(x.Condition).toBe(condition)
  x.Velocity = [3, 0, 0]
  const again = step(saved, 0.1).impacts
  expect(again).toHaveLength(1)
  expect(again[0]).toMatchObject({ repeatedContact: true, loads: [] })
  expect(x.Condition).toBe(condition)
  x.Velocity = [-1, 0, 0]
  y.Velocity = [1, 0, 0]
  step(saved, 0.5)
  expect(saved.collisionContacts).toBeUndefined()
  x.Velocity = [3, 0, 0]
  const recontact = step(saved, 0.6).impacts
  expect(recontact).toHaveLength(1)
  expect(recontact[0].repeatedContact).toBe(false)
  expect(x.Condition).toBeLessThan(condition)
})

it('resolves simultaneous impacts in deterministic order across entity insertion orders and split steps', () => {
  const initial = lab(), a = cube(initial, -2, [1, 0, 0]), b = cube(initial, 0), c = cube(initial, 2, [-1, 0, 0])
  const full = reload(initial), split = reload(initial)
  split.entities = Object.fromEntries(Object.entries(split.entities).reverse())
  const whole = step(full, 2).impacts
  const parts = [...step(split, 1).impacts, ...step(split, 1).impacts]
  expect(parts).toEqual(whole)
  expect(whole.filter(i => !i.repeatedContact).map(i => [i.a, i.b])).toEqual([[a.Identity, b.Identity], [b.Identity, c.Identity]])
  for (const id of [a.Identity, b.Identity, c.Identity]) {
    expect(full.entities[id].Velocity[0]).toBeCloseTo(0, 10)
    expect(split.entities[id]).toEqual(full.entities[id])
  }
})

it('handles contact patch geometry and excludes crossing paths that never overlap', () => {
  const w = lab(), a = cube(w, 0, [2, 0, 0]), b = cube(w, 2, [0, 0, 0], 1, 0.5)
  const impact = step(w, 1).impacts[0]
  expect(impact.loads.map(l => l.load.contactAreaM2)).toEqual([0.5, 0.5])
  expect(a.Condition).toBe(0)
  expect(b.Condition).toBe(0)
  const missed = lab(), moving = cube(missed, 0, [10, 0, 0]), distant = cube(missed, 2, [0, 0, 0], 1, 1.1)
  expect(step(missed, 1).impacts).toEqual([])
  expect(moving.Position).toEqual([10, 0, 0])
  expect(distant.Condition).toBe(1)
})

it('excludes non-solid, isolated, and nonclassical objects from the baseline collision model', () => {
  const w = lab(), moving = cube(w, 0, [10, 0, 0])
  add(w, 'Water', 'Water', [2, 0, 0])
  cube(w, 4).isolated = true
  cube(w, 6).TimeRate = 0
  cube(w, 8).scale = 2
  expect(step(w, 1).impacts).toEqual([])
  expect(moving.Position).toEqual([10, 0, 0])
})

it('validates stored contact pair identities and uniqueness', () => {
  const w = lab(), a = cube(w, 0, [2, 0, 0]), b = cube(w, 2)
  step(w, 0.5)
  expect(reload(w).collisionContacts).toEqual([[a.Identity, b.Identity]])
  for (const contacts of [[[a.Identity, a.Identity]], [[a.Identity, 'ENT-999']], [[b.Identity, a.Identity]],
      [[a.Identity, b.Identity], [a.Identity, b.Identity]]]) {
    const bad = structuredClone(w)
    bad.collisionContacts = contacts as [string, string][]
    expect(() => reload(bad)).toThrow('Invalid collision contact pair')
  }
})
