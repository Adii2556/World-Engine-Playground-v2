import type { Entity, Geometry } from './model'
import type { Material } from './materials'
import { finite } from './units'

const dimensions: Record<string, string[]> = {
  Sphere: ['Radius'], Cube: ['Length'], Cuboid: ['Length', 'Width', 'Height'],
  Cylinder: ['Radius', 'Height'], Cone: ['Radius', 'Height'], Plane: ['Length', 'Width'],
}

function measures(shape: Geometry) {
  const d = shape.dims,
    r = d.Radius ?? 0,
    l = d.Length ?? 0,
    w = d.Width ?? l,
    h = d.Height ?? l
  switch (shape.shape) {
    case 'Sphere':
      return { Area: 4 * Math.PI * r * r, Volume: (4 * Math.PI * r ** 3) / 3 }
    case 'Cube':
    case 'Cuboid':
      return { Area: 2 * (l * w + l * h + w * h), Volume: l * w * h }
    case 'Cylinder':
      return { Area: 2 * Math.PI * r * (r + h), Volume: Math.PI * r * r * h }
    case 'Cone':
      return {
        Area: Math.PI * r * (r + Math.hypot(r, h)),
        Volume: (Math.PI * r * r * h) / 3,
      }
    case 'Plane':
      return { Area: l * w, Volume: 0 }
    default:
      throw Error('Unknown geometry.')
  }
}

export function measure(geometry: Geometry) {
  if (geometry?.tag !== 'geometry' || !Object.hasOwn(dimensions, geometry.shape))
    throw Error('Unknown geometry.')
  const keys = dimensions[geometry.shape], dims = geometry.dims
  if (!dims || Array.isArray(dims) || Object.keys(dims).length !== keys.length ||
      !keys.every(k => Object.hasOwn(dims, k) && Number.isFinite(dims[k]) && dims[k] >= 0))
    throw Error('Invalid dimensions for ' + geometry.shape + '.')
  // A collapsed solid represents a zero-mass sample at positive density.
  if (geometry.shape !== 'Plane' && keys.every(k => dims[k] === 0)) return { Area: 0, Volume: 0 }
  if (keys.some(k => dims[k] === 0)) throw Error('Geometry dimensions must be positive.')
  const result = measures(geometry)
  finite(result.Area, 'Surface area', Number.MIN_VALUE)
  finite(result.Volume, 'Volume', geometry.shape === 'Plane' ? 0 : Number.MIN_VALUE)
  return result
}

export type Body = Pick<Entity, 'Mass' | 'Density' | 'Geometry'>

function sameMass(a: number, b: number) {
  return a === b || (a > 0 && b > 0 && Math.abs(a - b) <= 1e-12 * Math.max(a, b))
}

function massAtDensity(density: number, volume: number) {
  return finite(density * volume, 'Mass', density > 0 && volume > 0 ? Number.MIN_VALUE : 0)
}

/** Resolve a full state before the caller allocates an identity or charges the cast. */
export function resolveBody(kind: string, base: Body, changes: Partial<Body>): Body {
  let Geometry = changes.Geometry ?? base.Geometry
  let Density = finite(changes.Density ?? base.Density, 'Density', 0)
  let Mass = finite(changes.Mass ?? base.Mass, 'Mass', 0)
  let { Volume } = measure(Geometry)
  if (kind === 'matter' || kind === 'projection') {
    if (changes.Geometry || changes.Mass === undefined) {
      // An explicit mass and geometry determine the otherwise unspecified density.
      if (changes.Geometry && changes.Mass !== undefined && changes.Density === undefined && Volume > 0)
        Density = finite(Mass / Volume, 'Density', Mass > 0 ? Number.MIN_VALUE : 0)
      const implied = massAtDensity(Density, Volume)
      if (changes.Mass !== undefined && !sameMass(Mass, implied))
        throw Error('Mass conflicts with density and geometry.')
      Mass = changes.Mass ?? implied
    } else if (!sameMass(Mass, massAtDensity(Density, Volume))) {
      if (Geometry.shape === 'Plane' || Density === 0)
        throw Error('Positive mass requires volume and positive density.')
      // Uniform scaling preserves aspect ratios. A point regrows from unit dimensions.
      let dims = Geometry.dims
      if (Volume === 0) {
        dims = Object.fromEntries(Object.keys(dims).map(k => [k, 1]))
        Volume = measure({ ...Geometry, dims }).Volume
      }
      const factor = Math.cbrt(Mass) / Math.cbrt(Density) / Math.cbrt(Volume)
      Geometry = { ...Geometry, dims: Object.fromEntries(Object.entries(dims).map(([k, v]) => [k, v * factor])) }
      if (!sameMass(Mass, massAtDensity(Density, measure(Geometry).Volume)))
        throw Error('Requested mass is outside geometry precision.')
    }
  }
  finite(Mass * 10, 'Quantity', 0)
  return { Mass, Density, Geometry: { ...Geometry, dims: { ...Geometry.dims } } }
}

export function massFromQuantity(quantity: number) {
  finite(quantity, 'Quantity', 0)
  return finite(quantity / 10, 'Mass', quantity > 0 ? Number.MIN_VALUE : 0)
}

export function defaultBody(def: Material, changes: Partial<Body> = {}): Body {
  const dims: Geometry['dims'] = def.shape === 'Cube' ? { Length: 1 } :
    def.shape === 'Cone' ? { Radius: 0.5, Height: 1 } : { Radius: 0.5 }
  const Geometry: Geometry = { tag: 'geometry', shape: def.shape, dims }
  const seed = { Mass: def.Mass, Density: def.Density, Geometry }
  return resolveBody(def.kind, seed, {
    ...changes, Mass: changes.Mass ?? (changes.Geometry ? undefined : def.Mass),
  })
}

/** Old v2 saves stored mass, density and dimensions independently. */
export function restoreBody(e: Entity, legacy: boolean): Body {
  if (!legacy || e.kind !== 'matter')
    return resolveBody(e.kind, e, { Mass: e.Mass, Density: e.Density, Geometry: e.Geometry })
  const { Volume, Area } = measure(e.Geometry)
  if (e.Geometry.shape === 'Plane' && e.Mass > 0) {
    const Height = e.Density > 0 ? e.Mass / e.Density / Area : 1
    const Geometry: Geometry = { tag: 'geometry', shape: 'Cuboid', dims: { ...e.Geometry.dims, Height } }
    return resolveBody(e.kind, e, { Geometry, Mass: e.Mass, Density: e.Density || undefined })
  }
  if (e.Mass > 0 && e.Density === 0 && Volume > 0)
    return resolveBody(e.kind, e, { Geometry: e.Geometry, Mass: e.Mass })
  return resolveBody(e.kind, e, { Mass: e.Mass })
}
export function derived(e: Entity, key: string): number | undefined {
  if (key === 'Area' || key === 'Volume') return measure(e.Geometry)[key]
  if (key === 'Speed') return Math.hypot(...e.Velocity)
  if (key === 'Distance') return Math.hypot(...e.Position)
  if (key === 'Quantity') return e.Mass * 10
  if (['Radius', 'Diameter', 'Width', 'Height', 'Length'].includes(key)) {
    const d = e.Geometry.dims
    if (key === 'Diameter' && d.Radius !== undefined) return 2 * d.Radius
    if (d[key] !== undefined) return d[key]
    if (e.Geometry.shape === 'Cube' && (key === 'Width' || key === 'Height'))
      return d.Length
    throw Error(e.Geometry.shape + ' has no ' + key + ' dimension.')
  }
}
