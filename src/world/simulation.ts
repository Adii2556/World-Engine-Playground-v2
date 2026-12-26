import { distance, finite, point, type Vec, type World } from './model'
import { recover } from '../engine/energy'
import { defaultSettings, type Settings } from '../engine/costs'
export function advance(
  w: World,
  dt: number,
  settings: Settings = defaultSettings,
) {
  finite(dt, 'Time step', 0)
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
  recover(w, dt, settings.recoveryPeriod, settings.growthPerCycle)
  w.time = finite(w.time + dt, 'Simulation time')
}
