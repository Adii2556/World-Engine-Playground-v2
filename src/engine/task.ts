import type { Entity, Geometry, Vec } from '../world/model'

export type TaskWork = { complexity: number; precisionChannels: number }

export function geometryChannels(geometry: Geometry) {
  return Object.keys(geometry.dims).length
}

export function vectorChannels(before: Vec, after: Vec) {
  return Math.max(1, after.filter((value, i) => value !== before[i]).length)
}

export function controlTask(channels: number): TaskWork {
  return { complexity: 1 + 0.5 * Math.max(0, channels - 1), precisionChannels: channels }
}

function different(a: number, b: number) {
  return Math.abs(a - b) > 1e-12 * Math.max(Math.abs(a), Math.abs(b))
}

export function creationTask(e: Entity, defaultPosition: Vec, referenceTemperature: number, referenceDensity: number,
  inputs = 0): TaskWork {
  let channels = geometryChannels(e.Geometry)
  channels += Number(different(e.Density, referenceDensity))
  channels += Number(e.Temperature !== referenceTemperature)
  channels += e.Velocity.filter(v => v !== 0).length
  channels += e.Position.filter((value, i) => value !== defaultPosition[i]).length
  channels += e.Direction.filter((value, i) => value !== [0, 1, 0][i]).length
  channels += Number(e.Pressure !== 101325) + Number(e.Angle !== 0) + Number(e.Condition !== 1)
  return controlTask(channels + inputs)
}

export function bodyTask(before: Entity, after: Pick<Entity, 'Geometry' | 'Density'>) {
  return controlTask(geometryChannels(after.Geometry) + Number(different(before.Density, after.Density)))
}

export function propertyTask(before: Entity, key: keyof Entity, value: unknown) {
  const original = before[key]
  return controlTask(Array.isArray(original) && Array.isArray(value)
    ? vectorChannels(original as Vec, value as Vec) : typeof value === 'number' ? 1 : 0)
}
