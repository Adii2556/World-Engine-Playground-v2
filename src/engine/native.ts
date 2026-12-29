import {
  proposeEntity,
  insertEntity,
  removeEntity,
  entity,
  finite,
  physical,
  knowsMaterial,
  point,
  ref,
  resolve,
  distance,
  type World,
  type Material,
  type Vec,
  type Entity,
  type EffectSupply,
} from '../world/model'
import { writable } from '../language/catalog'
import { defaultBody, massFromQuantity, measure, resolveBody } from '../world/geometry'
import { defaultLoadJPerN, type PhysicalWork, type Policy } from './costs'
import { physicalChange } from './physical'
import { checkSpellAcceleration, motionChange } from './motion'
import { thermalChange } from './thermal'
import { resizeProvenance, type ReconstructionInput } from '../world/provenance'
import { prepareReconstruction } from './reconstruction'
import { prepareSupplyLoss } from '../world/stabilization'
import { prepareStructuralDamage, structuralLoad } from '../world/structure'
import { reinforcementFactor } from '../world/reinforcement'
import { prepareIncorporation, checkLivingGrowth, biologicalProfile, type Incorporation } from '../world/biology'
import { accessUnits, blueprintInformation, identifyInformation, propertyInformation, rangeUnits, type InformationWork } from './information'
import { bodyTask, controlTask, creationTask, propertyTask, vectorChannels } from './task'
export type Args = Record<string, any>
export type Action = {
  apply: () => any
  // A prepared body state lets a host validate its physical representation
  // before the normal runtime charges or applies the operation.
  proposedEntity?: Entity
  magnitude?: number
  quantity?: number
  resistance?: number
  complexity?: number
  precisionChannels?: number
  information?: InformationWork
  discoveryRequired?: boolean
  workJ?: PhysicalWork
  spacetimeSupply?: EffectSupply
  heatRemovedJ?: number
  reconstructionInputs?: ReconstructionInput[]
  /** Prepared surviving raw bodies, so external physical hosts can preflight them. */
  reconstructionRemainders?: Entity[]
  incorporation?: Incorporation
  structuralLoad?: ReturnType<typeof structuralLoad>
  motion?: ReturnType<typeof motionChange>
  transfer?: { sent: number; delivered: number; recipient: Entity }
  target?: string
}
export type Context = {
  world: World
  self: Entity
  materials: Record<string, Material>
  policy?: Policy
}
export type Extension = (
  name: string,
  a: Args,
  ctx: Context,
) => Action | undefined
export function prepare(
  name: string,
  a: Args,
  ctx: Context,
  extension?: Extension,
): Action {
  const action = prepareAction(name, a, ctx, extension)
  if (!['Create', 'Modify', 'Destroy', 'Spatial', 'Temporal'].includes(name.split('.')[0])) return action
  // Simultaneous supply commitments consume a small amount of coordination.
  let obligations = 0
  for (const e of Object.values(ctx.world.entities)) {
    if ((e.provenance?.origin === 'temporary' && e.provenance.supplier === ctx.self.Identity) ||
        e.provenance?.additions?.some(share => share.supplier === ctx.self.Identity)) obligations++
    if (e.reinforcement?.supplier === ctx.self.Identity) obligations++
    for (const supply of Object.values(e.spacetime ?? {}))
      if (supply.supplier === ctx.self.Identity) obligations++
  }
  for (const link of ctx.world.links)
    if (link.supply?.supplier === ctx.self.Identity) obligations++
  return { ...action, complexity: (action.complexity ?? 1) + 0.25 * Math.log2(1 + obligations) }
}
function prepareAction(
  name: string,
  a: Args,
  ctx: Context,
  extension?: Extension,
): Action {
  const { world: w, self } = ctx
  const get = (v: any) => entity(w, v.id)
  const done = (value: any): Action => ({ apply: () => value })
  if (name === 'Print') return done(null)
  if (
    ['Cube', 'Sphere', 'Cuboid', 'Cylinder', 'Cone', 'Plane'].includes(name)
  ) {
    for (const [key, n] of Object.entries(a))
      if (finite(n, key) <= 0) throw Error(key + ' must be positive.')
    const geometry = { tag: 'geometry' as const, shape: name, dims: { ...a } }
    measure(geometry)
    return done(geometry)
  }
  if (name === 'Observe') {
    const value = resolve(w, a.Property)
    const target = get(a.Property)
    return { ...done(value), ...propertyInformation(self, target, a.Property.field, value),
      discoveryRequired: a.Property.field === 'Material' && !knowsMaterial(w, target.Material) }
  }
  if (name === 'Observe.Detect' || name === 'Observe.Search') {
    if (a.Radius !== undefined) finite(a.Radius, 'Radius', 0)
    const matches = []
    let candidates = 0, extent = 0
    for (const e of Object.values(w.entities)) {
      const separation = distance(self.Position, e.Position)
      if (separation > (a.Radius ?? Infinity)) continue
      candidates++
      extent = Math.max(extent, separation)
      if ((a.Name === undefined || e.Name === a.Name) && (a.Identity === undefined || e.Identity === a.Identity))
        matches.push(ref(e.Identity))
    }
    const filters = Number(a.Name !== undefined) + Number(a.Identity !== undefined)
    return { ...done(matches), information: { scope: rangeUnits(a.Radius ?? extent) + Number(a.Radius === undefined),
      candidates: candidates * 0.5, filtering: candidates * filters * 0.25, results: matches.length },
      precisionChannels: Math.max(1, candidates) }
  }
  if (name === 'Observe.Blueprint') {
    if (!Object.hasOwn(w.blueprints ?? {}, a.Name))
      throw Error('Unknown imported blueprint ' + a.Name + '.')
    const blueprint = structuredClone(w.blueprints![a.Name])
    return { ...done({
      tag: 'blueprint',
      data: blueprint,
    }), ...blueprintInformation(blueprint) }
  }
  if (name === 'Observe.Scan' || name === 'Observe.Identify') {
    const e = get(a.Target)
    const known = knowsMaterial(w, e.Material)
    const value = name === 'Observe.Scan'
      ? { tag: 'blueprint', data: physical(e) }
      : e.Name + ' · ' + e.Material + ' · ' + e.Identity
    return {
      target: e.Identity,
      ...(name === 'Observe.Scan' ? blueprintInformation(e, accessUnits(self, e)) :
        identifyInformation(self, e, known && Object.hasOwn(ctx.materials, e.Material) ? ctx.materials[e.Material] : undefined)),
      discoveryRequired: !known,
      apply: () => {
        if (!knowsMaterial(w, e.Material)) (w.discoveries ??= []).push(e.Material)
        return value
      },
    }
  }
  if (name === 'Observe.Material') {
    if (!knowsMaterial(w, a.Name)) throw Error('Undiscovered material ' + a.Name + '. Identify or scan a sample.')
    if (!Object.hasOwn(ctx.materials, a.Name)) throw Error('No configured definition for ' + a.Name + '.')
    return { ...done({ tag: 'material', name: a.Name }), information: { depth: 1 }, precisionChannels: 0 }
  }
  if (name === 'Modify.ApplyLoad') {
    const e = get(a.Target)
    const load = structuralLoad(e, biologicalProfile(e) ?? ctx.materials[e.Material], a.Force, a.Mode, a.Axis, a.LeverArm, a.ContactArea,
      reinforcementFactor(w, e, ctx.materials))
    const damage = prepareStructuralDamage(w, e, load.conditionAfter)
    const coefficient = finite((ctx.policy ?? w.rules?.cost)?.loadJPerN ?? defaultLoadJPerN, 'Load control (J per N)', 0)
    const work = finite(load.forceN * coefficient, 'Load control work (J)', load.forceN > 0 && coefficient > 0 ? Number.MIN_VALUE : 0)
    return {
      target: e.Identity, structuralLoad: load,
      magnitude: load.forceN, workJ: { structural: work },
      ...controlTask(a.Mode === 'Bending' ? 3 : 2),
      resistance: e.Resistance,
      apply: () => {
        damage()
        return load.conditionAfter
      },
    }
  }
  if (name === 'Modify.Incorporate') return prepareIncorporation(get(a.Target), get(a.Source), a.Mode, a.Mass, ctx)
  if (name === 'Modify.ApplyForce') {
    const e = get(a.Target)
    if (e.Mass <= 0) throw Error('Applying force requires positive mass.')
    const seconds = finite(a.Duration, 'Duration', 0)
    const impulse = a.Force.v.map((n: number) => finite(n * seconds, 'Impulse')) as Vec
    const velocity = point(e.Velocity, impulse, (v, j) => finite(v + j / e.Mass, 'Velocity'))
    return {
      proposedEntity: { ...e, Velocity: velocity },
      quantity: e.Mass,
      ...controlTask(vectorChannels(e.Velocity, velocity)),
      motion: motionChange(e, { Mass: e.Mass, Velocity: velocity }),
      magnitude: finite(Math.hypot(...impulse), 'Impulse'),
      resistance: e.Resistance,
      target: e.Identity,
      apply: () => {
        e.Velocity = velocity
        return a.Target
      },
    }
  }
  if (name === 'Create') {
    if (a.Mass !== undefined && a.Quantity !== undefined)
      throw Error('Supply Mass or Quantity, not both.')
    const bp = a.Source.tag === 'blueprint' ? a.Source.data : undefined
    const mat = bp?.Material ?? a.Source.name,
      def = Object.hasOwn(ctx.materials, mat) ? ctx.materials[mat] : (bp ? ctx.materials.Ground : undefined)
    if (!def) throw Error('Unknown material definition.')
    if (bp && Object.hasOwn(ctx.materials, mat) && def.kind === 'matter' && bp.kind !== 'matter')
      throw Error('Blueprint category conflicts with the ordinary matter definition for ' + mat + '.')
    const temp = a.Temperature ?? bp?.Temperature ?? def.Temperature
    const defaultPosition = point(self.Position, [1, 1, 0], (x, y) => finite(x + y, 'Position'))
    const pos = a.Position?.v ?? defaultPosition
    if (
      (a.Diameter !== undefined && a.Radius !== undefined) ||
      (a.Geometry && (a.Radius !== undefined || a.Diameter !== undefined))
    )
      throw Error('Choose Geometry, Radius or Diameter.')
    const radius =
      a.Radius ?? (a.Diameter === undefined ? undefined : a.Diameter / 2)
    if (radius !== undefined && finite(radius, 'Radius') <= 0)
      throw Error('Radius must be positive.')
    const geometry = radius === undefined ? a.Geometry : { tag: 'geometry', shape: 'Sphere', dims: { Radius: radius } }
    const sourceKind = bp?.kind ?? def.kind
    const kind = ['matter', 'phenomenon', 'energy'].includes(sourceKind) ? sourceKind : 'projection'
    const material = kind !== def.kind ? { ...def, kind } : def
    const mass = a.Quantity === undefined ? a.Mass : massFromQuantity(a.Quantity)
    const changes = { Geometry: geometry, Density: a.Density, Mass: mass }
    const base = bp && kind === 'projection'
      ? resolveBody(kind, bp, { Geometry: bp.Geometry, Mass: bp.Mass }) : bp
    const body = base
      ? resolveBody(material.kind, base, { ...changes, Mass: mass ?? (geometry ? undefined : base.Mass) })
      : defaultBody(material, changes)
    if (a.Speed !== undefined && a.Velocity)
      throw Error('Choose Speed or Velocity.')
    const direction = a.Direction?.v ?? bp?.Direction ?? [0, 1, 0],
      length = finite(Math.hypot(...direction), 'Direction magnitude')
    if (!length) throw Error('Direction requires a nonzero vector.')
    const velocity =
      a.Speed === undefined
        ? (a.Velocity?.v ?? bp?.Velocity ?? [0, 0, 0])
        : direction.map((n: number) =>
            finite((n / length) * finite(a.Speed, 'Speed', 0), 'Velocity'),
          )
    for (const p of ['Pressure', 'Density'])
      if (a[p] !== undefined) finite(a[p], p, 0)
    for (const p of ['Duration', 'Precision'])
      if (a[p] !== undefined) finite(a[p], p, 0)
    const proposed = proposeEntity(w, a.Name ?? bp?.Name ?? mat, mat, pos, material, body)
    if (bp) Object.assign(proposed, physical(bp))
    Object.assign(proposed, {
      kind,
      Name: a.Name ?? bp?.Name ?? mat,
      Temperature: temp,
      ...body,
      Position: [...pos],
      Velocity: [...velocity],
      Direction: [...direction],
      Acceleration: a.Acceleration?.v ?? proposed.Acceleration,
      Pressure: a.Pressure ?? proposed.Pressure,
      Angle: a.Angle ?? proposed.Angle,
    })
    if (a.RawMaterials !== undefined) {
      const action = prepareReconstruction(proposed, a.RawMaterials, ctx)
      return { ...action, ...creationTask(proposed, defaultPosition, def.Temperature, def.Density,
        action.reconstructionInputs?.length ?? 0) }
    }
    if (proposed.kind === 'matter' || proposed.kind === 'projection') proposed.provenance = { origin: 'temporary', supplier: self.Identity }
    return {
      proposedEntity: proposed,
      quantity: proposed.Mass,
      ...physicalChange(undefined, proposed, ctx.materials, bp?.Temperature ?? def.Temperature),
      ...creationTask(proposed, defaultPosition, def.Temperature, def.Density),
      apply: () => ref(insertEntity(w, proposed).Identity),
    }
  }
  if (name === 'Modify.ReleaseStabilization') {
    const e = get(a.Target)
    if (self.bound) throw Error('Release the withdrawal binding before interrupting stabilization.')
    const release = prepareSupplyLoss(w, e, self.Identity)
    return { target: e.Identity, apply: () => { release(); return null } }
  }
  if (name === 'Destroy') {
    const e = get(a.Target)
    return {
      quantity: e.Mass,
      target: e.Identity,
      ...controlTask(1),
      resistance: e.Resistance,
      apply: () => {
        removeEntity(w, e.Identity)
        return null
      },
    }
  }
  if (name === 'Modify.Transform' ||
      (name === 'Modify' && ['Mass', 'Quantity', 'Density', 'Geometry'].includes(a.Property.field))) {
    const transform = name === 'Modify.Transform'
    const e = get(transform ? a.Target : a.Property)
    const key = transform ? 'Geometry' : a.Property.field
    const value = transform ? a.Geometry : a.Value
    const changes = key === 'Quantity' ? { Mass: massFromQuantity(value) } : { [key]: value }
    const body = resolveBody(e.kind, e, changes)
    checkLivingGrowth(e, body.Mass)
    const provenance = resizeProvenance(e, body.Mass, self.Identity)
    return {
      proposedEntity: { ...e, ...body, provenance },
      target: e.Identity,
      ...bodyTask(e, body),
      quantity: e.kind === 'matter' || e.kind === 'projection' ? Math.max(0, body.Mass - e.Mass) : e.Mass,
      ...physicalChange(e, { ...e, ...body }, ctx.materials),
      magnitude: key === 'Geometry' ? 1 : key === 'Density'
        ? Math.abs(body.Density - e.Density) : Math.abs(body.Mass - e.Mass),
      resistance: e.Resistance,
      apply: () => {
        Object.assign(e, body, { provenance })
        return transform ? ref(e.Identity) : a.Value
      },
    }
  }
  if (name === 'Modify') {
    const p = a.Property,
      e = get(p),
      key = p.field as keyof Entity
    if (!writable.has(key)) throw Error('Read-only property ' + key + '.')
    const v = a.Value?.tag === 'vector' ? a.Value.v : a.Value
    const thermal = key === 'Temperature' ? thermalChange(e, { ...e, Temperature: v }, ctx.materials) : undefined
    const motion = key === 'Velocity' ? motionChange(e, { Mass: e.Mass, Velocity: v }) : undefined
    if (key === 'Acceleration') checkSpellAcceleration(e.Acceleration, v)
    if (key === 'Direction' && Math.hypot(...v) === 0)
      throw Error('Direction requires a nonzero vector.')
    if (typeof v === 'number')
      finite(
        v,
        key,
        key === 'Temperature'
          ? -273.15
          : ['Condition', 'Resistance', 'Pressure'].includes(
                key,
              )
            ? 0
            : -Infinity,
        key === 'Condition' ? 1 : Infinity,
      )
    return {
      proposedEntity: { ...e, [key]: v },
      target: e.Identity,
      ...propertyTask(e, key, v),
      ...thermal,
      motion,
      quantity: e.Mass,
      resistance: e.Resistance,
      magnitude:
        typeof v === 'number'
          ? Math.abs(v - Number(e[key]))
          : Array.isArray(v)
            ? distance(e[key] as Vec, v as Vec)
            : 1,
      apply: () => {
        Object.assign(e, { [key]: structuredClone(v) })
        return a.Value
      },
    }
  }
  if (
    [
      'Modify.Move',
      'Modify.Rotate',
      'Modify.Bind',
      'Modify.Unbind',
    ].includes(name)
  ) {
    const e = get(a.Target)
    const update: Partial<Entity> =
      name === 'Modify.Move'
        ? {
            Position: point(e.Position, a.Offset.v, (x, y) =>
              finite(x + y, 'Position'),
            ),
          }
        : name === 'Modify.Rotate'
          ? { Angle: finite(e.Angle + a.Angle, 'Angle') }
          : { bound: name === 'Modify.Bind' }
    return {
      proposedEntity: { ...e, ...update },
      target: e.Identity,
      quantity: e.Mass,
      ...('Position' in update ? controlTask(vectorChannels(e.Position, update.Position!)) :
        'Angle' in update ? controlTask(1) : controlTask(0)),
      magnitude: a.Offset ? distance(e.Position, update.Position!) : 'Angle' in update ? Math.abs(update.Angle! - e.Angle) : 1,
      resistance: e.Resistance,
      apply: () => {
        Object.assign(e, update)
        return ref(e.Identity)
      },
    }
  }
  const action = extension?.(name, a, ctx)
  if (action) return action
  throw Error('Unsupported operation ' + name + '.')
}
