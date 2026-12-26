import type { Entity, Geometry } from './model'
export function measure(shape: Geometry) {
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
    default:
      return { Area: l * w, Volume: 0 }
  }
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
