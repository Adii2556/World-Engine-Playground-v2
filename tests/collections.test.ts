import { expect, it } from 'vitest'
import { compile } from '../src/language/compiler'
import { Machine } from '../src/engine/runtime'
import { scenario } from '../src/scenarios/library'

const run = (source: string) => new Machine(compile(source), scenario()).run()

it('computes finite helpers, named arguments and nested list elements without fees', () => {
  const m = run('a=[Abs(-2), Min(7,3), Max(7,3), Ceil(-1.2), Floor(-1.2), Round(-1.5), Sqrt(9), Pow(Exponent=3, Base=2), Clamp(12,0,5)]\nb=[a][0]\nc=[First(b), Last(b), Len(b), Count(b), b.Last, b.Count]')
  expect(m.variables.get('a')).toEqual([2,3,7,-1,-2,-1,3,8,5])
  expect(m.variables.get('c')).toEqual([2,5,9,9,5,9])
  expect(m.spent).toBe(0)
})

it('iterates and filters typed snapshots with nested scopes and paid predicates', () => {
  const m = run('all=Observe.Detect()\nsmall=[e for e in all if Observe(e.Mass)<3]\nx=0\nfor e in small { for n in [1,2] { x=x+n } }\nempty=[n for n in [1] if false]')
  expect(m.state).toBe('finished')
  expect(m.variables.get('x')).toBe(m.variables.get('small').length * 3)
  expect(m.variables.get('empty')).toEqual([])
  expect(m.logs.filter(x => x.details?.operation === 'Observe')).toHaveLength(4)
  expect(m.variables.has('e')).toBe(false)
})

it.each(['Sqrt(-1)', 'Pow(10,1000)', 'Clamp(1,2,0)', '[1][-1]', '[1][0.5]', 'Last([])', 'First([])'])('catches %s at its source line', expr => {
  const m = run('try {\n' + expr + '\n} catch reason { Print(reason) }')
  expect(m.state).toBe('finished')
  expect(m.logs.find(e => e.kind === 'warning')?.line).toBe(2)
})
it.each(['Len(1)', 'Clamp(true,0,1)', '[1][false]', '[e for e in 1]', '[e for e in [1] if e]', 'for n in [1] { n=2 }'])('rejects %s', expr => {
  expect(() => compile(expr)).toThrow()
})
it('keeps previously legal helper names and contextual keywords as bindings', () => {
  expect(run('fn Abs(x:Number):Number { return x+1 }\nfor=4\nx=Abs(for)').variables.get('x')).toBe(5)
})
it('prevents bound stop from returning Void as Number', () => {
  expect(run('fn f():Number { stop }\nModify.Bind(Self)\nf()').reason).toContain('without returning Number')
})

it('unwinds a failed comprehension and continues in the enclosing scope', () => {
  const m = run('try { r=[Sqrt(x) for x in [1,-1]] } catch err { Print(err) }\nvalue=[x for x in [3]]')
  expect(m.variables.get('value')).toEqual([3])
  expect(m.stack).toHaveLength(0)
})
