import { describe, it, expect } from 'vitest'
import { compile } from '../src/language/compiler'
import { Fault } from '../src/language/ast'
describe('language', () => {
  for (const s of [
    'W=Create(Water, Quantity=20)\nModify(W.Temperature,100)',
    'import "thermal"\nheat(Self,37)',
    'fn f(n:Number):Number { if n>1 {return 2} else {return 0} }\nPrint(f(3))',
    'let i=0\nwhile i<3 { i=i+1 }',
    'try { Print([1,2].First) } catch message {Print(message)}',
  ])
    it('lowers ' + s.slice(0, 22), () =>
      expect(compile(s).code.length).toBeGreaterThan(0),
    )
  for (const s of [
    'Self=Self',
    'Print(Self.Mass)',
    'Create(Water,Mass="x")',
    'Print(Self.Unknown)',
    'const x=1\nx=2',
    'if true { x=1 }\nPrint(x)',
    'Modify(Self.Energy.Current,200)',
    'fn f(n:Number):Number {Print(n)}',
    'Create(Water,Mass=2,Mass=4)',
    'Print([1,true])',
    'Create(Water',
    'x=false\nx=3',
  ])
    it('rejects ' + s, () => expect(() => compile(s)).toThrow(Fault))
  it('pinpoints a bad argument', () => {
    try {
      compile('x=1\nCreate(Water, Mass=false)')
      throw Error('accepted')
    } catch (e) {
      expect((e as Fault).at).toMatchObject({ line: 2, column: 20 })
    }
  })
})
