import { expect, it } from 'vitest'
import { defaultSettings, validateSettings } from '../src/engine/costs'
import { estimateProgram, Machine } from '../src/engine/runtime'
import { compile } from '../src/language/compiler'
import { scenario } from '../src/scenarios/library'

function run(source: string, world = scenario()) {
  const vm = new Machine(compile(source), world).run()
  expect(vm.state, vm.reason).toBe('finished')
  return vm
}

function operations(vm: Machine, name: string) {
  return vm.logs.filter(entry => entry.kind === 'operation' && entry.details?.operation === name)
    .map(entry => entry.details!)
}

it.each([
  // Each boundary belongs to the higher phase. Columns are work and heat removed (J).
  [40, 840, 0, 0],
  [100, 3360, 22600, 0],
  [-10, 315, 835, 4600],
])('prices 10 g of Water at %s °C equally on creation and later conditioning', (temperature, sensible, latent, removed) => {
  const direct = run('X=Create(Water,Mass=0.01,Temperature=' + temperature + ')')
  const staged = run('X=Create(Water,Mass=0.01)\nModify(X.Temperature,' + temperature + ')')
  const quote = operations(direct, 'Create')[0]
  expect(quote.componentsJ.thermal).toBeCloseTo(sensible)
  expect(quote.componentsJ.phaseChange ?? 0).toBeCloseTo(latent)
  expect(quote.heatRemovedJ).toBeCloseTo(removed)
  expect(direct.consumption.physicalJ).toBeCloseTo(staged.consumption.physicalJ, 10)
  expect(staged.consumption.heatRemovedJ).toBeCloseTo(removed)
})

it('charges fusion and vaporization once per crossing and accounts for the reverse heat flow', () => {
  const vm = run(`X=Create(Water,Mass=0.01,Temperature=-1)
Modify(X.Temperature,0)
Modify(X.Temperature,1)
Modify(X.Temperature,100)
Modify(X.Temperature,100)
Modify(X.Temperature,-1)`)
  const [melt, liquid, boil, noop, cool] = operations(vm, 'Modify')
  expect(melt.componentsJ.phaseChange).toBe(3340)
  expect(liquid.componentsJ.phaseChange).toBeUndefined()
  expect(boil.componentsJ.phaseChange).toBe(22600)
  expect(noop.physicalJ).toBe(0)
  expect(cool.heatRemovedJ).toBeCloseTo(0.01 * (4200 * 101 + 334000 + 2260000))
  expect(cool.physicalJ).toBeCloseTo(cool.heatRemovedJ * 0.25)
  expect(cool.actual).toBeGreaterThan(0)
})

it('conditions blueprint copies, new mass in a hot body and temporal restoration', () => {
  const vm = run(`X=Create(Water,Mass=0.01,Temperature=110)
B=Observe.Scan(X)
Y=Create(B)
Modify(X.Mass,0.02)
R=Temporal.Record(X)
Modify(X.Temperature,20)
Temporal.Reverse(R)`)
  const [original, copy] = operations(vm, 'Create')
  const growth = operations(vm, 'Modify')[0]
  expect(copy.componentsJ).toEqual(original.componentsJ)
  expect(growth.componentsJ).toEqual(original.componentsJ)
  const restore = operations(vm, 'Temporal.Reverse')[0]
  expect(restore.componentsJ.thermal).toBeCloseTo(original.componentsJ.thermal * 2)
  expect(restore.componentsJ.phaseChange).toBeCloseTo(original.componentsJ.phaseChange * 2)
})

it('uses the configured heat capacity, reference temperature and cooling ratio in both preview and execution', () => {
  const world = scenario()
  world.rules = structuredClone(defaultSettings)
  Object.assign(world.rules.materials.Water, { Temperature: 30, SpecificHeatJPerKgK: 1000, CoolingWorkRatio: 0.5 })
  world.entities[world.executor].Energy!.Efficiency = 0.25
  const program = compile('Create(Water,Mass=0.1,Temperature=20)')
  const before = structuredClone(world)
  const preview = estimateProgram(program, world)
  expect(world).toEqual(before)
  const vm = new Machine(program, world).run()
  const quote = operations(vm, 'Create')[0]
  expect(quote).toMatchObject({ componentsJ: { materialization: 500, thermal: 500 },
    physicalJ: 1000, heatRemovedJ: 1000, supplyME: 0.8 })
  expect(vm.spent).toBe(preview.spent)
  expect(vm.consumption).toEqual(preview.consumption)
})

it('uses Iron phase boundaries and latent heats for a discovered material', () => {
  const world = scenario()
  world.discoveries = ['Iron']
  const vm = run('I=Create(Observe.Material("Iron"),Mass=0.001,Temperature=2900)', world)
  const quote = operations(vm, 'Create')[0]
  expect(quote.componentsJ.thermal).toBeCloseTo(0.001 * 450 * (2900 - 20))
  expect(quote.componentsJ.phaseChange).toBeCloseTo(0.001 * (250_000 + 6_100_000))
})

it('applies the shipped fire domain and default exponent when loading older revision 1 settings', () => {
  const world = scenario()
  world.rules = structuredClone(defaultSettings)
  const fire = world.rules.materials.Fire
  delete fire.PhenomenonTemperatureExponent
  delete fire.MinTemperatureC
  delete fire.MaxTemperatureC
  validateSettings(world.rules)
  const vm = new Machine(compile('F=Create(Fire,Radius=0.2,Temperature=1473.15)\nModify(F.Temperature,20000000000)'), world)
  while (vm.active && !vm.variables.has('F')) vm.step()
  const quote = operations(vm, 'Create')[0]
  expect(quote.physicalJ).toBeCloseTo(4 * Math.PI * 0.2 ** 2 * 5000 * 4, 8)
  const before = structuredClone(world), paid = vm.spent
  vm.run()
  expect(vm.reason).toContain('Unsupported physical state')
  expect(world).toEqual(before)
  expect(vm.spent).toBe(paid)
})

it('prices fire by true area and Kelvin intensity on creation, resizing and heating', () => {
  const world = scenario()
  world.rules = structuredClone(defaultSettings)
  Object.assign(world.rules.materials.Fire, { PhenomenonTemperatureExponent: 3, PhenomenonJPerM2: 2000 })
  const hot = 2 * (600 + 273.15) - 273.15
  const vm = run(`A=Create(Fire,Radius=0.2)
Modify.Transform(A,Sphere(0.4))
Modify(A.Temperature,${hot})
B=Create(Fire,Radius=0.4,Temperature=${hot})
Modify(B.Temperature,600)`, world)
  const [reference, direct] = operations(vm, 'Create')
  const resize = operations(vm, 'Modify.Transform')[0]
  const [heating, cooling] = operations(vm, 'Modify')
  const base = 4 * Math.PI * 0.2 ** 2 * 2000
  expect(reference.componentsJ).toEqual({ phenomenon: expect.closeTo(base, 9) })
  expect(reference.physicalJ + resize.physicalJ).toBeCloseTo(4 * base, 9)
  expect(direct.physicalJ).toBeCloseTo(4 * 8 * base, 9)
  expect(reference.physicalJ + resize.physicalJ + heating.physicalJ).toBeCloseTo(direct.physicalJ, 9)
  expect(cooling.heatRemovedJ).toBeCloseTo(heating.physicalJ, 9)
  expect(cooling.physicalJ).toBe(0)
})

it.each(['Water,Temperature=-274', 'Water,Temperature=9000', 'Fire,Temperature=20000000000',
  'Fire,Temperature=20', 'Energy,Temperature=300'])('rejects unsupported creation of %s atomically', args => {
  const world = scenario(), before = structuredClone(world)
  const vm = new Machine(compile('Create(' + args + ')'), world).run()
  expect(vm.reason).toContain('Unsupported physical state')
  expect(vm.spent).toBe(0)
  expect(world).toEqual(before)
})

it.each(['out of range', 'unmodeled transition', 'missing heat capacity', 'exhaustion'])('preserves a paid prefix on thermal failure from %s', reason => {
  const world = scenario()
  world.rules = structuredClone(defaultSettings)
  if (reason === 'unmodeled transition') delete world.rules.materials.Water.VaporizationJPerKg
  if (reason === 'missing heat capacity') delete world.rules.materials.Water.SpecificHeatJPerKgK
  const target = reason === 'out of range' ? 10000 : 100
  const vm = new Machine(compile('X=Create(Water)\nModify(X.Temperature,' + target + ')'), world)
  while (vm.active && !vm.variables.has('X')) vm.step()
  const before = structuredClone(world), ledger = structuredClone(vm.consumption)
  vm.run()
  expect(vm.reason).toMatch(reason === 'exhaustion' ? /reserve|output/ : /Unsupported physical state/)
  expect(world).toEqual(before)
  expect(vm.consumption).toEqual(ledger)
})

it('validates the configured temperature domain, exponent and cooling ratio', () => {
  for (const override of [{ MinTemperatureC: -274 }, { MaxTemperatureC: 20_000_000_000 },
    { MinTemperatureC: 900, MaxTemperatureC: 800 }, { PhenomenonTemperatureExponent: 1 }, { CoolingWorkRatio: 0 }]) {
    const settings = structuredClone(defaultSettings)
    Object.assign(settings.materials.Fire, override)
    expect(() => validateSettings(settings)).toThrow()
  }
})
