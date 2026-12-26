import { expect, it } from 'vitest'
import { compile } from '../src/language/compiler'
import { Machine } from '../src/engine/runtime'
import { scenario, spells, scenarioNames } from '../src/scenarios/library'
import { defaultSettings } from '../src/engine/costs'
import { classify } from '../src/engine/classification'
for (const s of spells)
  it('executes library spell ' + s.name + ' with its declared outcome', () => {
    if (s.expected === 'compile error') {
      expect(() => compile(s.source)).toThrow('read-only')
      return
    }
    const w = scenario(s.scenario ?? 1),
      p = compile(s.source),
      vm = new Machine(p, w, s.executor ?? w.executor).run()
    expect(vm.state, vm.reason).toBe(
      s.expected === 'runtime failure'
        ? 'failed'
        : s.id === 'withdrawal'
          ? 'interrupted'
          : 'finished',
    )
  })
it('offers nine distinct starting states', () => {
  expect(scenarioNames).toHaveLength(9)
  expect(scenario(2).entities['ENT-001'].Energy?.Maximum).toBe(1000)
  expect(scenario(3).entities['ENT-001'].Energy?.Maximum).toBe(5000)
})
it('distinguishes scale and precision within the same fundamental class', () => {
  const measure = (n: number) => {
    const p = compile('Create(Water,Mass=' + n + ',Precision=' + n + ')')
    return classify(
      p,
      new Machine(p, scenario()).run(),
      defaultSettings.classification,
    )
  }
  const low = measure(1),
    high = measure(20)
  expect(low.classes).toEqual(high.classes)
  expect(high.scale).toBeGreaterThan(low.scale)
  expect(high.executionDifficulty).toBeGreaterThan(low.executionDifficulty)
})
