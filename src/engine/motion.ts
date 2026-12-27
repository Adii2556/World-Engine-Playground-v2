import type { Entity, Vec } from '../world/model'
import { distance } from '../world/model'
import { finite } from '../world/units'

type MotionState = Pick<Entity, 'Mass' | 'Velocity'>
const rest: Vec = [0, 0, 0]
// Upper bound of the playground's classical motion model, in m/s.
const maxSpeed = 3_000_000

export function checkSpellAcceleration(before: Vec | undefined, after: Vec) {
  if (after.some(value => value !== 0) && after.some((value, i) => value !== before?.[i]))
    throw Error('Sustained spell acceleration is unsupported. Use Modify.ApplyForce with a finite duration.')
}

export function motionChange(before: MotionState | undefined, after: MotionState) {
  const from = before?.Velocity ?? rest
  const to = after.Velocity
  const speed = finite(Math.hypot(...to), 'Classical speed (m/s)', 0, maxSpeed)
  finite(Math.hypot(...from), 'Initial classical speed (m/s)', 0, maxSpeed)
  if (after.Mass === 0 && speed > 0) throw Error('Classical motion requires positive mass.')
  const oldMass = before?.Mass ?? 0
  const retained = Math.min(oldMass, after.Mass)
  const added = Math.max(0, after.Mass - oldMass)

  // Difference of squares per axis preserves small velocity edits. Removed
  // mass leaves with its motion, while newly materialized mass starts at rest.
  const deltaPerKg = to.reduce((sum, v, i) => sum + 0.5 * (v - from[i]) * (v + from[i]), 0)
  const retainedDelta = finite(retained * deltaPerKg, 'Kinetic energy change (J)')
  const addedKinetic = finite(added * (0.5 * speed ** 2), 'Added kinetic energy (J)', 0)
  const deltaSpeed = distance(from, to)
  const impulseNs = finite(retained * deltaSpeed + added * speed, 'Controlled impulse (N·s)',
    (retained > 0 && deltaSpeed > 0) || (added > 0 && speed > 0) ? Number.MIN_VALUE : 0)
  return {
    kineticJ: finite(Math.max(0, retainedDelta) + addedKinetic, 'Kinetic work (J)', 0),
    kineticRemovedJ: Math.max(0, -retainedDelta),
    impulseNs,
  }
}
