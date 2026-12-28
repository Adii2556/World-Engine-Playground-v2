import { distance, type Entity } from '../world/model'
import type { Material } from '../world/materials'
import { geometryChannels } from './task'

export type InformationWork = {
  access?: number; depth?: number; scope?: number; candidates?: number; filtering?: number; results?: number
}

// Scope and access are expressed in logarithmic distance units. Clamp only the
// unrepresentable difference between two otherwise finite world coordinates.
export function rangeUnits(metres: number) {
  return Math.log2(1 + Math.min(metres, Number.MAX_VALUE))
}
export function accessUnits(self: Entity, target: Entity) {
  return self === target ? 0 : rangeUnits(distance(self.Position, target.Position))
}

export function propertyInformation(self: Entity, target: Entity, field: string, value: unknown) {
  const channels = field === 'Geometry' ? geometryChannels(target.Geometry) :
    field === 'Position' || field === 'Velocity' || field === 'Direction' || field === 'Acceleration' ? 3 :
      typeof value === 'number' ? 1 : 0
  const internal = field.startsWith('Energy.') || ['Condition', 'Density', 'Temperature', 'Pressure'].includes(field)
  const derived = ['Area', 'Volume', 'Speed', 'Distance', 'Quantity', 'Diameter'].includes(field)
  return { information: { access: accessUnits(self, target), depth: Math.max(1, channels) + Number(internal || derived || field === 'Geometry') },
    precisionChannels: channels }
}

// Structural and category proxies deliberately exclude hidden material names,
// compositions and coefficients so prices cannot fingerprint discoveries.
function materialDepth(e: Pick<Entity, 'kind' | 'Geometry'>) {
  const category = e.kind === 'living' || e.kind === 'projection' ? 3 : e.kind === 'matter' ? 1 : 2
  return category + geometryChannels(e.Geometry)
}

export function identifyInformation(self: Entity, e: Entity, knownMaterial?: Material) {
  const composition = Math.log2(1 + Object.keys(knownMaterial?.ReconstructionInputs ?? {}).length)
  return { information: { access: accessUnits(self, e), depth: 3 + materialDepth(e) + composition }, precisionChannels: 1 }
}

export function blueprintInformation(e: Pick<Entity, 'kind' | 'Geometry'>, access = 0) {
  // Four XYZ vectors, seven numeric scalars, the dimensions, and categorical metadata.
  const numeric = 19 + geometryChannels(e.Geometry)
  return { information: { access, depth: numeric + 4 + materialDepth(e) }, precisionChannels: numeric }
}
