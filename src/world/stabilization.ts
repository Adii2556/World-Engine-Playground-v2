import { cyclesPerSecond, meterAt, outputCapacity, withOutput } from '../engine/energy'
import type { Settings } from '../engine/costs'
import { resolveBody } from './geometry'
import { DEFAULT_STABILIZATION_W_PER_KG } from './materials'
import { available, energyRemainder, removeEntity, type EffectSupply, type Entity, type World } from './model'
import { finite, joulesToME } from './units'
import { controlSupply } from './reinforcement'
import { localEffects, type EffectLoss } from './spacetime'

type Share = { supplier: string; massKg: number }
export type SupplyLoss = { target: string; supplier: string; reason: string; control?: true; spacetime?: EffectLoss }
type SupplyPlan = { draws: Map<string, number>; extraDraws: Map<string, number>; spacetimeDraws: Map<string, number>; duration: number; loss?: SupplyLoss }

// Prepare the entire change first so voluntary release can use the normal cast transaction.
export function prepareSupplyLoss(w: World, e: Entity, supplier: string) {
  const source = e.provenance
  const share = source?.additions?.find(s => s.supplier === supplier)
  if (!source || (!share && !(source.origin === 'temporary' && source.supplier === supplier)))
    throw Error('This executor does not supply the target.')
  if (source.origin === 'temporary') return () => removeEntity(w, e.Identity)
  const body = resolveBody(e.kind, e, { Mass: Math.max(0, e.Mass - share!.massKg) })
  const kept = source.additions!.filter(s => s !== share)
  const { additions, ...base } = source
  const provenance = kept.length ? { ...base, additions: kept } : base
  return () => { Object.assign(e, body, { provenance }) }
}

export function supplyGroups(e: Entity): Share[][] {
  const source = e.provenance
  if (!source) return []
  const additions = source.additions ?? []
  if (source.origin !== 'temporary') return additions.map(share => [share])
  const extraMass = additions.reduce((sum, share) => sum + share.massKg, 0)
  const baseMass = Math.max(0, e.Mass - extraMass)
  if (baseMass === 0 && additions.length) return [additions]
  return [[{ supplier: source.supplier, massKg: baseMass }, ...additions]]
}

export function stabilizationPower(e: Entity, massKg: number, settings: Settings) {
  const coefficient = settings.materials[e.Material]?.StabilizationWPerKg ?? DEFAULT_STABILIZATION_W_PER_KG
  if (massKg === 0 || coefficient === 0) return 0
  return finite(massKg * coefficient, 'Stabilization power (W)', Number.MIN_VALUE)
}

// Remove roundoff when a previously funded interval ends exactly at a limit.
function room(total: number, used: number, scale = 0) {
  const difference = total - used
  if (!Number.isFinite(difference)) return difference
  const magnitude = Math.max(Math.abs(total), Math.abs(used))
  const tolerance = Math.min(8 * Number.EPSILON * Math.max(scale, magnitude), 1e-9 * magnitude)
  return Math.abs(difference) <= tolerance ? 0 : difference
}

type Budget = {
  rate: number; heldBalance: number; heldOutput: number
  balance: number; balanceScale: number; recovery: number; output: number; windowOutput: number
}

function coveredTime(availableME: number, rate: number, window: number, scale: number) {
  if (rate === 0) return window
  if (availableME <= 0) return 0
  return room(availableME, rate * window, scale) >= 0 ? window : availableME / rate
}

export function planStabilization(w: World, settings: Settings): SupplyPlan {
  const second = Math.floor(w.time), window = second + 1 - w.time
  const budgets = new Map<string, Budget>()
  const draws = new Map<string, number>()
  const extraDraws = new Map<string, number>()
  const spacetimeDraws = new Map<string, number>()
  const plannedDraws = { draws, extraDraws, spacetimeDraws }
  let duration = Infinity
  let loss: SupplyLoss | undefined
  function budgetFor(owner: Entity) {
    const supplier = owner.Identity, pool = owner.Energy!
    let budget = budgets.get(supplier)
    if (!budget) {
      const output = outputCapacity(owner)
      const meter = meterAt(w, supplier, second)
      budget = { rate: 0, heldBalance: 0, heldOutput: 0, balance: available(pool, energyRemainder(owner)),
        balanceScale: pool.Current, recovery: cyclesPerSecond(owner, settings.recoveryPeriod) * pool.Replenishment,
        output, windowOutput: (output - meter.output) - (meter.outputRemainder ?? 0) }
      budgets.set(supplier, budget)
    }
    return budget
  }
  function coverageFor(budget: Budget, rate: number) {
    const net = Math.max(0, rate - Math.max(0, budget.recovery - budget.rate))
    const byBalance = coveredTime(room(budget.balance, budget.heldBalance), net, window, budget.balanceScale)
    const byOutput = room(budget.output, budget.rate + rate) < 0 ? 0 :
      coveredTime(room(budget.windowOutput, budget.heldOutput), rate, window, budget.output)
    return { net, coverage: Math.min(byBalance, byOutput),
      reason: byOutput <= byBalance ? 'output exhausted' : 'usable energy exhausted' }
  }
  function reserve(budget: Budget, rate: number, net: number, funded: number) {
    budget.heldBalance += net * funded
    budget.heldOutput += rate * funded
    budget.rate += rate
  }
  const entities = Object.values(w.entities).sort((a, b) =>
    Number(a.Identity.slice(4)) - Number(b.Identity.slice(4)) || (a.Identity < b.Identity ? -1 : 1))
  for (const e of entities) {
    for (const group of supplyGroups(e)) {
      const reservations = []
      let funded = window
      let shortage: SupplyLoss | undefined
      for (const { supplier, massKg } of group) {
        const owner = w.entities[supplier], pool = owner?.Energy
        const failure = (reason: string) => ({ ...plannedDraws, duration: 0, loss: { target: e.Identity, supplier, reason } })
        if (!pool) return failure('supplier unavailable')
        if (e.Condition <= 0) return failure('target condition exhausted')
        let rate: number
        try {
          const power = stabilizationPower(e, massKg, settings)
          if (power === 0) continue
          if (pool.Efficiency === 0 || pool.Current < pool.VitalReserve) return failure('supplier unavailable')
          rate = joulesToME(power, pool.Efficiency)
        } catch {
          return failure('stabilization rate outside numeric range')
        }
        const budget = budgetFor(owner)
        if (budget.rate + rate === budget.rate) return failure('stabilization supply below rate precision')
        const { net, coverage, reason } = coverageFor(budget, rate)
        if (room(coverage, funded) < 0 || coverage === 0) {
          funded = coverage
          shortage = { target: e.Identity, supplier, reason }
        }
        if (funded === 0) return { ...plannedDraws, duration: 0, loss: shortage }
        reservations.push({ supplier, budget, rate, net })
      }
      // All suppliers of a temporary object must cover the same interval.
      for (const { supplier, budget, rate, net } of reservations) {
        reserve(budget, rate, net, funded)
        draws.set(supplier, budget.rate)
      }
      if (shortage && funded < duration) { duration = funded; loss = shortage }
    }
  }
  // Minimum material stabilization has priority over spacetime, which in turn
  // has priority over optional structural reinforcement.
  const effects: { supply: EffectSupply; effect: EffectLoss }[] = []
  for (const e of entities)
    for (const effect of localEffects) {
      const supply = e.spacetime?.[effect]
      if (supply) effects.push({ supply, effect: { target: e.Identity, effect } })
    }
  for (const l of w.links)
    if (l.supply) effects.push({ supply: l.supply, effect: { target: l.a, destination: l.b, effect: 'portal' } })
  for (const { supply, effect } of effects) {
    const { supplier, powerW } = supply
    const endEffect = (reason: string): SupplyLoss => ({ target: effect.target, supplier, reason, spacetime: effect })
    const owner = w.entities[supplier], pool = owner?.Energy
    if (!pool) return { ...plannedDraws, duration: 0, loss: endEffect('supplier unavailable') }
    if (powerW === 0) continue
    if (pool.Efficiency <= 0 || pool.Current < pool.VitalReserve)
      return { ...plannedDraws, duration: 0, loss: endEffect('supplier unavailable') }
    let rate: number
    try { rate = joulesToME(powerW, pool.Efficiency) }
    catch { return { ...plannedDraws, duration: 0, loss: endEffect('spacetime rate outside numeric range') } }
    const budget = budgetFor(owner)
    if (budget.rate + rate === budget.rate)
      return { ...plannedDraws, duration: 0, loss: endEffect('spacetime supply below rate precision') }
    const { net, coverage, reason } = coverageFor(budget, rate)
    if (coverage === 0) return { ...plannedDraws, duration: 0, loss: endEffect(reason) }
    reserve(budget, rate, net, coverage)
    spacetimeDraws.set(supplier, finite((spacetimeDraws.get(supplier) ?? 0) + rate, 'Spacetime supply rate', 0))
    if (room(coverage, window) < 0 && coverage < duration) { duration = coverage; loss = endEffect(reason) }
  }
  for (const e of entities) {
    if (!e.reinforcement) continue
    const supplier = e.reinforcement.supplier
    const endControl = (reason: string): SupplyLoss => ({ target: e.Identity, supplier, reason, control: true })
    const supply = controlSupply(w, e, settings.materials, settings.advancedControl)
    if (!supply) return { ...plannedDraws, duration: 0, loss: endControl('additional supply unavailable') }
    const budget = budgetFor(supply.owner)
    if (budget.rate + supply.rate === budget.rate)
      return { ...plannedDraws, duration: 0, loss: endControl('additional supply below rate precision') }
    const { net, coverage, reason } = coverageFor(budget, supply.rate)
    if (coverage === 0) return { ...plannedDraws, duration: 0, loss: endControl(reason) }
    reserve(budget, supply.rate, net, coverage)
    extraDraws.set(supplier, finite((extraDraws.get(supplier) ?? 0) + supply.rate, 'Additional supply rate', 0))
    if (room(coverage, window) < 0 && coverage < duration) { duration = coverage; loss = endControl(reason) }
  }
  if (!loss) {
    // Skip whole fully funded seconds. Reallocate at the start of the first
    // window in which opening balances and recovery cannot cover every share.
    for (const b of budgets.values()) {
      if (b.rate <= b.recovery) continue
      const depletedAt = w.time + b.balance / (b.rate - b.recovery)
      duration = Math.min(duration, Math.max(second + 1, Math.floor(depletedAt)) - w.time)
    }
  }
  return { ...plannedDraws, duration, loss }
}

export function prepareStabilizationLedger(w: World, end: number, draws: ReadonlyMap<string, number>,
  extraDraws: ReadonlyMap<string, number>, spacetimeDraws: ReadonlyMap<string, number>, totalDraws: ReadonlyMap<string, number>) {
  const lastSecond = Math.ceil(end) - 1
  const updates: Array<() => void> = []
  for (const [id, rate] of totalDraws) {
    const elapsedTotal = end - w.time
    const base = draws.get(id) ?? 0, extra = extraDraws.get(id) ?? 0
    const spacetime = spacetimeDraws.get(id) ?? 0
    const total = finite((w.stabilizationPaid?.[id] ?? 0) + base * elapsedTotal, 'Total stabilization (ME)', 0)
    const controlTotal = finite((w.reinforcementPaid?.[id] ?? 0) + extra * elapsedTotal, 'Total additional supply (ME)', 0)
    const spacetimeTotal = finite((w.spacetimePaid?.[id] ?? 0) + spacetime * elapsedTotal, 'Total spacetime supply (ME)', 0)
    const meter = meterAt(w, id, lastSecond)
    const elapsed = end - Math.max(w.time, lastSecond)
    const updated = withOutput(meter, rate * elapsed)
    const limit = outputCapacity(w.entities[id])
    if (updated.output > limit || (updated.output === limit && (updated.outputRemainder ?? 0) > 0)) {
      updated.output = limit
      delete updated.outputRemainder
    }
    updates.push(() => {
      const meters = w.meters ??= {}
      if (base) (w.stabilizationPaid ??= {})[id] = total
      if (extra) (w.reinforcementPaid ??= {})[id] = controlTotal
      if (spacetime) (w.spacetimePaid ??= {})[id] = spacetimeTotal
      meters[id] = updated
    })
  }
  return () => { for (const apply of updates) apply() }
}
