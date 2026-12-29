import { finite } from './units'
import { type Entity, type Vec, type World } from './model'
import type { Material } from './materials'
import { prepareStructuralDamage, section, loadBearing, structuralLoad, structuralStrength } from './structure'
import { biologicalProfile } from './biology'
import { reinforcementFactor } from './reinforcement'
import type { ControlRules } from '../engine/costs'

export const contactSeconds = 0.01
const axes = ['X', 'Y', 'Z'] as const
type Registry = Record<string, Material>
type Collider = { entity: Entity; material: Material; half: Vec }
type Contact = { a: Collider; b: Collider; time: number; axis: number; sign: number }
export type Impact = {
  a: string; b: string; time: number; axis: string; normal: Vec; relativeSpeed: number
  impulseNs: number; impactEnergyJ: number; duration: number; forceN: number; repeatedContact: boolean
  loads: { id: string; load: ReturnType<typeof structuralLoad> }[]
}

// World-aligned bounding boxes. Free classical solids are the supported collision domain.
function collider(e: Entity, registry: Registry): Collider | undefined {
  const material = biologicalProfile(e) ?? (Object.hasOwn(registry, e.Material) ? registry[e.Material] : undefined)
  if (!loadBearing(e, material) || e.isolated || e.TimeRate !== 1 || e.scale !== 1 ||
      e.Acceleration.some(a => a !== 0)) return
  const { shape, dims } = e.Geometry
  let half: Vec
  switch (shape) {
    case 'Cube': half = [dims.Length / 2, dims.Length / 2, dims.Length / 2]; break
    case 'Cuboid': half = [dims.Length / 2, dims.Width / 2, dims.Height / 2]; break
    case 'Sphere': half = [dims.Radius, dims.Radius, dims.Radius]; break
    case 'Cylinder':
    case 'Cone': half = [dims.Radius, dims.Radius, dims.Height / 2]; break
    default: return
  }
  if (half.some(n => !Number.isFinite(n) || n <= 0)) return
  return { entity: e, material, half }
}

function tolerance(a: Collider, b: Collider, i: number) {
  return 16 * Number.EPSILON * Math.max(a.half[i], b.half[i],
    Math.abs(a.entity.Position[i]), Math.abs(b.entity.Position[i]))
}

function touching(a: Collider, b: Collider) {
  return axes.every((_, i) => Math.abs(b.entity.Position[i] - a.entity.Position[i]) <=
    a.half[i] + b.half[i] + tolerance(a, b, i))
}

function closing(a: Collider, b: Collider, axis: number, sign: number) {
  const v = a.entity.Velocity[axis], u = b.entity.Velocity[axis]
  const speed = (v - u) * sign
  return speed > 16 * Number.EPSILON * Math.max(1, Math.abs(v), Math.abs(u)) ? speed : 0
}

// Swept slabs find the first overlap of two boxes moving at constant velocity.
function sweep(a: Collider, b: Collider, horizon: number): Contact | undefined {
  const d = axes.map((_, i) => b.entity.Position[i] - a.entity.Position[i])
  const size = axes.map((_, i) => a.half[i] + b.half[i])
  if (touching(a, b)) {
    const depths = size.map((s, i) => s - Math.abs(d[i]))
    const depth = Math.min(...depths)
    for (let i = 0; i < 3; i++) {
      const sign = Math.sign(d[i])
      if (depths[i] <= depth + tolerance(a, b, i) && sign && closing(a, b, i, sign))
        return { a, b, axis: i, sign, time: 0 }
    }
    return
  }
  let enter = -Infinity, exit = Infinity, axis = 0
  for (let i = 0; i < 3; i++) {
    const speed = b.entity.Velocity[i] - a.entity.Velocity[i]
    if (speed === 0) {
      if (Math.abs(d[i]) > size[i]) return
      continue
    }
    const first = (-size[i] - d[i]) / speed, last = (size[i] - d[i]) / speed
    const start = Math.min(first, last)
    if (start > enter) { enter = start; axis = i }
    exit = Math.min(exit, Math.max(first, last))
    if (enter > exit) return
  }
  if (!Number.isFinite(enter) || enter < 0 || enter > horizon || enter >= exit) return
  const sign = Math.sign(a.entity.Velocity[axis] - b.entity.Velocity[axis])
  if (!closing(a, b, axis, sign)) return
  return { a, b, time: enter, axis, sign }
}

const compareId = (a: string, b: string) => a < b ? -1 : a > b ? 1 : 0

export function pruneContacts(w: World, registry: Registry) {
  if (!w.collisionContacts) return
  w.collisionContacts = w.collisionContacts.filter(([a, b]) => {
    const first = w.entities[a] && collider(w.entities[a], registry)
    const second = w.entities[b] && collider(w.entities[b], registry)
    return first && second && touching(first, second)
  })
  if (!w.collisionContacts.length) delete w.collisionContacts
}

export function firstCollision(w: World, registry: Registry, horizon: number) {
  // Sweep and prune on swept X extents before checking all three slabs.
  const bodies = Object.values(w.entities).flatMap(e => {
    const c = collider(e, registry)
    if (!c) return []
    const end = finite(e.Position[0] + e.Velocity[0] * horizon, 'Collision path')
    const pad = 16 * Number.EPSILON * Math.max(Math.abs(end), Math.abs(e.Position[0]), c.half[0])
    return [{ c, min: Math.min(end, e.Position[0]) - c.half[0] - pad, max: Math.max(end, e.Position[0]) + c.half[0] + pad }]
  })
  if (bodies.length < 2 || bodies.every(body => body.c.entity.Velocity.every(
    (v, i) => v === bodies[0].c.entity.Velocity[i]))) return
  bodies.sort((a, b) => a.min - b.min || compareId(a.c.entity.Identity, b.c.entity.Identity))
  let best: Contact | undefined
  for (let i = 0; i < bodies.length; i++) {
    for (let j = i + 1; j < bodies.length && bodies[j].min <= bodies[i].max; j++) {
      let a = bodies[i].c, b = bodies[j].c
      if (compareId(a.entity.Identity, b.entity.Identity) > 0) [a, b] = [b, a]
      if (a.entity.Velocity.every((value, axis) => value === b.entity.Velocity[axis])) continue
      const hit = sweep(a, b, horizon)
      if (hit && (!best || hit.time < best.time || (hit.time === best.time &&
          (compareId(a.entity.Identity, best.a.entity.Identity) ||
           compareId(b.entity.Identity, best.b.entity.Identity)) < 0))) best = hit
    }
  }
  return best
}

export function resolveCollision(w: World, registry: Registry, contact: Contact, control?: Partial<ControlRules>): Impact | undefined {
  const { axis, sign } = contact
  const first = contact.a.entity, second = contact.b.entity
  if (w.entities[first.Identity] !== first || w.entities[second.Identity] !== second) return
  const a = collider(first, registry), b = collider(second, registry)
  if (!a || !b || !touching(a, b)) return
  const speed = closing(a, b, axis, sign)
  if (!speed) return
  const reducedMass = Math.min(first.Mass, second.Mass) / (1 + Math.min(first.Mass, second.Mass) / Math.max(first.Mass, second.Mass))
  const impulseNs = finite(reducedMass * speed, 'Impact impulse', Number.MIN_VALUE)
  const impactEnergyJ = finite(0.5 * impulseNs * speed, 'Impact energy', 0)
  const forceN = finite(impulseNs / contactSeconds, 'Contact force', Number.MIN_VALUE)
  const shared = finite(first.Velocity[axis] + (second.Velocity[axis] - first.Velocity[axis]) * (reducedMass / first.Mass), 'Contact velocity')
  const repeatedContact = w.collisionContacts?.some(([x, y]) => x === first.Identity && y === second.Identity) ?? false
  const normal: Vec = [0, 0, 0]
  normal[axis] = sign
  const loads: Impact['loads'] = [], changes: (() => void)[] = []
  if (!repeatedContact) {
    // Tangential overlap gives a representative patch; edge/corner hits use a small finite patch.
    const patch = axes.reduce((area, _, i) => {
      if (i === axis) return area
      const left = Math.max(first.Position[i] - a.half[i], second.Position[i] - b.half[i])
      const right = Math.min(first.Position[i] + a.half[i], second.Position[i] + b.half[i])
      return area * Math.max(0, right - left)
    }, 1)
    const sections = [a, b].map(c => {
      const shape = c.entity.Geometry.shape
      const localAxis = shape === 'Cylinder' || shape === 'Cone' ? 'Z' : axes[axis]
      return { c, localAxis, area: section(c.entity.Geometry, localAxis).area }
    })
    const area = Math.min(...sections.map(s => s.area))
    const contactArea = Math.min(area, Math.max(area * 0.01, patch))
    for (const { c, localAxis } of sections) {
      if (structuralStrength(c.entity, c.material, 'Compression') === undefined) continue
      const load = structuralLoad(c.entity, c.material, forceN, 'Compression', localAxis, undefined, contactArea,
        reinforcementFactor(w, c.entity, registry, control))
      loads.push({ id: c.entity.Identity, load })
      changes.push(prepareStructuralDamage(w, c.entity, load.conditionAfter))
    }
  }
  first.Velocity[axis] = shared
  second.Velocity[axis] = shared
  if (!repeatedContact) (w.collisionContacts ??= []).push([first.Identity, second.Identity])
  for (const apply of changes) apply()
  return { a: first.Identity, b: second.Identity, time: w.time, axis: axes[axis], normal, relativeSpeed: speed,
    impulseNs, impactEnergyJ, duration: contactSeconds, forceN, repeatedContact, loads }
}
