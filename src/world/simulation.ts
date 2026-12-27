import { distance, finite, point, type Vec, type World } from './model'
import { prepareRecovery } from '../engine/energy'
import { addWithRemainder } from './units'
import { defaultSettings, type Settings } from '../engine/costs'
import { planStabilization, prepareSupplyLoss, prepareStabilizationLedger, type SupplyLoss } from './stabilization'
export function advance(
  w: World,
  dt: number,
  settings: Settings = w.rules ?? defaultSettings,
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
  while (w.time < end) {
    const plan = planStabilization(w, settings)
    const deadline = w.time + plan.duration
    const next = Math.min(end, deadline)
    if (next > w.time) {
      const elapsed = next - w.time
      const balances = prepareRecovery(w, elapsed, settings.recoveryPeriod, settings.growthPerCycle, plan.draws)
      const ledger = prepareStabilizationLedger(w, next, plan.draws)
      move(w, elapsed)
      balances()
      ledger()
      w.time = next
    }
    if (plan.loss && deadline <= end) {
      prepareSupplyLoss(w, w.entities[plan.loss.target], plan.loss.supplier)()
      losses.push(plan.loss)
    }
  }
  if (remainder) w.clockRemainder = remainder
  else delete w.clockRemainder
  return losses
}

function move(w: World, dt: number) {
  const moves = new Map<string, { pos: Vec; velocity: Vec }>()
  for (const e of Object.values(w.entities)) {
    const t = dt * e.TimeRate
    const velocity = point(e.Velocity, e.Acceleration, (v, a) =>
      finite(v + a * t, 'Velocity'),
    )
    let pos = e.Position.map((x, i) =>
      finite(
        x + (e.Velocity[i] * t + 0.5 * e.Acceleration[i] * t * t) * e.scale,
        'Position',
      ),
    ) as Vec
    if (!e.isolated && distance(pos, e.Position) > 0)
      for (const l of w.links) {
        if (e.Identity === l.a || e.Identity === l.b) continue
        const ends = [w.entities[l.a], w.entities[l.b]]
        if (ends.some((a) => !a || a.isolated)) continue
        const entry = ends.findIndex(
          (a) =>
            distance(a.Position, pos) <= 0.75 &&
            distance(a.Position, e.Position) > 0.75,
        )
        if (entry >= 0) {
          pos = point(
            ends[1 - entry].Position,
            point(pos, ends[entry].Position, (a, b) => a - b),
            (a, b) => a + b,
          )
          break
        }
      }
    moves.set(e.Identity, { pos, velocity })
  }
  for (const [id, m] of moves) {
    w.entities[id].Position = m.pos
    w.entities[id].Velocity = m.velocity
  }
}
