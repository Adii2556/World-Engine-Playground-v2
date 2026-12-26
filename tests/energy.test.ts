import { it, expect } from 'vitest'
import { compile } from '../src/language/compiler'
import { Machine } from '../src/engine/runtime'
import { add, pool, newWorld } from '../src/world/model'
const setup = () => {
  const w = newWorld('energy'),
    a = add(w, 'Caster', 'Human', [0, 0, 0]),
    b = add(w, 'Crystal', 'Crystal', [2, 0, 0])
  a.Energy = pool(200)
  b.Energy = pool(100, 0)
  b.Energy.Current = 0
  b.Energy.Efficiency = 0.8
  w.executor = a.Identity
  return { w, a, b }
}
it('preserves completed effects and the reserve after exhaustion', () => {
  const { w, a } = setup()
  a.Energy!.Current = 8
  const vm = new Machine(
    compile('W=Create(Water)\nModify(W.Temperature,9000)'),
    w,
  ).run()
  expect(vm.result.Status).toBe('Partial')
  expect(a.Energy!.Current).toBeGreaterThanOrEqual(5)
  expect(Object.values(w.entities).at(-1)?.Temperature).toBe(20)
})
it('conserves transfers including fees and losses', () => {
  const { w, a, b } = setup()
  const vm = new Machine(
    compile(
      'C=Observe.Detect(Name="Crystal").First\nModify.TransferEnergy(C,20)',
    ),
    w,
  ).run()
  expect(vm.state).toBe('finished')
  expect(b.Energy!.Current).toBe(16)
  expect(a.Energy!.Current).toBeCloseTo(180 - vm.spent)
})
it('binds withdrawal and unbinds through a second activation', () => {
  const { w } = setup()
  const vm = new Machine(compile('Modify.Bind(Self)\nwhile true {Print(1)}'), w)
  while (!w.entities[w.executor].bound) vm.step()
  expect(vm.withdraw()).toBe(false)
  new Machine(compile('Modify.Unbind(Self)'), w).run()
  expect(vm.withdraw()).toBe(true)
})
it('rejects self transfer and output overflow without extra debit', () => {
  const { w, a } = setup()
  let vm = new Machine(compile('Modify.TransferEnergy(Self,1)'), w).run()
  expect(vm.state).toBe('failed')
  a.Energy!.Output = 0
  vm = new Machine(compile('Create(Water)'), w).run()
  expect(vm.state).toBe('failed')
  expect(a.Energy!.Current).toBe(200)
})
it('interrupts unbounded computation', () => {
  const { w } = setup()
  const vm = new Machine(compile('while true {x=1}'), w, w.executor, {
    budget: 40,
  }).run()
  expect(vm.reason).toContain('budget')
})
