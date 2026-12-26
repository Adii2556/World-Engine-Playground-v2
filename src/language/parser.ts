import { Fault, type Stmt, type Expr, type Token } from './ast'
import { tokenize } from './lexer'
const precedence: Record<string, number> = {
  '||': 1,
  '&&': 2,
  '==': 3,
  '!=': 3,
  '<': 4,
  '>': 4,
  '<=': 4,
  '>=': 4,
  '+': 5,
  '-': 5,
  '*': 6,
  '/': 6,
}
export function parse(source: string): Stmt[] {
  const tokens = tokenize(source)
  let i = 0
  const peek = () => tokens[i],
    take = () => tokens[i++]
  const is = (s: string) => peek().text === s
  const eat = (s: string) => (is(s) ? (take(), true) : false)
  const fail = (msg: string): never => {
    throw new Fault(peek(), msg)
  }
  const want = (s: string) => {
    if (!eat(s)) fail('Expected ' + s + ' here.')
  }
  const id = () =>
    peek().kind === 'name' ? take().text : fail('Expected an identifier.')
  const ends = () => {
    while (peek().kind === 'end') take()
  }
  const newlines = () => {
    while (is('\n')) take()
  }
  function sequence<T>(close: string, read: () => T): T[] {
    const result: T[] = []
    newlines()
    if (!is(close))
      do {
        newlines()
        result.push(read())
        newlines()
      } while (eat(','))
    want(close)
    return result
  }
  function expression(min = 0): Expr {
    const at = peek()
    let left: Expr
    if (eat('-') || eat('!'))
      left = { k: 'unary', at, op: at.text, expr: expression(7) }
    else if (eat('(')) {
      newlines()
      const first = expression()
      if (eat(',')) {
        const tail = sequence(')', () => expression())
        if (tail.length !== 2)
          throw new Fault(at, 'Vectors need three coordinates.')
        left = { k: 'vector', items: [first, ...tail], at }
      } else {
        newlines()
        want(')')
        left = first
      }
    } else if (eat('[')) {
      newlines()
      const items: Expr[] = []
      if (!is(']')) items.push(expression())
      if (items.length && eat('for')) {
        const name = id()
        want('in')
        const list = expression()
        const condition = eat('if') ? expression() : undefined
        left = { k: 'comprehension', at, value: items[0], name, list, condition }
      } else {
        newlines()
        while (eat(',')) {
          newlines()
          items.push(expression())
          newlines()
        }
        left = { k: 'list', at, items }
      }
      newlines()
      want(']')
    } else if (at.kind === 'number') {
      take()
      const value = Number(at.text)
      if (!Number.isFinite(value))
        throw new Fault(at, 'Number exceeds finite range.')
      left = { k: 'literal', value, at }
    } else if (at.kind === 'string') {
      take()
      try {
        left = { k: 'literal', value: JSON.parse(at.text), at }
      } catch {
        throw new Fault(at, 'Invalid string escape.')
      }
    } else if (eat('true') || eat('false'))
      left = { k: 'literal', value: at.text === 'true', at }
    else left = { k: 'name', at, name: id() }
    while (true) {
      if (eat('[')) {
        const index = expression()
        want(']')
        left = { k: 'index', base: left, index, at: index.at }
        continue
      }
      if (eat('.')) {
        left = { k: 'field', at, base: left, field: id() }
        continue
      }
      if (eat('(')) {
        const path = (e: Expr): string =>
          e.k === 'name'
            ? e.name
            : e.k === 'field'
              ? path(e.base) + '.' + e.field
              : fail('Call a named operation or function.')
        const name = path(left)
        const args = sequence(')', () => {
          let name: string | undefined
          if (peek().kind === 'name' && tokens[i + 1].text === '=') {
            name = id()
            want('=')
          }
          return { name, expr: expression() }
        })
        left = { k: 'call', at, name, args }
        continue
      }
      const op = peek().text,
        p = Object.hasOwn(precedence, op) ? precedence[op] : 0
      if (!p || p <= min) break
      take()
      left = { k: 'binary', at, op, left, right: expression(p) }
    }
    return left
  }
  const block = () => {
    newlines()
    want('{')
    const s = statements()
    want('}')
    return s
  }
  function statement(): Stmt {
    const at: Token = peek()
    if (eat('import')) {
      if (peek().kind !== 'string') fail('Import a quoted local module name.')
      return { k: 'import', at, module: JSON.parse(take().text) }
    }
    if (eat('fn')) {
      const name = id()
      want('(')
      const params = sequence(')', () => {
        const name = id()
        want(':')
        return { name, type: id() }
      })
      want(':')
      const type = id()
      return { k: 'fn', at, name, params, type, body: block() }
    }
    if (is('for') && tokens[i + 1].kind === 'name') {
      take()
      const name = id()
      want('in')
      return { k: 'for', name, list: expression(), body: block(), at }
    }
    if (eat('try')) {
      const body = block()
      newlines()
      want('catch')
      const error = id()
      return { k: 'try', at, body, error, other: block() }
    }
    if (eat('if') || eat('while')) {
      const condition = expression(),
        body = block()
      let other: Stmt[] = []
      const saved = i
      newlines()
      if (at.text === 'if' && eat('else')) other = block()
      else i = saved
      return { k: at.text as 'if' | 'while', at, condition, body, other }
    }
    if (eat('return'))
      return {
        k: 'return',
        at,
        value:
          peek().kind === 'end' || is('}') || peek().kind === 'eof'
            ? undefined
            : expression(),
      }
    if (eat('stop')) return { k: 'stop', at }
    const mode = eat('const') ? 'const' : eat('let') ? 'let' : ''
    if (mode || (peek().kind === 'name' && tokens[i + 1].text === '=')) {
      const name = id()
      want('=')
      return { k: 'set', name, mode, at, value: expression() }
    }
    return { k: 'expr', at, value: expression() }
  }
  function statements() {
    const result: Stmt[] = []
    ends()
    while (peek().kind !== 'eof' && !is('}')) {
      result.push(statement())
      if (peek().kind !== 'end' && peek().kind !== 'eof' && !is('}'))
        fail('Separate statements with a newline or semicolon.')
      ends()
    }
    return result
  }
  const ast = statements()
  if (peek().kind !== 'eof') fail('Unexpected closing brace.')
  return ast
}
