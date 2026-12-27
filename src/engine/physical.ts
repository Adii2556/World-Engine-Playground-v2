import type { Entity, Material } from '../world/model'
import { checkSpellAcceleration, motionChange } from './motion'
import { thermalChange } from './thermal'

type State = Pick<Entity, 'Material' | 'kind' | 'Mass' | 'Temperature' | 'Geometry' | 'Velocity' | 'Acceleration'>

export function physicalChange(before: State | undefined, after: State, registry: Record<string, Material>, sourceTemperature?: number) {
  checkSpellAcceleration(before?.Acceleration, after.Acceleration)
  const motion = motionChange(before, after)
  return {
    ...thermalChange(before, after, registry, sourceTemperature),
    motion: motion.impulseNs > 0 ? motion : undefined,
  }
}
