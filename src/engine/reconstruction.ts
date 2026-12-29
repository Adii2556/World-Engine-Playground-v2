import { resolveBody, type Body } from '../world/geometry'
import { checkTemperature, DEFAULT_RECONSTRUCTION_J_PER_KG, validateReconstructionInputs } from '../world/materials'
import { entity, finite, insertEntity, ref, removeEntity, type Entity, type World } from '../world/model'
import type { ReconstructionInput } from '../world/provenance'
import { addWithRemainder } from '../world/units'
import type { PhysicalWork } from './costs'
import { checkSpellAcceleration } from './motion'
import type { Action, Context } from './native'
import { physicalChange } from './physical'

type Stock = { entity: Entity; initial: Readonly<Entity>; permanentKg: number; temporaryKg: number }
type Withdrawal = { stock: Stock; massKg: number; leftover?: Body }

function collectStock(world: World, outputMaterial: string, recipe: Record<string, number>, refs: unknown) {
  if (!Array.isArray(refs) || !refs.length) throw Error('RawMaterials requires a nonempty list of entities.')
  const groups = new Map<string, Stock[]>()
  const seen = new Set<string>()
  for (const reference of refs) {
    if (reference?.tag !== 'entity') throw Error('RawMaterials requires entity references.')
    const e = entity(world, reference.id)
    if (seen.has(e.Identity)) throw Error('Duplicate raw material ' + e.Identity + '.')
    seen.add(e.Identity)
    if (e.kind !== 'matter' || e.Energy || (e.provenance?.origin !== 'world' && e.provenance?.origin !== 'reconstructed'))
      throw Error(e.Identity + ' is not verified permanent raw matter.')
    if (e.Material !== outputMaterial && !Object.hasOwn(recipe, e.Material))
      throw Error('Incompatible raw material ' + e.Material + ' for ' + outputMaterial + '.')
    const temporaryKg = (e.provenance.additions ?? []).reduce((sum, share) => sum + share.massKg, 0)
    const stock = { entity: e, initial: { ...e }, permanentKg: Math.max(0, e.Mass - temporaryKg), temporaryKg }
    const group = groups.get(e.Material)
    if (group) group.push(stock)
    else groups.set(e.Material, [stock])
  }
  return groups
}

function planWithdrawals(output: Entity, groups: Map<string, Stock[]>, recipe: Record<string, number>) {
  const withdrawals: Withdrawal[] = []
  function allocate(name: string, required: number) {
    let needed = required
    let consumed = { value: 0, remainder: 0 }
    for (const stock of groups.get(name) ?? []) {
      if (needed === 0) break
      const take = Math.min(needed, stock.permanentKg)
      if (take === 0) continue
      const e = stock.entity
      const remaining = stock.permanentKg === take ? stock.temporaryKg : e.Mass - take
      // A small withdrawal from a very large body can round away completely.
      // Require the actual representable debit to agree at the scale of the withdrawal.
      if (Math.abs((e.Mass - remaining) - take) > take * 1e-12 || needed - take === needed)
        throw Error('Raw material withdrawal is outside mass precision.')
      const leftover = remaining > 0 ? resolveBody('matter', e, { Mass: remaining }) : undefined
      withdrawals.push({ stock, massKg: take, leftover })
      consumed = addWithRemainder(consumed.value, take, consumed.remainder)
      needed = Math.max(0, required - consumed.value)
    }
    return needed
  }

  const missing = allocate(output.Material, output.Mass)
  if (missing > 0) {
    // Let the largest fraction absorb rounding when splitting the required mass.
    const parts = Object.entries(recipe).sort((a, b) => a[1] - b[1])
    if (!parts.length) throw Error('Insufficient permanent ' + output.Material + ' for reconstruction.')
    let unallocated = missing
    for (const [i, [name, fraction]] of parts.entries()) {
      const required = finite(i === parts.length - 1 ? unallocated : missing * fraction, 'Component mass', Number.MIN_VALUE)
      if (allocate(name, required) > 0) throw Error('Insufficient permanent ' + name + ' for reconstruction.')
      unallocated -= required
    }
  }
  return withdrawals
}

export function prepareReconstruction(output: Entity, refs: unknown, ctx: Context): Action {
  const { world, materials } = ctx
  const material = materials[output.Material]
  if (!Object.hasOwn(materials, output.Material) || material.kind !== 'matter' || output.kind !== 'matter' || output.Mass <= 0)
    throw Error('Permanent reconstruction requires a positive mass of registered ordinary matter.')
  checkTemperature(output.Material, output.kind, output.Temperature, material)
  checkSpellAcceleration(undefined, output.Acceleration)
  validateReconstructionInputs(output.Material, material, materials)
  const recipe = material.ReconstructionInputs ?? {}
  const withdrawals = planWithdrawals(output, collectStock(world, output.Material, recipe, refs), recipe)
  const coefficient = finite(material.ReconstructionJPerKg ?? DEFAULT_RECONSTRUCTION_J_PER_KG, 'Reconstruction coefficient', 0)
  const workJ: PhysicalWork = { reconstruction: finite(output.Mass * coefficient, 'Reconstruction work (J)', coefficient ? Number.MIN_VALUE : 0) }
  const motion = { kineticJ: 0, kineticRemovedJ: 0, impulseNs: 0 }
  let heatRemovedJ = 0
  const inputs: ReconstructionInput[] = []
  for (const { stock, massKg } of withdrawals) {
    const before = { ...stock.entity, Mass: massKg }
    const change = physicalChange(before, { ...before, Temperature: output.Temperature, Velocity: output.Velocity,
      Acceleration: output.Acceleration }, materials)
    for (const key of ['thermal', 'phaseChange'] as const) {
      const work = change.workJ?.[key]
      if (work) workJ[key] = finite((workJ[key] ?? 0) + work, key + ' work (J)', 0)
    }
    heatRemovedJ = finite(heatRemovedJ + (change.heatRemovedJ ?? 0), 'Heat removed (J)', 0)
    if (change.motion) {
      motion.kineticJ = finite(motion.kineticJ + change.motion.kineticJ, 'Kinetic work (J)', 0)
      motion.kineticRemovedJ = finite(motion.kineticRemovedJ + change.motion.kineticRemovedJ, 'Kinetic energy removed (J)', 0)
      motion.impulseNs = finite(motion.impulseNs + change.motion.impulseNs, 'Controlled impulse (N·s)', 0)
    }
    inputs.push({ id: before.Identity, material: before.Material, massKg })
  }
  output.provenance = { origin: 'reconstructed', inputs }
  return {
    proposedEntity: output,
    reconstructionRemainders: withdrawals.flatMap(({ stock, leftover }) => leftover ? [{ ...stock.entity, ...leftover }] : []),
    quantity: output.Mass, workJ, heatRemovedJ, motion, reconstructionInputs: inputs,
    apply: () => {
      for (const { stock: { entity: e, initial } } of withdrawals) {
        if (world.entities[e.Identity] !== e || e.Mass !== initial.Mass || e.provenance !== initial.provenance ||
            e.Geometry !== initial.Geometry || e.Density !== initial.Density || e.Temperature !== initial.Temperature ||
            e.Velocity !== initial.Velocity || e.Material !== initial.Material || e.kind !== 'matter' || e.Energy)
          throw Error('Raw material changed before reconstruction: ' + e.Identity + '.')
      }
      insertEntity(world, output)
      for (const { stock, leftover } of withdrawals) {
        if (leftover) Object.assign(stock.entity, leftover)
        else removeEntity(world, stock.entity.Identity)
      }
      return ref(output.Identity)
    },
  }
}
