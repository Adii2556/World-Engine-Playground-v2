import { expect, it } from 'vitest'
import { newWorld, add, pool } from '../src/world/model'
import { compile } from '../src/language/compiler'
import { Machine } from '../src/engine/runtime'
import { advance } from '../src/world/simulation'
function setup() {
  const w = newWorld('space'),
    e = add(w, 'Magician', 'Human', [0, 0, 0])
  e.Energy = pool(200)
  w.executor = e.Identity
  return w
}
it('accelerates, freezes and restores physical state without rewinding energy', () => {
  const w = setup()
  const vm = new Machine(
    compile(
      'W=Create(Water,Position=(0,0,0),Velocity=Right)\nS=Temporal.Record(W)\nTemporal.Accelerate(W,2)\nTemporal.Freeze(W)\nTemporal.Reverse(S)',
    ),
    w,
  )
  while (w.entities['ENT-002']?.TimeRate !== 2) vm.step()
  advance(w, 1)
  expect(w.entities['ENT-002'].Position).toEqual([2, 0, 0])
  while (Number(w.entities['ENT-002'].TimeRate) !== 0) vm.step()
  advance(w, 1)
  expect(w.entities['ENT-002'].Position[0]).toBe(2)
  vm.run()
  expect(w.entities['ENT-002'].Position[0]).toBe(0)
  expect(w.entities[w.executor].Energy!.Current).toBeLessThan(200)
})
it('crosses a connected portal and scales travel deterministically', () => {
  const w = setup()
  const vm = new Machine(
    compile(
      'A=Create(Ground,Position=(2,0,0))\nB=Create(Ground,Position=(10,0,0))\nSpatial.Connect(A,B)\nW=Create(Water,Position=(0,0,0),Velocity=Right)\nSpatial.Expand(W,2)',
    ),
    w,
  ).run()
  expect(vm.state).toBe('finished')
  advance(w, 1)
  expect(w.entities['ENT-004'].Position).toEqual([10, 0, 0])
})
