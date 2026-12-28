import { defaultBody, derived, resolveBody, type Body } from './geometry'
import { checkTemperature, defaults, type Material } from './materials'
import { finite } from './units'
import type { MatterProvenance } from './provenance'
export { defaults, type Material } from './materials'
export { finite } from './units'
import { directions, materials } from '../language/catalog'
export type Vec = [number, number, number]
export type Geometry = {
  tag: 'geometry'
  shape: string
  dims: Record<string, number>
}
export type Pool = {
  Current: number
  Maximum: number
  VitalReserve: number
  Replenishment: number
  Output: number
  Input: number
  Efficiency: number
  Stability: number
}
export type EffectSupply = { supplier: string; powerW: number }
export type LocalEffect = 'scale' | 'isolation' | 'time'
export type Portal = { a: string; b: string; supply?: EffectSupply }
export type Entity = {
  Identity: string
  Name: string
  Material: string
  kind: string
  Position: Vec
  Direction: Vec
  Velocity: Vec
  Acceleration: Vec
  Temperature: number
  Mass: number
  Condition: number
  Geometry: Geometry
  Angle: number
  TimeRate: number
  Density: number
  Pressure: number
  Resistance: number
  Energy?: Pool
  discipline?: { mastery: number; control: number }
  reinforcement?: { supplier: string; powerMEPerSecond: number }
  spacetime?: Partial<Record<LocalEffect, EffectSupply>>
  // The unrounded fraction of the last energy balance, in ME.
  stabilizationCarry?: { balance: number; remainder: number }
  provenance?: MatterProvenance
  bound: boolean
  scale: number
  isolated: boolean
}
export type EnergyMeter = { time: number; input: number; output: number; outputRemainder?: number; inputRemainder?: number }
export type World = {
  version: 2
  geometryVersion?: 1
  provenanceVersion?: 1
  discoveries?: string[]
  blueprints?: Record<string, ReturnType<typeof physical>>
  rules?: import('../engine/costs').Settings
  meters?: Record<string, EnergyMeter>
  stabilizationPaid?: Record<string, number>
  reinforcementPaid?: Record<string, number>
  spacetimePaid?: Record<string, number>
  collisionContacts?: [string, string][]
  name: string
  time: number
  clockRemainder?: number
  next: number
  executor: string
  entities: Record<string, Entity>
  links: Portal[]
  transfers: { a: string; b: string; amount: number; time: number }[]
}
export function knowsMaterial(w: World, name: string) {
  return materials.includes(name) || (w.discoveries ?? []).includes(name)
}
export const ref = (id: string) => ({ tag: 'entity', id })
export const vector = (v: Vec) => ({ tag: 'vector', v })
export const point = (a: Vec, b: Vec, f: (a: number, b: number) => number) =>
  a.map((n, i) => f(n, b[i])) as Vec
export const distance = (a: Vec, b: Vec) =>
  Math.hypot(...point(a, b, (x, y) => x - y))
export function pool(max: number, reserve = 5): Pool {
  return {
    Current: max,
    Maximum: max,
    VitalReserve: reserve,
    Replenishment: 7,
    Output: 100,
    Input: 100,
    Efficiency: 1,
    Stability: 1,
  }
}
export function newWorld(name: string): World {
  return {
    version: 2,
    geometryVersion: 1,
    provenanceVersion: 1,
    name,
    time: 0,
    next: 1,
    executor: '',
    entities: {},
    links: [],
    transfers: [],
  }
}
function nextIdentity(w: World) {
  if (!Number.isSafeInteger(w.next) || w.next < 1 || w.next >= Number.MAX_SAFE_INTEGER)
    throw Error('Invalid or exhausted entity identity sequence.')
  const id = 'ENT-' + String(w.next).padStart(3, '0')
  if (Object.hasOwn(w.entities, id)) throw Error('Entity identity is already in use.')
  return id
}
export function proposeEntity(
  w: World,
  name: string,
  material: string,
  pos: Vec,
  def?: Material,
  body?: Body,
): Entity {
  const registry = w.rules?.materials ?? defaults
  def ??= Object.hasOwn(registry, material) ? registry[material] : registry.Ground
  body = body ? resolveBody(def.kind, body, body) : defaultBody(def)
  return {
    Identity: nextIdentity(w),
    Name: name,
    Material: material,
    kind: def.kind,
    provenance: def.kind === 'matter' || def.kind === 'living' ? { origin: 'world' } : undefined,
    Position: [...pos],
    Direction: [0, 1, 0],
    Velocity: [0, 0, 0],
    Acceleration: [0, 0, 0],
    Temperature: def.Temperature,
    ...body,
    Condition: 1,
    Angle: 0,
    TimeRate: 1,
    Pressure: 101325,
    Resistance: 1,
    bound: false,
    scale: 1,
    isolated: false,
  }
}
export function insertEntity(w: World, e: Entity) {
  if (e.Identity !== nextIdentity(w)) throw Error('Prepared entity identity is stale.')
  w.entities[e.Identity] = e
  w.next++
  return e
}
export function add(w: World, name: string, material: string, pos: Vec, def?: Material, body?: Body) {
  const e = proposeEntity(w, name, material, pos, def, body)
  checkTemperature(material, e.kind, e.Temperature, def ?? w.rules?.materials[material] ?? defaults[material])
  return insertEntity(w, e)
}
export function entity(w: World, id: string): Entity {
  if (!Object.hasOwn(w.entities, id))
    throw Error('Target ' + id + ' no longer exists.')
  return w.entities[id]
}
export function removeEntity(w: World, id: string) {
  delete w.entities[id]
  if (w.collisionContacts) {
    w.collisionContacts = w.collisionContacts.filter(pair => !pair.includes(id))
    if (!w.collisionContacts.length) delete w.collisionContacts
  }
  w.links = w.links.filter(link => link.a !== id && link.b !== id)
  if (w.meters) delete w.meters[id]
  if (w.executor === id) w.executor = Object.values(w.entities).find(e => e.Energy)?.Identity ?? ''
}
export function resolve(w: World, p: any): any {
  const e = entity(w, p.id)
  if (p.field.startsWith('Energy.')) {
    if (!e.Energy) throw Error(e.Name + ' has no energy storage.')
    const key = p.field.slice(7) as keyof Pool
    return p.field === 'Energy.Available'
      ? available(e.Energy, energyRemainder(e))
      : e.Energy[key]
  }
  const computed = derived(e, p.field)
  if (computed !== undefined) return finite(computed, p.field)
  const v = e[p.field as keyof Entity]
  return Array.isArray(v) ? vector([...v] as Vec) : structuredClone(v)
}
export function intrinsic(name: string, self: string, envelope: any): any {
  if (name === 'Self') return ref(self)
  if (name === 'LastResult') return envelope
  if (materials.includes(name)) return { tag: 'material', name }
  if (Object.hasOwn(directions, name))
    return vector([...directions[name]] as Vec)
  throw Error('Unknown runtime binding ' + name)
}
export function field(base: any, key: string) {
  if (base?.tag === 'entity')
    return {
      tag: key === 'Energy' ? 'energyRef' : 'property',
      id: base.id,
      field: key,
    }
  if (base?.tag === 'energyRef')
    return { tag: 'property', id: base.id, field: 'Energy.' + key }
  if (Array.isArray(base)) {
    if (key === 'Count') return base.length
    if (!base.length)
      throw Error('The result list is empty. Try a wider search.')
    return key === 'Last' ? base.at(-1) : base[0]
  }
  if (base?.tag === 'envelope') return base[key]
  throw Error('Invalid property ' + key)
}
export function physical(e: Entity) {
  const {
    Name,
    Material,
    kind,
    Position,
    Direction,
    Velocity,
    Acceleration,
    Temperature,
    Mass,
    Condition,
    Geometry,
    Angle,
    Density,
    Pressure,
    Resistance,
  } = e
  return structuredClone({
    Name,
    Material,
    kind,
    Position,
    Direction,
    Velocity,
    Acceleration,
    Temperature,
    Mass,
    Condition,
    Geometry,
    Angle,
    Density,
    Pressure,
    Resistance,
  })
}
export function energyRemainder(e: Entity) {
  return e.stabilizationCarry?.balance === e.Energy?.Current ? e.stabilizationCarry?.remainder ?? 0 : 0
}
export function available(p: Pool, remainder = 0) {
  return Math.max(0, p.Current - p.VitalReserve + remainder)
}
