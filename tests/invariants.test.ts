import { it, expect } from 'vitest'
import { compile } from '../src/language/compiler'
import { Machine } from '../src/engine/runtime'
import { scenario } from '../src/scenarios/library'
import { advance } from '../src/world/simulation'
import { available } from '../src/world/model'
import { defaultSettings } from '../src/engine/costs'
it('captures Self at activation and hands off only with explicit instructions', () => {
  const w = scenario(),
    original = w.executor,
    vm = new Machine(
      compile(
        'before=Observe(Self.Identity)\nC=Observe.Search(Name="Aether crystal").First\nModify.ReassignExecutor(C)\nafter=Observe(Self.Identity)',
      ),
      w,
    )
  w.executor = 'ENT-002'
  vm.run()
  expect(vm.variables.get('before')).toBe(original)
  expect(vm.variables.get('after')).toBe('ENT-002')
  expect(w.entities['ENT-002'].Energy!.Current).toBeLessThan(40)
})
it('interleaves activations deterministically and reports a concurrently destroyed target', () => {
  const w = scenario(),
    p = compile(
      'T=Observe.Search(Name="Water sample").First\nModify(T.Temperature,80)',
    ),
    a = new Machine(p, w)
  while (!a.variables.has('T')) a.step()
  new Machine(
    compile('Destroy(Observe.Search(Name="Water sample").First)'),
    w,
  ).run()
  const before = w.entities[w.executor].Energy!.Current
  a.run()
  expect(a.reason).toContain('no longer exists')
  expect(w.entities[w.executor].Energy!.Current).toBe(before)
})
it('honours cumulative output across two activations and resets rate windows on clock advancement', () => {
  const w = scenario(),
    e = w.entities[w.executor]
  e.Energy!.Output = 3 // One 1 kg creation fits in the rate window.
  const cast = () => new Machine(compile('Create(Water)'), w).run()
  expect(cast().state).toBe('finished')
  expect(cast().reason).toContain('output limit')
  advance(w, 1)
  expect(cast().state).toBe('finished')
})
it('cannot mint a second energy pool by scanning or rewinding a crystal', () => {
  const w = scenario()
  const vm = new Machine(
    compile(
      'C=Observe.Search(Name="Aether crystal").First\nS=Temporal.Record(C)\nB=Observe.Scan(C)\nCopy=Create(B)\nModify.TransferEnergy(C,10)\nTemporal.Reverse(S)',
    ),
    w,
  ).run()
  expect(vm.state).toBe('finished')
  expect(w.entities[vm.variables.get('Copy').id].Energy).toBeUndefined()
  expect(w.entities['ENT-002'].Energy!.Current).toBe(50)
})
it('checks type and range constraints without partial debit', () => {
  for (const s of [
    'Create(Water,Mass=-1)',
    'Create(Water,Mass=1,Quantity=2)',
    'Modify(Self.Condition,2)',
    'Modify(Self.Temperature,-274)',
    'Sphere(Radius=0)',
    'Temporal.Decelerate(Self,2)',
  ]) {
    const w = scenario(),
      vm = new Machine(compile(s), w).run()
    expect(vm.state, s).toBe('failed')
    expect(vm.spent).toBe(0)
  }
  expect(() => compile('Modify(Self.Position,3)')).toThrow('Vector')
})
it('enforces rates, loss, protected balances and no capacity ceiling', () => {
  const w = scenario(3),
    p = w.entities[w.executor].Energy!
  p.Maximum = 1e7
  p.Current = 1e7
  w.entities['ENT-002'].Energy!.Input = 1
  const vm = new Machine(
    compile(
      'C=Observe.Search(Name="Aether crystal").First\nModify.TransferEnergy(C,2)',
    ),
    w,
  ).run()
  expect(vm.reason).toContain('input limit')
  expect(w.entities['ENT-002'].Energy!.Current).toBe(40)
  p.Current = 5
  expect(available(p)).toBe(0)
  expect(new Machine(compile('Observe(Self.Temperature)'), w).run().state).toBe(
    'failed',
  )
})
it('replenishes living executors with configurable condition and growth', () => {
  const w = scenario(),
    p = w.entities[w.executor].Energy!
  p.Current = 40
  w.entities[w.executor].Condition = 0.5
  advance(w, 2, { ...defaultSettings, recoveryPeriod: 2, growthPerCycle: 4 })
  expect(p.Current).toBeCloseTo(43.5)
  expect(p.Maximum).toBe(202)
  expect(w.entities['ENT-002'].Energy!.Current).toBe(40)
})
it('supports nested functions, short-circuiting and returns through error handlers', () => {
  const s =
    'fn divide(n:Number):Number { return 10/n }\nfn safe(n:Number):Number {try {return divide(n)} catch msg {return 0}}\nA=safe(0)\nB=safe(2)\nC=false && divide(0)>0'
  const vm = new Machine(compile(s), scenario()).run()
  expect([...vm.variables.values()]).toEqual([0, 5, false])
  expect(vm.state).toBe('finished')
})
it('interrupts execution when the executor is destroyed', () => {
  const world = scenario()
  const vm = new Machine(compile('Destroy(Self); Print(1)'), world).run()
  expect(vm.result.Status).toBe('Interrupted')
  expect(vm.logs.some((entry) => entry.kind === 'output')).toBe(false)
})
it('computes dimensions with default units', () => {
  const vm = new Machine(
    compile(
      'W=Create(Water,Geometry=Cuboid(Length=2,Width=3,Height=4),Quantity=100)\nV=Observe(W.Volume)\nM=Observe(W.Mass)\nA=Observe(W.Area)',
    ),
    scenario(),
  ).run()
  expect(vm.variables.get('V')).toBe(24)
  expect(vm.variables.get('A')).toBe(52)
  expect(vm.variables.get('M')).toBe(10)
})
