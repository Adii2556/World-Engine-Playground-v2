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
    delivered = amount * dest.Efficiency * dest.Stability
  if (amount <= 0 || delivered <= 0)
    throw Error('Transfer must deliver positive energy.')
  if (dest.Current + delivered > dest.Maximum)
    throw Error('Recipient storage capacity exceeded.')
  return {
    target: recipient.Identity,
    magnitude: amount,
    apply: () => {
      source.Current -= amount
      dest.Current += delivered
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
export function charge(
  name: string,
  action: Action,
  args: Args,
  vm: Machine,
  policy: Policy = basePolicy,
) {
  const { total, breakdown } = quote(name, action, args, policy)
  const w = vm.world,
    e = entity(w, vm.executor),
    p = e.Energy!
  const send = name === 'Modify.TransferEnergy' ? args.Amount : 0,
    required = finite(total + send, 'Energy cost', 0)
  const time = Math.floor(w.time),
    meters = (w.meters ??= {})
  const meter = (id: string) =>
    meters[id]?.time === time ? meters[id] : { time, input: 0, output: 0 }
  const source = meter(e.Identity),
    dest = send ? entity(w, args.Target.id) : undefined
  const recipient = dest ? meter(dest.Identity) : undefined
  const received = dest
    ? send * dest.Energy!.Efficiency * dest.Energy!.Stability
    : 0
  let reason = ''
  if (required > available(p))
    reason = 'Usable energy exhausted. Protected reserve preserved.'
  else if (source.output + required > p.Output * e.Condition * p.Stability)
    reason = 'Executor output limit reached for this simulation second.'
  else if (dest && recipient && recipient.input + received > dest.Energy!.Input)
    reason = 'Recipient input limit reached for this simulation second.'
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
    breakdown,
    remaining: p.Current - (reason ? 0 : required),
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
  p.Current -= total
  vm.spent += total
  vm.maxScale = Math.max(vm.maxScale, details.quantity, details.magnitude)
  for (const [component, fee] of Object.entries(breakdown)) {
    const totals = vm.consumption.components
    totals[component] = (totals[component] ?? 0) + fee
  }
  vm.consumption.sent += send
  vm.consumption.received += received
  vm.consumption.loss += send - received
  if (required) {
    meters[e.Identity] = { ...source, output: source.output + required }
    if (dest && recipient)
      meters[dest.Identity] = {
        ...recipient,
        input: recipient.input + received,
      }
  }
  return details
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
