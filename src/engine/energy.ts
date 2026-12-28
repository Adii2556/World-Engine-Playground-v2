import { available, energyRemainder, entity, finite, type EnergyMeter, type Entity, type World } from '../world/model'
import { addWithRemainder } from '../world/units'
import type { Action, Args, Context } from './native'
import { quote, basePolicy, type Policy } from './costs'
import type { Machine } from './runtime'
import { prepareControlTransfer } from '../world/reinforcement'
export class Exhausted extends Error {}
export function meterAt(w: World, id: string, second: number): EnergyMeter {
  const meter = w.meters?.[id]
  return meter?.time === second ? meter : { time: second, input: 0, output: 0 }
}
export function withOutput(meter: EnergyMeter, amount: number): EnergyMeter {
  return withMeter(meter, 'output', amount)
}
function withMeter(meter: EnergyMeter, field: 'input' | 'output', amount: number): EnergyMeter {
  const key = field === 'input' ? 'inputRemainder' : 'outputRemainder'
  const carry = meter[key] ?? 0
  const result = addWithRemainder(meter[field], amount, carry)
  if (amount > 0 && unchanged(result, meter[field], carry)) throw Error('Energy meter increment is below precision.')
  const next = { ...meter, [field]: finite(result.value, field + ' meter', 0) }
  if (result.remainder) next[key] = result.remainder
  else delete next[key]
  return next
}
type Rounded = ReturnType<typeof addWithRemainder>
function unchanged(result: Rounded, value: number, remainder: number) {
  return result.value === value && result.remainder === remainder
}
function exceeds(value: number, remainder: number, limit: number) {
  return value > limit || (value === limit && remainder > 0)
}
function balanceAfter(e: Entity, delta: number): Rounded {
  return addWithRemainder(e.Energy!.Current, delta, energyRemainder(e))
}
function setBalance(e: Entity, result: Rounded) {
  e.Energy!.Current = result.value
  if (result.remainder) e.stabilizationCarry = { balance: result.value, remainder: result.remainder }
  else delete e.stabilizationCarry
}
export function outputCapacity(e: Entity) {
  return finite(e.Energy!.Output, 'Executor output', 0) *
    finite(e.Condition, 'Condition', 0, 1) * finite(e.Energy!.Stability, 'Executor stability', 0, 1)
}
export function transfer(
  name: string,
  a: Args,
  ctx: Context,
): Action | undefined {
  if (name !== 'Modify.TransferEnergy') return
  const { world: w, self } = ctx
  const recipient = entity(w, a.Target.id), dest = recipient.Energy
  if (!dest) return prepareControlTransfer(recipient, a.Amount, ctx)
  if (recipient.Identity === self.Identity)
    throw Error('Transfer requires a different compatible recipient.')
  const amount = finite(a.Amount, 'Amount', 0),
    delivered = finite(amount * finite(dest.Efficiency, 'Recipient efficiency', 0, 1) *
      finite(dest.Stability, 'Recipient stability', 0, 1), 'Delivered ME', 0)
  if (amount <= 0 || delivered <= 0)
    throw Error('Transfer must deliver positive energy.')
  finite(dest.Current, 'Recipient balance', 0)
  const balance = balanceAfter(recipient, delivered)
  if (exceeds(balance.value, balance.remainder, finite(dest.Maximum, 'Recipient capacity', 0)))
    throw Error('Recipient storage capacity exceeded.')
  if (unchanged(balance, dest.Current, energyRemainder(recipient))) throw Error('Transfer is below recipient balance precision.')
  return {
    target: recipient.Identity,
    magnitude: amount,
    transfer: { sent: amount, delivered, recipient },
    apply: () => {
      setBalance(self, balanceAfter(self, -amount))
      setBalance(recipient, balance)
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
  const source = meterAt(w, e.Identity, time),
    dest = action.transfer?.recipient
  const recipient = dest ? meterAt(w, dest.Identity, time) : undefined
  const received = action.transfer?.delivered ?? 0
  finite(p.Current, 'Executor balance', 0, finite(p.Maximum, 'Executor capacity', 0))
  finite(p.VitalReserve, 'Executor reserve', 0, p.Maximum)
  const initialRemainder = energyRemainder(e)
  const afterSend = balanceAfter(e, -send)
  const remaining = addWithRemainder(afterSend.value, -total, afterSend.remainder)
  const updatedSource = withOutput(send ? withOutput(source, send) : source, total)
  const updatedRecipient = recipient ? withMeter(recipient, 'input', received) : undefined
  const outputLimit = outputCapacity(e)
  let reason = ''
  if (required > 0 && (remaining.value < p.VitalReserve || (remaining.value === p.VitalReserve && remaining.remainder < 0)))
    reason = 'Usable energy exhausted. Protected reserve preserved.'
  else if (required > 0 && exceeds(updatedSource.output, updatedSource.outputRemainder ?? 0, outputLimit))
    reason = 'Executor output limit reached for this simulation second.'
  else if (dest && updatedRecipient && exceeds(updatedRecipient.input, updatedRecipient.inputRemainder ?? 0,
      finite(dest.Energy!.Input, 'Recipient input', 0)))
    reason = 'Recipient input limit reached for this simulation second.'
  else if ((send > 0 && unchanged(afterSend, p.Current, initialRemainder)) ||
      (total > 0 && unchanged(remaining, afterSend.value, afterSend.remainder)))
    reason = 'Debit is below executor balance precision.'
  const details = {
    operation: name,
    executor: e.Identity,
    required,
    available: available(p, initialRemainder),
    delivered: reason ? 0 : received,
    loss: reason ? 0 : send - received,
    quantity: action.quantity ?? 0,
    ...(action.reconstructionInputs && { reconstructionInputs: action.reconstructionInputs }),
    ...(action.incorporation && !reason && { incorporation: action.incorporation }),
    ...(action.structuralLoad && !reason && { structuralLoad: action.structuralLoad }),
    magnitude: action.magnitude ?? 0,
    estimated: total,
    actual: reason ? 0 : total,
    transferred: reason ? 0 : send,
    ...quoted,
    remaining: reason ? p.Current : remaining.value,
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
  const componentsJ = { ...ledger.componentsJ }
  for (const [component, joules] of Object.entries(quoted.componentsJ)) {
    componentsJ[component] = finite((componentsJ[component] ?? 0) + joules, component + ' work (J)', 0)
  }
  const consumption = {
    components,
    componentsJ,
    physicalJ: finite(ledger.physicalJ + quoted.physicalJ, 'Accumulated physical work', 0),
    heatRemovedJ: finite(ledger.heatRemovedJ + quoted.heatRemovedJ, 'Accumulated heat removed', 0),
    kineticRemovedJ: finite(ledger.kineticRemovedJ + quoted.kineticRemovedJ, 'Accumulated kinetic energy removed', 0),
    sent: finite(ledger.sent + send, 'Accumulated principal', 0),
    received: finite(ledger.received + received, 'Accumulated delivery', 0),
    loss: finite(ledger.loss + (send - received), 'Accumulated transfer loss', 0),
  }
  const taskMetrics = {
    complexity: finite(vm.taskMetrics.complexity + quoted.taskComplexity, 'Accumulated task complexity', 0),
    information: finite(vm.taskMetrics.information + quoted.informationUnits, 'Accumulated information', 0),
    precision: Math.max(vm.taskMetrics.precision, quoted.precisionUnits),
  }
  return {
    details,
    commit() {
      if (total) setBalance(e, balanceAfter(e, -total))
      vm.spent = spent
      vm.maxScale = Math.max(vm.maxScale, details.quantity, details.magnitude)
      Object.assign(ledger, consumption)
      Object.assign(vm.taskMetrics, taskMetrics)
      if (required) {
        const meters = w.meters ??= {}
        if (w.entities[e.Identity]) meters[e.Identity] = updatedSource
        if (dest && updatedRecipient) meters[dest.Identity] = updatedRecipient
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
export function cyclesPerSecond(e: Entity, period: number) {
  // Local acceleration cannot grant additional recovery or capacity growth.
  return e.kind === 'living' ? Math.min(1, e.TimeRate) * e.Condition / period : 0
}
export function prepareRecovery(w: World, dt: number, period: number, growth: number, draws?: ReadonlyMap<string, number>) {
  const updates: Array<() => void> = []
  for (const e of Object.values(w.entities)) {
    const p = e.Energy
    if (!p) continue
    const cycles = cyclesPerSecond(e, period)
    const draw = draws?.get(e.Identity) ?? 0
    const maximum = finite(p.Maximum + dt * (cycles * growth), 'Maximum', 0)
    const { value: balance, remainder } = balanceAfter(e, dt * (cycles * p.Replenishment - draw))
    const floor = draw > 0 ? Math.min(p.Current, p.VitalReserve) : 0
    const current = finite(Math.min(maximum, Math.max(floor, balance)), 'Recovered balance', 0)
    const carry = remainder && Number.isFinite(remainder) && balance === current &&
      !(balance === floor && remainder < 0) && !(balance === maximum && remainder > 0)
    updates.push(() => {
      p.Maximum = maximum
      setBalance(e, { value: current, remainder: carry ? remainder : 0 })
    })
  }
  return () => { for (const apply of updates) apply() }
}
export function recover(w: World, dt: number, period: number, growth: number) {
  prepareRecovery(w, dt, period, growth)()
}
