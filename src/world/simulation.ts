import { distance, finite, point, type Entity, type Vec, type World } from './model'
import { prepareRecovery } from '../engine/energy'
import { addWithRemainder } from './units'
import { defaultSettings, type Settings } from '../engine/costs'
import { planStabilization, prepareSupplyLoss, prepareStabilizationLedger, type SupplyLoss } from './stabilization'
import { firstCollision, pruneContacts, resolveCollision, type Impact } from './collision'
import { endEffect } from './spacetime'
export type ExternalPhysics = {
  /** Advance exactly this supplied world-clock interval using the host's solver. */
  step: (elapsed: number) => void
  /** Reconcile removals or supply changes before another physical step. */
  onSupplyLoss?: (loss: SupplyLoss) => void
  /** Observe a completed clock segment after balance and supply changes commit. */
  afterSegment?: () => void
}
export function advance(
  w: World,
  dt: number,
  settings: Settings = w.rules ?? defaultSettings,
  onImpact?: (impact: Impact) => void,
  externalPhysics?: ExternalPhysics,
) {
  finite(dt, 'Time step', 0)
  const losses: SupplyLoss[] = []
  if (dt === 0) return losses
  const sum = addWithRemainder(w.time, dt, w.clockRemainder)
  let end = finite(sum.value, 'Simulation time', 0, Number.MAX_SAFE_INTEGER)
  const whole = Math.round(end)
  if (whole > w.time && Math.abs(end - whole) <= Math.min(1e-12, 8 * Number.EPSILON * end)) end = whole
  if (end <= w.time) throw Error('Time step is below simulation clock precision.')
  const remainder = sum.remainder + (sum.value - end)
  let impacts = 0
  if (!externalPhysics) pruneContacts(w, settings.materials)
  while (w.time < end) {
    const plan = planStabilization(w, settings)
    const deadline = w.time + plan.duration
    const horizon = Math.min(end, deadline)
    let hit = !externalPhysics && horizon > w.time ? firstCollision(w, settings.materials, horizon - w.time) : undefined
    const next = hit ? Math.min(horizon, w.time + hit.time) : horizon
    if (hit && hit.time > 0 && next === w.time) throw Error('Collision time is below simulation clock precision.')
    if (next > w.time) {
      const elapsed = next - w.time
      const draws = new Map(plan.draws)
      for (const category of [plan.spacetimeDraws, plan.extraDraws])
        for (const [supplier, rate] of category)
          draws.set(supplier, finite((draws.get(supplier) ?? 0) + rate, 'Total maintenance rate', 0))
      const balances = prepareRecovery(w, elapsed, settings.recoveryPeriod, settings.growthPerCycle, draws)
      const ledger = prepareStabilizationLedger(w, next, plan.draws, plan.extraDraws, plan.spacetimeDraws, draws)
      if (externalPhysics) externalPhysics.step(elapsed)
      else move(w, elapsed)
      balances()
      ledger()
      w.time = next
      if (!externalPhysics) pruneContacts(w, settings.materials)
    }
    if (plan.loss && deadline <= next) {
      if (plan.loss.spacetime) endEffect(w, plan.loss.spacetime)
      else if (plan.loss.control) delete w.entities[plan.loss.target].reinforcement
      else prepareSupplyLoss(w, w.entities[plan.loss.target], plan.loss.supplier)()
      losses.push(plan.loss)
      externalPhysics?.onSupplyLoss?.(plan.loss)
    }
    externalPhysics?.afterSegment?.()
    // Finish simultaneous contacts in stable pair order, including at the requested end time.
    for (let simultaneous = 0; hit; simultaneous++) {
      if (simultaneous >= 512 || impacts >= 10_000) throw Error('Collision solver event limit reached.')
      const impact = resolveCollision(w, settings.materials, hit, settings.advancedControl ?? {})
      if (impact) {
        impacts++
        onImpact?.(impact)
      }
      pruneContacts(w, settings.materials)
      hit = firstCollision(w, settings.materials, 0)
    }
  }
  if (remainder) w.clockRemainder = remainder
  else delete w.clockRemainder
  return losses
}

/** Share the laboratory's sampled endpoint rule with external physics hosts. */
export function portalDestination(w: World, e: Entity, position: Vec): Vec {
  if (e.isolated || distance(position, e.Position) === 0) return position
  for (const l of w.links) {
    if (e.Identity === l.a || e.Identity === l.b) continue
    const ends = [w.entities[l.a], w.entities[l.b]]
    if (ends.some(a => !a || a.isolated)) continue
    const entry = ends.findIndex(a => distance(a.Position, position) <= 0.75 && distance(a.Position, e.Position) > 0.75)
    if (entry >= 0) return point(ends[1 - entry].Position, point(position, ends[entry].Position, (a, b) => a - b),
      (a, b) => finite(a + b, 'Portal exit position'))
  }
  return position
}

function move(w: World, dt: number) {
  const moves = new Map<string, { pos: Vec; velocity: Vec }>()
  for (const e of Object.values(w.entities)) {
    const t = dt * e.TimeRate
    const velocity = point(e.Velocity, e.Acceleration, (v, a) =>
      finite(v + a * t, 'Velocity'),
    )
    const pos = e.Position.map((x, i) =>
      finite(
        x + (e.Velocity[i] * t + 0.5 * e.Acceleration[i] * t * t) * e.scale,
        'Position',
      ),
    ) as Vec
    moves.set(e.Identity, { pos: portalDestination(w, e, pos), velocity })
  }
  for (const [id, m] of moves) {
    w.entities[id].Position = m.pos
    w.entities[id].Velocity = m.velocity
  }
}
