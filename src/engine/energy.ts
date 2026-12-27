import { available, entity, finite, type World } from '../world/model'
import type { Action, Args, Context } from './native'
import { quote, basePolicy, type Policy } from './costs'
import type { Machine } from './runtime'
export class Exhausted extends Error {}
export function transfer(
  name: string,
  a: Args,
  { world: w, self }: Context,
): Action | undefined {
  if (name !== 'Modify.TransferEnergy') return
  const recipient = entity(w, a.Target.id),
    source = self.Energy!,
    dest = recipient.Energy
  if (!dest || recipient.Identity === self.Identity)
    throw Error('Transfer requires a different compatible recipient.')
  const amount = finite(a.Amount, 'Amount', 0),
    delivered = finite(amount * finite(dest.Efficiency, 'Recipient efficiency', 0, 1) *
      finite(dest.Stability, 'Recipient stability', 0, 1), 'Delivered ME', 0)
  if (amount <= 0 || delivered <= 0)
    throw Error('Transfer must deliver positive energy.')
  const balance = finite(dest.Current, 'Recipient balance', 0) + delivered
  if (balance > finite(dest.Maximum, 'Recipient capacity', 0))
    throw Error('Recipient storage capacity exceeded.')
  if (balance === dest.Current) throw Error('Transfer is below recipient balance precision.')
  return {
    target: recipient.Identity,
    magnitude: amount,
    transfer: { sent: amount, delivered, recipient },
    apply: () => {
      source.Current -= amount
      dest.Current = balance
      w.transfers.push({
        a: self.Identity,
        b: recipient.Identity,
        amount: delivered,
        time: w.time,
      })
      if (w.transfers.length > 200) w.transfers.shift()
      return delivered
    },
  }
}
export function prepareCharge(
  name: string,
  action: Action,
  args: Args,
  vm: Machine,
  policy: Policy = basePolicy,
) {
  const w = vm.world,
    e = entity(w, vm.executor),
    p = e.Energy!
  const quoted = quote(name, action, args, policy, p.Efficiency)
  const { total, breakdown } = quoted
  const send = action.transfer?.sent ?? 0,
    required = finite(total + send, 'Energy cost', 0)
  const time = Math.floor(w.time)
  const meter = (id: string) => {
    const current = w.meters?.[id]
    return current?.time === time ? current : { time, input: 0, output: 0 }
  }
  const source = meter(e.Identity),
    dest = action.transfer?.recipient
  const recipient = dest ? meter(dest.Identity) : undefined
  const received = action.transfer?.delivered ?? 0
  finite(p.Current, 'Executor balance', 0, finite(p.Maximum, 'Executor capacity', 0))
  finite(p.VitalReserve, 'Executor reserve', 0, p.Maximum)
  const remaining = (p.Current - send) - total
  const output = finite(source.output + required, 'Output meter', 0)
  const input = finite((recipient?.input ?? 0) + received, 'Input meter', 0)
  const outputLimit = finite(p.Output, 'Executor output', 0) *
    finite(e.Condition, 'Condition', 0, 1) * finite(p.Stability, 'Executor stability', 0, 1)
  let reason = ''
  if (required > available(p) || (required > 0 && remaining < p.VitalReserve))
    reason = 'Usable energy exhausted. Protected reserve preserved.'
  else if (output > outputLimit)
    reason = 'Executor output limit reached for this simulation second.'
  else if (dest && input > finite(dest.Energy!.Input, 'Recipient input', 0))
    reason = 'Recipient input limit reached for this simulation second.'
  else if ((send > 0 && p.Current - send === p.Current) || (total > 0 && remaining === p.Current - send))
    reason = 'Debit is below executor balance precision.'
  const details = {
    operation: name,
    executor: e.Identity,
    required,
    available: available(p),
    delivered: reason ? 0 : received,
    loss: reason ? 0 : send - received,
    quantity: action.quantity ?? 0,
    magnitude: action.magnitude ?? 0,
    estimated: total,
    actual: reason ? 0 : total,
    transferred: reason ? 0 : send,
    ...quoted,
    remaining: reason ? p.Current : remaining,
    duration: 0,
    reason: reason || 'Completed',
  }
  if (reason) {
    vm.log(
      'energy',
      name + ' could not draw ' + required.toFixed(2) + ' ME.',
      details,
    )
    throw new Exhausted(reason)
  }
  const spent = finite(vm.spent + total, 'Accumulated fees', 0)
  const ledger = vm.consumption
  const components = { ...ledger.components }
  for (const [component, fee] of Object.entries(breakdown)) {
    components[component] = finite((components[component] ?? 0) + fee, component + ' fees', 0)
  }
  const consumption = {
    components,
    physicalJ: finite(ledger.physicalJ + quoted.physicalJ, 'Accumulated physical work', 0),
    heatRemovedJ: finite(ledger.heatRemovedJ + quoted.heatRemovedJ, 'Accumulated heat removed', 0),
    kineticRemovedJ: finite(ledger.kineticRemovedJ + quoted.kineticRemovedJ, 'Accumulated kinetic energy removed', 0),
    sent: finite(ledger.sent + send, 'Accumulated principal', 0),
    received: finite(ledger.received + received, 'Accumulated delivery', 0),
    loss: finite(ledger.loss + (send - received), 'Accumulated transfer loss', 0),
  }
  return {
    details,
    commit() {
      p.Current -= total
      vm.spent = spent
      vm.maxScale = Math.max(vm.maxScale, details.quantity, details.magnitude)
      Object.assign(ledger, consumption)
      if (required) {
        const meters = w.meters ??= {}
        meters[e.Identity] = { ...source, output }
        if (dest && recipient) meters[dest.Identity] = { ...recipient, input }
      }
    },
  }
}

// Standalone fee hook for callers that manage their own effect commit.
export function charge(name: string, action: Action, args: Args, vm: Machine, policy?: Policy) {
  const payment = prepareCharge(name, action, args, vm, policy)
  payment.commit()
  return payment.details
}
export function recover(w: World, dt: number, period: number, growth: number) {
  for (const e of Object.values(w.entities)) {
    const p = e.Energy
    if (!p || e.kind !== 'living') continue
    const cycles = (dt * e.TimeRate * e.Condition) / period
    p.Maximum = finite(p.Maximum + cycles * growth, 'Maximum', 0)
    p.Current = Math.min(p.Maximum, p.Current + cycles * p.Replenishment)
  }
}
