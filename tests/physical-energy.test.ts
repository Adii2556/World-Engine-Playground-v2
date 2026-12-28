import { expect, it } from 'vitest'
import { defaultSettings, quote } from '../src/engine/costs'
import { classify } from '../src/engine/classification'
import { estimateProgram, Machine } from '../src/engine/runtime'
import { compile } from '../src/language/compiler'
import { scenario } from '../src/scenarios/library'
import { insertEntity, proposeEntity } from '../src/world/model'

function createQuote(vm: Machine) {
  return vm.logs.find(entry => entry.details?.operation === 'Create')!.details!
}

it('rehearses the same physical quote, debit and logs on an isolated world', () => {
  const world = scenario()
  world.rules = structuredClone(defaultSettings)
  world.rules.materials.Water.MaterializationJPerKg = 7_500
  const caster = world.entities[world.executor].Energy!
  caster.Efficiency = 0.25
  const before = structuredClone(world)
  const program = compile('W=Create(Water,Quantity=20)')
  const preview = estimateProgram(program, world)
  expect(world).toEqual(before)
  const run = new Machine(program, world).run()
  expect(run.state, run.reason).toBe('finished')
  expect(world).toEqual(preview.world)
  const details = createQuote(run)
  expect(details).toMatchObject({
    componentsJ: { materialization: 15_000 }, physicalJ: 15_000,
    supplyME: 12, efficiencyLossME: 9, overheadME: 1.55,
    actual: 13.55, estimated: 13.55, required: 13.55,
    breakdown: { physical: 3, efficiencyLoss: 9, quantity: 0 },
  })
  expect(createQuote(preview)).toEqual({ ...details, elapsedMs: expect.any(Number) })
  expect(run.consumption).toEqual(preview.consumption)
  expect(run.consumption.physicalJ).toBe(15_000)
  expect(run.spent).toBe(details.actual)
  const weights = { ...defaultSettings.classification, cost: 3 }
  expect(classify(program, preview, weights).estimatedCost).toBe(run.spent)
  expect(Object.values(run.consumption.components).reduce((sum, value) => sum + value, 0)).toBeCloseTo(run.spent)
  expect(caster.Current).toBe(before.entities[world.executor].Energy!.Current - run.spent)
})

it('prices the same gained mass on direct creation, growth and a scanned copy', () => {
  const run = new Machine(compile(`A=Create(Water,Mass=3)
B=Create(Water,Quantity=10)
Modify(B.Mass,3)
C=Create(Observe.Scan(A))
Modify(A.Mass,1)`), scenario()).run()
  expect(run.state, run.reason).toBe('finished')
  const work = run.logs.filter(entry => entry.details?.componentsJ?.materialization !== undefined)
    .map(entry => entry.details!.componentsJ.materialization)
  expect(work).toEqual([15_000, 5_000, 10_000, 15_000, 0])
})

it('uses the paying executor after handoff and separates transfer losses from physical work', () => {
  const world = scenario()
  world.entities['ENT-002'].Energy!.Efficiency = 0.5
  const run = new Machine(compile(`C=Observe.Search(Name="Aether crystal").First
Modify.TransferEnergy(C,4)
Modify.ReassignExecutor(C)
Create(Water)`), world).run()
  expect(run.state, run.reason).toBe('finished')
  expect(createQuote(run)).toMatchObject({ executor: 'ENT-002', physicalJ: 5000, supplyME: 2, efficiencyLossME: 1 })
  expect(run.consumption).toMatchObject({ physicalJ: 5000, sent: 4, received: 2, loss: 2 })
})

it.each(['reserve', 'output'] as const)('records a rejected quote and preserves the entire world on %s failure', limit => {
  const world = scenario(), pool = world.entities[world.executor].Energy!
  pool.Efficiency = 0.5
  if (limit === 'reserve') pool.Current = pool.VitalReserve + 2
  else pool.Output = 2
  const before = structuredClone(world)
  const run = new Machine(compile('Create(Water)'), world).run()
  expect(run.reason).toContain(limit)
  expect(createQuote(run)).toMatchObject({ physicalJ: 5000, supplyME: 2, actual: 0, remaining: pool.Current })
  expect(run.spent).toBe(0)
  expect(run.consumption.physicalJ).toBe(0)
  expect(world).toEqual(before)
})

it('commits only the successful prefix, including meters and the identity sequence', () => {
  const world = scenario()
  world.entities[world.executor].Energy!.Output = 3
  const reference = structuredClone(world)
  const first = new Machine(compile('Create(Water)'), reference).run()
  const run = new Machine(compile('Create(Water)\nCreate(Water)'), world).run()
  expect(run.result.Status).toBe('Partial')
  expect(world).toEqual(reference)
  expect(run.spent).toBe(first.spent)
  expect(run.consumption).toEqual(first.consumption)
})

it('rejects a stale insertion without replacing the entity that claimed the identity', () => {
  const world = scenario()
  const pending = proposeEntity(world, 'Pending sample', 'Water', [0, 0, 0])
  expect(new Machine(compile('Create(Ground)'), world).run().state).toBe('finished')
  const before = structuredClone(world)
  expect(() => insertEntity(world, pending)).toThrow('stale')
  expect(world).toEqual(before)
})

it.each(['zero efficiency', 'overflow', 'exhausted identities'])('rejects %s before changing the world', issue => {
  const world = scenario()
  if (issue === 'zero efficiency') world.entities[world.executor].Energy!.Efficiency = 0
  if (issue === 'overflow') {
    world.rules = structuredClone(defaultSettings)
    world.rules.materials.Water.MaterializationJPerKg = Number.MAX_VALUE
  }
  if (issue === 'exhausted identities') world.next = Number.MAX_SAFE_INTEGER
  const before = structuredClone(world)
  const run = new Machine(compile('Create(Water,Mass=2)'), world).run()
  expect(run.state).toBe('failed')
  expect(run.spent).toBe(0)
  expect(world).toEqual(before)
})

it('adds physical components before applying efficiency and rejects invalid work', () => {
  const action = { apply: () => null, workJ: { materialization: 3000, thermal: 2000 } }
  const result = quote('Create', action, {}, defaultSettings.cost, 0.25)
  expect(result).toMatchObject({ physicalJ: 5000, supplyME: 4, efficiencyLossME: 3 })
  for (const invalid of [NaN, Infinity, -1])
    expect(() => quote('Create', { ...action, workJ: { thermal: invalid } }, {}, defaultSettings.cost)).toThrow()
})

it('leaves both accounts, transfer history and existing meters intact on recipient rate failure', () => {
  const world = scenario()
  world.entities['ENT-002'].Energy!.Input = 2
  const run = new Machine(compile('C=Observe.Search(Name="Aether crystal").First\nModify.TransferEnergy(C,10)'), world)
  while (!run.variables.has('C') && run.active) run.step()
  const before = structuredClone(world), ledger = structuredClone(run.consumption)
  run.run()
  expect(run.reason).toContain('input limit')
  expect(world).toEqual(before)
  expect(run.consumption).toEqual(ledger)
})
