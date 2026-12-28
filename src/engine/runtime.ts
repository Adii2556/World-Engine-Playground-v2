import { calculate } from './helpers'
import type { Op, Program, Loc } from '../language/ast'
import {
  defaults,
  entity,
  field,
  finite,
  intrinsic,
  point,
  vector,
  type World,
  type Material,
} from '../world/model'
import { prepare, type Extension, type Action, type Args } from './native'
export type Status = 'Success' | 'Partial' | 'Failed' | 'Interrupted'
export type Entry = {
  seq?: number
  step?: number
  kind: string
  text: string
  line: number
  time: number
  details?: Record<string, any>
}
export type Envelope = {
  tag: 'envelope'
  Status: Status
  Value: any
  Error: string
  Progress: number
}
export type Charge = (
  name: string,
  action: Action,
  a: Args,
  vm: Machine,
) => Record<string, any>
import { special } from './special'
import { prepareCharge, transfer, Exhausted } from './energy'
import type { Policy } from './costs'
type Frame = {
  code: Op[]
  ip: number
  scopes: Map<string, any>[]
  base: number
  handlers: { ip: number; depth: number; stack: number }[]
}
export const show = (v: any): string =>
  v === null
    ? 'Void'
    : typeof v === 'number'
      ? String(Math.round(v * 1e5) / 1e5)
      : Array.isArray(v)
        ? '[' + v.map(show).join(', ') + ']'
        : v?.tag === 'entity'
          ? v.id
          : v?.tag === 'vector'
            ? '(' + v.v.map(show).join(', ') + ')'
            : typeof v === 'object'
              ? JSON.stringify(v)
              : String(v)
export class Machine {
  readonly stack: any[] = []
  readonly frames: Frame[] = []
  readonly variables = new Map<string, any>()
  readonly logs: Entry[] = []
  result: Envelope = {
    tag: 'envelope',
    Status: 'Success',
    Value: null,
    Error: '',
    Progress: 0,
  }
  state:
    | 'ready'
    | 'running'
    | 'paused'
    | 'finished'
    | 'failed'
    | 'interrupted' = 'ready'
  private sequence = 0
  private executorId: string
  readonly trace: { step: number; time: number; line: number; code: string }[] =
    []
  get executor() {
    return this.executorId
  }
  steps = 0
  completed = 0
  spent = 0
  readonly consumption = { components: {} as Record<string, number>, componentsJ: {} as Record<string, number>,
    physicalJ: 0, heatRemovedJ: 0, kineticRemovedJ: 0, sent: 0, received: 0, loss: 0 }
  maxScale = 0
  readonly taskMetrics = { complexity: 0, information: 0, precision: 0 }
  rehearsalBlocked = false
  reason = ''
  line = 1
  lastLocation?: Loc
  constructor(
    readonly program: Program,
    readonly world: World,
    executor = world.executor,
    readonly options: {
      extension?: Extension
      charge?: Charge
      materials?: Record<string, Material>
      budget?: number
      policy?: Policy
      trace?: boolean
      rehearsal?: boolean
      beforeNative?: (name: string, args: Args, machine: Machine) => void
      validateAction?: (name: string, args: Args, action: Action, machine: Machine) => void
    } = {},
  ) {
    this.executorId = executor
    if (!entity(world, executor).Energy)
      throw Error('Select a compatible executor with energy storage.')
    this.frames.push({
      code: program.code,
      ip: 0,
      scopes: [this.variables],
      base: 0,
      handlers: [],
    })
  }
  get active() {
    return ['ready', 'running', 'paused'].includes(this.state)
  }
  log(kind: string, text: string, details?: Record<string, any>) {
    if (this.logs.length >= 1600) this.logs.splice(0, 200)
    this.logs.push({
      seq: ++this.sequence,
      step: this.steps,
      kind,
      text,
      line: this.line,
      time: this.world.time,
      details,
    })
  }
  finish(state: Machine['state'], reason: string) {
    this.state = state
    this.reason = reason
    this.log(state === 'failed' ? 'error' : 'system', reason, state === 'failed' ? {
      status: this.result.Status, completedOperations: this.completed, feePaid: this.spent,
      executor: this.executor, failedLine: this.line,
    } : undefined)
  }
  withdraw() {
    if (!this.active) return false
    if (this.world.entities[this.executor]?.bound) {
      this.log('warning', 'Binding prevents voluntary withdrawal.')
      return false
    }
    this.result = {
      ...this.result,
      Status: 'Interrupted',
      Error: 'Energy withdrawn',
    }
    this.finish('interrupted', 'Executor withdrew energy.')
    return true
  }
  step() {
    if (!this.active) return
    if (!Object.hasOwn(this.world.entities, this.executor)) {
      const reason = 'Executor no longer exists.'
      this.result = {
        tag: 'envelope',
        Status: 'Interrupted',
        Value: null,
        Error: reason,
        Progress: 0,
      }
      this.finish('interrupted', reason)
      return
    }
    const f = this.frames.at(-1)!
    if (f.ip >= f.code.length) {
      if (this.frames.length === 1) {
        this.finish('finished', 'Execution complete.')
        return
      }
      this.frames.pop()
      this.stack.length = f.base
      this.stack.push(null)
      return
    }
    const op = f.code[f.ip++]
    this.line = op.at.line
    this.lastLocation = op.at
    if (this.options.trace) {
      if (this.trace.length >= 800) this.trace.splice(0, 100)
      this.trace.push({
        step: this.steps + 1,
        time: this.world.time,
        line: this.line,
        code: op.code,
      })
    }
    try {
      if (++this.steps > (this.options.budget ?? 100000))
        throw new Exhausted('Host instruction budget reached.')
      this.state = 'running'
      const a = op.arg,
        S = this.stack,
        pop = () => S.pop()
      switch (op.code) {
        case 'push':
          S.push(a)
          break
        case 'load': {
          const scope = f.scopes
            .slice()
            .reverse()
            .find((s) => s.has(a))
          S.push(
            scope ? scope.get(a) : intrinsic(a, this.executor, this.result),
          )
          break
        }
        case 'declare':
          f.scopes.at(-1)!.set(a, pop())
          break
        case 'store':
          f.scopes
            .slice()
            .reverse()
            .find((s) => s.has(a))!
            .set(a, pop())
          break
        case 'discard':
          pop()
          break
        case 'field':
          S.push(field(pop(), a))
          break
        case 'index': {
          const index = pop(), list = pop()
          if (!Number.isSafeInteger(index) || index < 0 || index >= list.length)
            throw Error('List index ' + index + ' is outside the list or is not an integer (length ' + list.length + ').')
          S.push(list[index])
          break
        }
        case 'next': {
          const index = S.at(-1), list = S.at(-2)
          if (index >= list.length) {
            S.length -= 2
            f.ip = a.end
          } else {
            f.scopes.at(-1)!.set(a.name, list[index])
            S[S.length - 1] = index + 1
          }
          break
        }
        case 'append': {
          const value = pop()
          S.at(-3).push(value)
          break
        }
        case 'vector':
        case 'list': {
          const v = S.splice(S.length - a)
          S.push(
            op.code === 'vector' ? vector(v as [number, number, number]) : v,
          )
          break
        }
        case 'unary': {
          const v = pop()
          S.push(a === '!' ? !v : -v)
          break
        }
        case 'short':
          if (S.at(-1) === (a.op === '||')) f.ip = a.to
          else pop()
          break
        case 'binary': {
          const r = pop(),
            l = pop()
          let v: any
          if (a === '==' || a === '!=') {
            const equal =
              typeof l === 'object'
                ? JSON.stringify(l) === JSON.stringify(r)
                : l === r
            v = a === '==' ? equal : !equal
          } else if (l?.tag === 'vector')
            v = vector(
              point(l.v, r?.v ?? [r, r, r], (x, y) =>
                finite(a === '*' ? x * y : a === '+' ? x + y : x - y, 'Vector'),
              ),
            )
          else {
            switch (a) {
              case '+':
                v = l + r
                break
              case '-':
                v = l - r
                break
              case '*':
                v = l * r
                break
              case '/':
                v = l / r
                break
              case '>':
                v = l > r
                break
              case '<':
                v = l < r
                break
              case '>=':
                v = l >= r
                break
              case '<=':
                v = l <= r
                break
            }
            if (typeof v === 'number') finite(v, 'Arithmetic result')
          }
          S.push(v)
          break
        }
        case 'enter':
          f.scopes.push(new Map())
          break
        case 'leave':
          f.scopes.pop()
          break
        case 'false':
          if (!pop()) f.ip = a
          break
        case 'jump':
          f.ip = a
          break
        case 'handle':
          f.handlers.push({ ip: a, depth: f.scopes.length, stack: S.length })
          break
        case 'unhandle':
          f.handlers.pop()
          break
        case 'helper':
        case 'call':
        case 'native': {
          const values = S.splice(S.length - a.keys.length),
            args = Object.fromEntries(
              a.keys.map((k: string, i: number) => [k, values[i]]),
            )
          if (op.code === 'helper') {
            S.push(calculate(a.name, args))
            break
          }
          if (op.code === 'call') {
            const fn = this.program.functions.get(a.name)!
            this.frames.push({
              code: fn.code,
              ip: 0,
              scopes: [new Map(Object.entries(args))],
              handlers: [],
              base: S.length,
            })
            break
          }
          const started = performance.now()
          this.options.beforeNative?.(a.name, args, this)
          const action = prepare(
            a.name,
            args,
            {
              world: this.world,
              self: entity(this.world, this.executor),
              materials: this.options.materials ?? this.world.rules?.materials ?? defaults,
              policy: this.options.policy ?? this.world.rules?.cost,
            },
            (n, a, c) => {
              if (n === 'Modify.ReassignExecutor') {
                const next = entity(c.world, a.Target.id)
                if (!next.Energy)
                  throw Error('New executor needs compatible storage.')
                if (c.self.bound)
                  throw Error(
                    'Release the withdrawal binding before reassignment.',
                  )
                return {
                  target: next.Identity,
                  apply: () => {
                    this.executorId = next.Identity
                    return a.Target
                  },
                }
              }
              return (
                transfer(n, a, c) ??
                special(n, a, c) ??
                this.options.extension?.(n, a, c)
              )
            },
          )
          this.options.validateAction?.(a.name, args, action, this)
          const custom = this.options.charge?.(a.name, action, args, this)
          const payment = custom == null
            ? prepareCharge(a.name, action, args, this, this.options.policy ?? this.world.rules?.cost)
            : undefined
          // A rehearsal may quote the discovery attempt, but it must not use
          // its result to execute later branches or expose hidden material data.
          if (this.options.rehearsal && action.discoveryRequired) {
            payment?.commit()
            this.completed++
            this.rehearsalBlocked = true
            this.log('operation', a.name + ' → Discovery required', {
              ...(payment?.details ?? custom), operation: a.name, target: action.target,
              elapsedMs: performance.now() - started,
            })
            this.result = { tag: 'envelope', Status: 'Interrupted', Value: null, Error: 'Live discovery required.', Progress: 0 }
            this.finish('interrupted', 'Live discovery required.')
            break
          }
          const value = action.apply()
          payment?.commit()
          const details = payment?.details ?? custom
          this.result = {
            tag: 'envelope',
            Status: 'Success',
            Value: value,
            Error: '',
            Progress: 1,
          }
          S.push(value)
          this.completed++
          this.log(
            a.name === 'Print' ? 'output' : 'operation',
            a.name === 'Print'
              ? show(args.Value)
              : a.name + ' → ' + show(value),
            {
              ...details,
              operation: a.name,
              target: action.target ?? value?.id,
              property: args.Property?.field,
              value: args.Value === undefined ? undefined : show(args.Value),
              elapsedMs: performance.now() - started,

            },
          )
          break
        }
        case 'missingReturn':
          throw Error('Function ended without returning ' + a + '.')
        case 'return': {
          const value = a ? pop() : null
          this.frames.pop()
          S.length = f.base
          S.push(value)
          break
        }
        case 'stop':
          this.withdraw()
          break
      }
    } catch (err) {
      const message = (err as Error).message
      this.result = {
        tag: 'envelope',
        Status:
          err instanceof Exhausted && this.completed ? 'Partial' : 'Failed',
        Value: null,
        Error: message,
        Progress: 0,
      }
      if (!(err instanceof Exhausted)) {
        const owner = this.frames
          .map((x) => x.handlers.length > 0)
          .lastIndexOf(true)
        if (owner >= 0) {
          this.frames.length = owner + 1
          const frame = this.frames[owner],
            h = frame.handlers.pop()!
          frame.ip = h.ip
          frame.scopes.length = h.depth
          this.stack.length = h.stack
          this.stack.push(message)
          this.log('warning', message)
          return
        }
      }
      this.finish('failed', message)
    }
  }
  run() {
    while (this.active) this.step()
    return this
  }
}

export function estimateProgram(program: Program, world: World, executor = world.executor,
  options: Pick<Machine['options'], 'materials' | 'policy' | 'budget'> = {}) {
  return new Machine(program, structuredClone(world), executor, { budget: 3000, ...options, rehearsal: true }).run()
}
