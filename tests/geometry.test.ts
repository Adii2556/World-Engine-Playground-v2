import { expect, it } from 'vitest'
import { Machine } from '../src/engine/runtime'
import { compile } from '../src/language/compiler'
import { validateWorld } from '../src/playground/storage'
import { scenario } from '../src/scenarios/library'
import { measure } from '../src/world/geometry'
import { physical } from '../src/world/model'

function cast(source: string, world = scenario()) {
  const vm = new Machine(compile(source), world).run()
  expect(vm.state, vm.reason).toBe('finished')
  return vm
}

it.each([
  ['Sphere(2)', 16 * Math.PI, 32 * Math.PI / 3],
  ['Cube(2)', 24, 8],
  ['Cuboid(2,3,4)', 52, 24],
  ['Cylinder(2,3)', 20 * Math.PI, 12 * Math.PI],
  ['Cone(2,3)', 2 * Math.PI * (2 + Math.sqrt(13)), 4 * Math.PI],
  ['Plane(2,3)', 6, 0],
] as const)('measures %s in square and cubic metres', (shape, area, volume) => {
  const vm = cast('X=Create(Air,Geometry=' + shape + ')\nA=Observe(X.Area)\nV=Observe(X.Volume)\nM=Observe(X.Mass)')
  expect(vm.variables.get('A')).toBeCloseTo(area, 12)
  expect(vm.variables.get('V')).toBeCloseTo(volume, 12)
  expect(vm.variables.get('M')).toBeCloseTo(1.225 * volume, 12)
})

it('scales matter cubically while fire retains its effective mass', () => {
  const vm = cast('A=Create(Water,Radius=0.1)\nB=Create(Water,Diameter=0.4)\nF=Create(Fire,Radius=0.1)\nG=Create(Fire,Radius=0.2)')
  const get = (name: string) => vm.world.entities[vm.variables.get(name).id]
  expect(get('B').Mass / get('A').Mass).toBeCloseTo(8, 12)
  expect(get('G').Mass).toBe(get('F').Mass)
  expect(measure(get('G').Geometry).Area / measure(get('F').Geometry).Area).toBeCloseTo(4)
})

it('resolves mass aliases, density and aspect ratios through creation and edits', () => {
  const world = scenario()
  world.entities[world.executor].Energy!.Output = 150
  const vm = cast(`X=Create(Water,Geometry=Cuboid(1,2,3),Quantity=100)
D=Observe(X.Density)
Modify(X.Quantity,800)
L=Observe(X.Length)
Modify(X.Density,1)
M=Observe(X.Mass)
Modify(X.Geometry,Cube(2))
Modify.Transform(X,Cuboid(2,3,4))
Q=Observe(X.Quantity)
Y=Create(Observe.Scan(X),Mass=3)
V=Observe(Y.Volume)
Z=Create(Water,Geometry=Cube(1),Density=10,Mass=10)`, world)
  expect(vm.variables.get('D')).toBeCloseTo(10 / 6)
  expect(vm.variables.get('L')).toBeCloseTo(2)
  expect(vm.variables.get('M')).toBeCloseTo(48)
  expect(vm.variables.get('Q')).toBe(240)
  expect(vm.variables.get('V')).toBeCloseTo(3)
  const y = vm.world.entities[vm.variables.get('Y').id]
  expect(y.Geometry.dims).toEqual({ Length: 1, Width: 1.5, Height: 2 })
})

it('keeps zero amounts consistent and supports regrowing collapsed solids', () => {
  const vm = cast(`X=Create(Water,Mass=0)
V=Observe(X.Volume)
Modify(X.Quantity,100)
M=Observe(X.Mass)
Modify.Transform(X,Plane(2,3))
Q=Observe(X.Quantity)
Modify(X.Geometry,Cube(0.1))
R=Observe(X.Mass)`)
  expect(vm.variables.get('V')).toBe(0)
  expect(vm.variables.get('M')).toBe(10)
  expect(vm.variables.get('Q')).toBe(0)
  expect(vm.variables.get('R')).toBeCloseTo(1)
})

it.each([
  'Create(Water,Geometry=Cube(1),Density=1,Quantity=20)',
  'Create(Water,Geometry=Plane(1,2),Mass=1)',
  'Create(Water,Density=0,Mass=1)',
  'Create(Water,Radius=Pow(10,120))',
  'Create(Water,Radius=Pow(10,-120))',
])('rejects %s before debit or allocation', source => {
  const world = scenario(), before = structuredClone(world)
  const vm = new Machine(compile(source), world).run()
  expect(vm.state).toBe('failed')
  expect(vm.spent).toBe(0)
  expect(world.next).toBe(before.next)
  expect(world.entities).toEqual(before.entities)
})

it('charges gained kilograms across growth, transformation and temporal restoration', () => {
  const vm = cast(`X=Create(Water,Geometry=Cube(1),Density=1)
Modify(X.Mass,2)
Modify.Transform(X,Cube(2))
S=Temporal.Record(X)
Modify(X.Density,0.25)
Temporal.Reverse(S)`)
  for (const [name, gain] of [['Modify.Transform', 6], ['Temporal.Reverse', 6]] as const) {
    const entry = vm.logs.find(l => l.details?.operation === name)!.details!
    expect(entry.quantity).toBeCloseTo(gain, 12)
    expect(entry.componentsJ.materialization).toBeCloseTo(gain * 5_000, 12)
    expect(entry.breakdown.quantity).toBe(0)
  }
  const world = scenario(), target = world.entities['ENT-003'], before = structuredClone(target)
  const failed = new Machine(compile('Modify.Transform(Observe.Search(Name="Water sample").First,Cube(10))'), world).run()
  expect(failed.reason).toMatch(/reserve|output/)
  expect(target).toEqual(before)
})

it('migrates old entities and blueprints once and rejects inconsistent revision 1 saves', () => {
  const w = scenario(), water = w.entities['ENT-003'], ground = w.entities['ENT-004']
  delete w.geometryVersion
  water.Geometry = { tag: 'geometry', shape: 'Sphere', dims: { Radius: 0.5 } }
  ground.Geometry = { tag: 'geometry', shape: 'Plane', dims: { Length: 2, Width: 3 } }
  w.blueprints = { OldSample: physical(water) }
  const pool = structuredClone(w.entities[w.executor].Energy)
  validateWorld(w)
  expect(w.geometryVersion).toBe(1)
  expect(water.Mass).toBe(1)
  expect(water.Density).toBe(1000)
  expect(measure(water.Geometry).Volume).toBeCloseTo(0.001, 12)
  expect(w.blueprints.OldSample.Geometry).toEqual(water.Geometry)
  expect(ground.Geometry.shape).toBe('Cuboid')
  expect(ground.Geometry.dims.Height).toBeCloseTo(ground.Mass / ground.Density / 6, 12)
  expect(w.entities[w.executor].Energy).toEqual(pool)
  expect(validateWorld(JSON.parse(JSON.stringify(w)))).toEqual(w)
  water.Mass *= 2
  expect(() => validateWorld(w)).toThrow('conflicts')
})

it('preserves positive mass from legacy zero-density solids and planes', () => {
  const world = scenario()
  delete world.geometryVersion
  const solid = world.entities['ENT-003'], plane = world.entities['ENT-004']
  solid.Density = plane.Density = 0
  solid.Geometry = { tag: 'geometry', shape: 'Cube', dims: { Length: 2 } }
  plane.Geometry = { tag: 'geometry', shape: 'Plane', dims: { Length: 2, Width: 4 } }
  validateWorld(world)
  expect(solid).toMatchObject({ Mass: 1, Density: 1 / 8 })
  expect(plane).toMatchObject({ Mass: 2, Density: 2 / 8, Geometry: { shape: 'Cuboid', dims: { Height: 1 } } })
})

it('rejects malformed saved dimensions without partly migrating earlier entities', () => {
  const world = scenario()
  delete world.geometryVersion
  world.entities['ENT-003'].Geometry.dims.Radius = 0.5
  world.entities['ENT-004'].Geometry = { tag: 'geometry', shape: 'Cuboid', dims: { Length: 2 } }
  const before = structuredClone(world)
  expect(() => validateWorld(world)).toThrow('dimensions')
  expect(world).toEqual(before)
})
