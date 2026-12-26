import {
  Fault,
  type Expr,
  type Op,
  type Program,
  type Stmt,
  type Loc,
  type Routine,
} from './ast'
import { parse } from './parser'
import {
  bindArguments,
  directions,
  energyFields,
  fields,
  helpers,
  materials,
  nativeTypes,
  signatures,
  writable,
} from './catalog'
type Slot = { type: string; immutable: boolean }
type Fn = Extract<Stmt, { k: 'fn' }>
const fail = (at: Loc, message: string): never => {
  throw new Fault(at, message)
}
const check = (at: Loc, actual: string, expected: string) => {
  if (actual !== expected)
    fail(at, 'Expected ' + expected + ', received ' + actual + '.')
}
export const defaultModules: Record<string, string> = {
  thermal:
    'fn heat(target: Entity, degrees: Number): Number { return Modify(target.Temperature, degrees) }',
}
export function compile(source: string, modules = defaultModules): Program {
  const loaded = new Set<string>(),
    visiting = new Set<string>()
  function expand(src: string): Stmt[] {
    return parse(src).flatMap((s) => {
      if (s.k !== 'import') return [s]
      if (visiting.has(s.module))
        return fail(s.at, 'Circular import ' + s.module + '.')
      if (loaded.has(s.module)) return []
      if (!Object.hasOwn(modules, s.module))
        return fail(s.at, 'Unknown local module ' + s.module + '.')
      visiting.add(s.module)
      const body = expand(modules[s.module])
      visiting.delete(s.module)
      loaded.add(s.module)
      return body
    })
  }
  const ast = expand(source),
    functions = new Map<string, Routine>(),
    defs = new Map<string, Fn>(),
    classes = new Set<string>()
  const globals = new Map<string, Slot>()
  for (const [type, names] of Object.entries({
    Entity: ['Self'],
    Envelope: ['LastResult'],
    Material: materials,
    Vector: Object.keys(directions),
  }))
    for (const name of names) globals.set(name, { type, immutable: true })
  const reserved = (name: string) =>
    globals.has(name) ||
    (Object.hasOwn(signatures, name) && !Object.hasOwn(helpers, name)) ||
    [
      'if',
      'else',
      'while',
      'fn',
      'const',
      'let',
      'import',
      'try',
      'catch',
      'return',
      'true',
      'false',
      'stop',
    ].includes(name)
  for (const s of ast)
    if (s.k === 'fn') {
      if (defs.has(s.name) || reserved(s.name))
        fail(s.at, 'Reserved or duplicate function ' + s.name + '.')
      for (const t of [s.type, ...s.params.map((p) => p.type)])
        if (!nativeTypes.includes(t)) fail(s.at, 'Unknown type ' + t + '.')
      defs.set(s.name, s)
    }
  function lower(body: Stmt[], fn?: Fn) {
    const scopes = [globals, new Map<string, Slot>()],
      code: Op[] = []
    const local = () => scopes[scopes.length - 1]
    function declare(name: string, type: string, immutable: boolean, at: Loc) {
      if (reserved(name) || defs.has(name) || local().has(name))
        fail(at, 'Reserved or duplicate name ' + name + '.')
      local().set(name, { type, immutable })
    }
    for (const p of fn?.params ?? []) declare(p.name, p.type, false, fn!.at)
    const find = (name: string) =>
      scopes
        .slice()
        .reverse()
        .map((s) => s.get(name))
        .find(Boolean)
    const emit = (at: Loc, op: string, arg?: any) => {
      code.push({ at, code: op, arg })
      return code.length - 1
    }
    function itemType(type: string, at: Loc) {
      if (!type.startsWith('List:')) fail(at, 'Expected a list, received ' + type + '.')
      return type.slice(5)
    }
    function iterate(s: Extract<Stmt, { k: 'for' }> | Extract<Expr, { k: 'comprehension' }>) {
      const at = s.at
      if (s.k === 'comprehension') emit(at, 'list', 0)
      const element = itemType(expr(s.list), s.list.at)
      emit(at, 'push', 0)
      emit(at, 'enter')
      scopes.push(new Map())
      declare(s.name, element, true, at)
      const next = emit(at, 'next', { name: s.name, end: 0 })
      let result = 'Void'
      if (s.k === 'for') block(s.body, at)
      else {
        if (s.condition) {
          check(s.condition.at, expr(s.condition), 'Bool')
          emit(s.condition.at, 'false', next)
        }
        result = expr(s.value)
        emit(at, 'append')
      }
      emit(at, 'jump', next)
      code[next].arg.end = code.length
      emit(at, 'leave')
      scopes.pop()
      return 'List:' + result
    }
    function expr(e: Expr): string {
      const at = e.at
      switch (e.k) {
        case 'literal':
          emit(at, 'push', e.value)
          return typeof e.value === 'number'
            ? 'Number'
            : typeof e.value === 'boolean'
              ? 'Bool'
              : 'String'
        case 'comprehension': return iterate(e)
        case 'index': {
          const element = itemType(expr(e.base), e.base.at)
          check(e.index.at, expr(e.index), 'Number')
          emit(at, 'index')
          return element
        }
        case 'name': {
          const slot = find(e.name)
          if (!slot)
            return fail(
              at,
              'Unknown name ' +
                e.name +
                '. Check spelling or use Observe.Detect.',
            )
          emit(at, 'load', e.name)
          return slot.type
        }
        case 'field': {
          const t = expr(e.base)
          let out: string | undefined
          if (t === 'Entity')
            out =
              e.field === 'Energy'
                ? 'EnergyRef'
                : Object.hasOwn(fields, e.field)
                  ? 'Property:' + fields[e.field]
                  : undefined
          if (t === 'EnergyRef' && energyFields.includes(e.field))
            out = 'Property:Number'
          if (t.startsWith('List:'))
            out =
              (e.field === 'First' || e.field === 'Last')
                ? t.slice(5)
                : e.field === 'Count'
                  ? 'Number'
                  : undefined
          if (
            t === 'Envelope' &&
            ['Status', 'Value', 'Error', 'Progress'].includes(e.field)
          )
            out = (
              {
                Status: 'String',
                Value: 'Dynamic',
                Error: 'String',
                Progress: 'Number',
              } as Record<string, string>
            )[e.field]
          if (!out)
            return fail(at, 'Unknown property ' + e.field + ' on ' + t + '.')
          emit(at, 'field', e.field)
          return out
        }
        case 'list':
        case 'vector': {
          const types = e.items.map(expr)
          for (const t of types)
            check(at, t, e.k === 'vector' ? 'Number' : types[0])
          emit(at, e.k, e.items.length)
          return e.k === 'vector' ? 'Vector' : 'List:' + (types[0] ?? 'Void')
        }
        case 'unary': {
          const type = expr(e.expr)
          check(at, type, e.op === '!' ? 'Bool' : 'Number')
          emit(at, 'unary', e.op)
          return type
        }
        case 'binary': {
          const l = expr(e.left)
          if (['&&', '||'].includes(e.op)) {
            check(at, l, 'Bool')
            const j = emit(at, 'short', { op: e.op, to: 0 })
            check(at, expr(e.right), 'Bool')
            code[j].arg.to = code.length
            return 'Bool'
          }
          const r = expr(e.right)
          let result = 'Number'
          if (['==', '!='].includes(e.op)) {
            check(at, l, r)
            if (l.startsWith('Property') || l === 'EnergyRef')
              fail(at, 'Use Observe before comparing live properties.')
            result = 'Bool'
          } else if (
            l === 'Vector' &&
            ((r === 'Number' && e.op === '*') ||
              (r === 'Vector' && ['+', '-'].includes(e.op)))
          )
            result = 'Vector'
          else {
            check(at, l, 'Number')
            check(at, r, 'Number')
            if (['>', '>=', '<', '<='].includes(e.op)) result = 'Bool'
          }
          emit(at, 'binary', e.op)
          return result
        }
        case 'call': {
          const user = defs.get(e.name)
          const sig = user
            ? {
                params: user.params.map((p) => ({ ...p, optional: false })),
                result: user.type,
              }
            : Object.hasOwn(signatures, e.name)
              ? signatures[e.name]
              : undefined
          if (!sig) return fail(at, 'Unknown operation ' + e.name + '.')
          let keys: string[]
          try {
            keys = bindArguments(
              sig.params,
              e.args.map((a) => a.name),
            )
          } catch (err) {
            return fail(at, (err as Error).message)
          }
          const types = e.args.map((a) => expr(a.expr))
          const prop = types[keys.indexOf('Property')] ?? ''
          const matched = prop.slice(9)
          for (let i = 0; i < keys.length; i++) {
            const t = types[i],
              p = sig.params.find((p) => p.name === keys[i])!,
              a = e.args[i].expr
            switch (p.type) {
              case 'List':
                itemType(t, a.at)
                break
              case 'Printable':
                if (t.startsWith('Property:') || t === 'EnergyRef')
                  fail(
                    a.at,
                    'Read live properties with Observe before printing.',
                  )
                break
              case 'Property':
                if (!t.startsWith('Property:'))
                  fail(
                    a.at,
                    'Expected a property reference such as Self.Temperature.',
                  )
                if (
                  e.name === 'Modify' &&
                  a.k === 'field' &&
                  !writable.has(a.field)
                )
                  fail(a.at, 'Read-only property ' + a.field + '.')
                break
              case 'Source':
                if (!['Material', 'Blueprint'].includes(t))
                  fail(
                    a.at,
                    'Create needs a material definition or scanned blueprint.',
                  )
                break
              default:
                check(a.at, t, p.type === 'Matched' ? matched : p.type)
            }
          }
          const family = e.name.split('.')[0]
          if (
            [
              'Observe',
              'Create',
              'Destroy',
              'Modify',
              'Spatial',
              'Temporal',
            ].includes(family)
          )
            classes.add(family)
          emit(at, user ? 'call' : Object.hasOwn(helpers, e.name) ? 'helper' : 'native', { name: e.name, keys })
          if (sig.result === 'Element') return itemType(types[0], at)
          return ['Matched', 'Observed'].includes(sig.result)
            ? matched
            : sig.result
        }
      }
    }
    function block(stmts: Stmt[], at: Loc) {
      emit(at, 'enter')
      scopes.push(new Map())
      stmts.forEach(statement)
      scopes.pop()
      emit(at, 'leave')
    }
    function statement(s: Stmt) {
      const at = s.at
      switch (s.k) {
        case 'for':
          iterate(s)
          break
        case 'fn':
          if (!defs.has(s.name) || s !== defs.get(s.name))
            fail(at, 'Declare functions at module scope.')
          break
        case 'import':
          fail(at, 'Use imports at module scope.')
          break
        case 'set': {
          const type = expr(s.value),
            slot = find(s.name)
          if (!slot || s.mode) {
            declare(s.name, type, s.mode === 'const', at)
            emit(at, 'declare', s.name)
          } else {
            if (slot.immutable) fail(at, s.name + ' is read-only.')
            check(at, type, slot.type)
            emit(at, 'store', s.name)
          }
          break
        }
        case 'expr':
          expr(s.value)
          emit(at, 'discard')
          break
        case 'if':
        case 'while': {
          const start = code.length
          check(at, expr(s.condition), 'Bool')
          const j = emit(at, 'false')
          block(s.body, at)
          if (s.k === 'while') emit(at, 'jump', start)
          const end = emit(at, 'jump')
          code[j].arg = code.length
          block(s.other, at)
          code[end].arg = code.length
          break
        }
        case 'try': {
          const h = emit(at, 'handle')
          block(s.body, at)
          emit(at, 'unhandle')
          const end = emit(at, 'jump')
          code[h].arg = code.length
          scopes.push(new Map())
          declare(s.error, 'String', true, at)
          emit(at, 'enter')
          emit(at, 'declare', s.error)
          s.other.forEach(statement)
          scopes.pop()
          emit(at, 'leave')
          code[end].arg = code.length
          break
        }
        case 'return':
          if (!fn) fail(at, 'Return belongs inside a function.')
          check(at, s.value ? expr(s.value) : 'Void', fn!.type)
          emit(at, 'return', !!s.value)
          break
        case 'stop':
          emit(at, 'stop')
          break
      }
    }
    body.forEach(statement)
    function returns(stmts: Stmt[]): boolean {
      return stmts.some(
        (s) =>
          s.k === 'return' ||
          s.k === 'stop' ||
          ((s.k === 'if' || s.k === 'try') &&
            returns(s.body) &&
            returns(s.other)),
      )
    }
    if (fn && fn.type !== 'Void' && !returns(body))
      fail(fn.at, 'Function must return ' + fn.type + ' on every path.')
    if (fn && fn.type !== 'Void') emit(fn.at, 'missingReturn', fn.type)
    return code
  }
  for (const fn of defs.values())
    functions.set(fn.name, {
      code: lower(fn.body, fn),
      params: fn.params.map((p) => p.name),
      result: fn.type,
    })
  return { ast, code: lower(ast), functions, classes: [...classes] }
}
