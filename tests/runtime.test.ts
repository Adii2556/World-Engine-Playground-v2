import { expect, it } from 'vitest'
import { compile } from '../src/language/compiler'
import { Machine } from '../src/engine/runtime'
import { newWorld, add, pool } from '../src/world/model'
export function lab() {
  const w = newWorld('Test')
  const mage = add(w, 'Magician', 'Human', [0, 0, 0])
  mage.Energy = pool(200)
  w.executor = mage.Identity
  return w
}
it('creates, detects, scans, copies, observes, modifies and destroys using actual instructions', () => {
  const w = lab(),
    vm = new Machine(
      compile(
        'W=Create(Water,Quantity=20)\nModify(W.Temperature,100)\nT=Observe(W.Temperature)\nB=Observe.Scan(Observe.Detect(Name="Water").First)\nC=Create(B)\nDestroy(W)',
      ),
      w,
    ).run()
  expect(vm.state).toBe('finished')
  expect(vm.variables.get('T')).toBe(100)
  expect(Object.values(w.entities).at(-1)).toMatchObject({
    Mass: 2,
    Temperature: 100,
    Material: 'Water',
  })
  expect(Object.keys(w.entities)).toHaveLength(2)
})
it('catches stale references and invalid physical values', () => {
  const vm = new Machine(
    compile(
      'W=Create(Water)\nDestroy(W)\ntry {Observe(W.Mass)} catch e {Print(e)}\ntry {Create(Water,Radius=-1)} catch e {Print(e)}',
    ),
    lab(),
  ).run()
  expect(vm.state).toBe('finished')
  expect(vm.logs.filter((e) => e.kind === 'warning')).toHaveLength(2)
})
