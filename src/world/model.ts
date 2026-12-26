import { derived } from './geometry'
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
  bound: boolean
  scale: number
  isolated: boolean
}
export type World = {
  version: 2
  discoveries?: string[]
  blueprints?: Record<string, ReturnType<typeof physical>>
  rules?: import('../engine/costs').Settings
  meters?: Record<string, { time: number; input: number; output: number }>
  name: string
  time: number
  next: number
  executor: string
  entities: Record<string, Entity>
  links: { a: string; b: string }[]
  transfers: { a: string; b: string; amount: number; time: number }[]
}
export type Material = {
  kind: string
  Temperature: number
  Density: number
  Mass: number
  shape: string
}
export const defaults: Record<string, Material> = {
  Water: {
    kind: 'matter',
    Temperature: 20,
    Density: 1000,
    Mass: 1,
    shape: 'Sphere',
  },
  Fire: {
    kind: 'phenomenon',
    Temperature: 600,
    Density: 0.3,
    Mass: 0.1,
    shape: 'Cone',
  },
  Ground: {
    kind: 'matter',
    Temperature: 18,
    Density: 2200,
    Mass: 2,
    shape: 'Cube',
  },
  Air: {
    kind: 'matter',
    Temperature: 20,
    Density: 1.225,
    Mass: 0.2,
    shape: 'Sphere',
  },
  Energy: {
    kind: 'energy',
    Temperature: 20,
    Density: 0,
    Mass: 0,
    shape: 'Sphere',
  },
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
    name,
    time: 0,
    next: 1,
    executor: '',
    entities: {},
    links: [],
    transfers: [],
  }
}
export function add(
  w: World,
  name: string,
  material: string,
  pos: Vec,
  def: Material = defaults[material] ?? defaults.Ground,
): Entity {
  const Identity = 'ENT-' + String(w.next++).padStart(3, '0')
  const e: Entity = {
    Identity,
    Name: name,
    Material: material,
    kind: def.kind,
    Position: [...pos],
    Direction: [0, 1, 0],
    Velocity: [0, 0, 0],
    Acceleration: [0, 0, 0],
    Temperature: def.Temperature,
    Mass: def.Mass,
    Condition: 1,
    Geometry: {
      tag: 'geometry',
      shape: def.shape,
      dims:
        def.shape === 'Cube'
          ? { Length: 1 }
          : def.shape === 'Cone'
            ? { Radius: 0.5, Height: 1 }
            : { Radius: 0.5 },
    },
    Angle: 0,
    TimeRate: 1,
    Density: def.Density,
    Pressure: 101325,
    Resistance: 1,
    bound: false,
    scale: 1,
    isolated: false,
  }
  w.entities[Identity] = e
  return e
}
export function entity(w: World, id: string): Entity {
  if (!Object.hasOwn(w.entities, id))
    throw Error('Target ' + id + ' no longer exists.')
  return w.entities[id]
}
export function resolve(w: World, p: any): any {
  const e = entity(w, p.id)
  if (p.field.startsWith('Energy.')) {
    if (!e.Energy) throw Error(e.Name + ' has no energy storage.')
    const key = p.field.slice(7) as keyof Pool
    return p.field === 'Energy.Available'
      ? Math.max(0, e.Energy.Current - e.Energy.VitalReserve)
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
export function finite(
  n: number,
  label: string,
  min = -Infinity,
  max = Infinity,
) {
  if (!Number.isFinite(n) || n < min || n > max)
    throw Error(label + ' is outside its permitted range.')
  return n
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
export function available(p: Pool) {
  return Math.max(0, p.Current - p.VitalReserve)
}
