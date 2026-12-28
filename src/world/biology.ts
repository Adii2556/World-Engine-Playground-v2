import type { Action, Context } from '../engine/native'
import { physicalChange } from '../engine/physical'
import { controlTask } from '../engine/task'
import { resolveBody } from './geometry'
import { DEFAULT_RECONSTRUCTION_J_PER_KG, type Material } from './materials'
import { removeEntity, type Entity } from './model'
import { resizeProvenance } from './provenance'
import { finite } from './units'

// Abstract condition-based collision profile. These are gameplay coefficients,
// independent of anatomy or real biological injury thresholds.
const bodyProfile: Material = {
  kind: 'matter', Temperature: 37, Density: 1000, Mass: 1, shape: 'Cube', State: 'solid',
  TensileStrengthPa: 10_000, CompressiveStrengthPa: 10_000, ShearStrengthPa: 8_000,
  FlexuralStrengthPa: 10_000,
}
export function biologicalProfile(e: Entity) {
  if (e.kind === 'living' || e.kind === 'projection') return bodyProfile
}
export function checkLivingGrowth(e: Entity, newMass: number) {
  if (e.kind === 'living' && newMass > e.Mass)
    throw Error('Living mass gains require compatible permanent inputs through biological incorporation.')
}

export type Incorporation = {
  target: string; source: string; mode: string; crossedKg: number; vanishedKg: number; retainedKg: number
}

function liquidWater(material: Material | undefined, temperature: number) {
  return material?.kind === 'matter' &&
    (material.MeltingPointC === undefined ? material.State === 'liquid' : temperature >= material.MeltingPointC) &&
    (material.BoilingPointC === undefined || temperature < material.BoilingPointC)
}

export function prepareIncorporation(target: Entity, source: Entity, mode: string, requested: number | undefined, ctx: Context): Action {
  if (!['Ingestion', 'Absorption', 'Injection', 'Incorporation'].includes(mode))
    throw Error('Unknown biological boundary mode.')
  if (target.kind !== 'living' || target.Condition <= 0 || target.Mass <= 0 || target.provenance?.origin === 'temporary')
    throw Error('Biological incorporation requires a living organism.')
  if (!['matter', 'projection'].includes(source.kind) || !source.provenance || source.Energy || source.Mass <= 0)
    throw Error('Biological incorporation requires physical input material.')
  const crossedKg = finite(requested ?? source.Mass, 'Crossing mass (kg)', Number.MIN_VALUE, source.Mass)
  const provenance = source.provenance
  const temporaryKg = provenance.origin === 'temporary' ? source.Mass :
    Math.min(source.Mass, provenance.additions?.reduce((sum, share) => sum + share.massKg, 0) ?? 0)
  const vanishedKg = Math.min(crossedKg, temporaryKg)
  const retainedKg = crossedKg - vanishedKg
  const material = Object.hasOwn(ctx.materials, source.Material) ? ctx.materials[source.Material] : undefined
  if (retainedKg && (source.kind !== 'matter' || !['world', 'reconstructed'].includes(provenance.origin) ||
      source.Material !== 'Water' || !liquidWater(material, source.Temperature) || !liquidWater(material, target.Temperature)))
    throw Error('Permanent biological intake requires verified compatible liquid Water.')
  const remaining = source.Mass - crossedKg
  const newMass = finite(target.Mass + retainedKg, 'Living mass (kg)', 0)
  if (Math.abs((source.Mass - remaining) - crossedKg) > crossedKg * 1e-12 ||
      Math.abs((newMass - target.Mass) - retainedKg) > retainedKg * 1e-12)
    throw Error('Biological incorporation is outside mass precision.')
  const leftover = remaining > 0 ? resolveBody(source.kind, source, { Mass: remaining }) : undefined
  const leftoverProvenance = resizeProvenance(source, remaining)
  const body = retainedKg ? resolveBody(target.kind, target, { Mass: newMass }) : undefined
  const physical: Pick<Action, 'workJ' | 'heatRemovedJ' | 'motion'> = retainedKg
    ? physicalChange({ ...source, Mass: retainedKg }, { ...source, Mass: retainedKg,
      Temperature: target.Temperature, Velocity: target.Velocity }, ctx.materials)
    : {}
  const structural = finite(retainedKg * (material?.ReconstructionJPerKg ?? DEFAULT_RECONSTRUCTION_J_PER_KG),
    'Biological assembly work (J)', 0)
  const incorporation = { target: target.Identity, source: source.Identity, mode, crossedKg, vanishedKg, retainedKg }
  return {
    target: target.Identity, quantity: crossedKg, incorporation, ...controlTask(1 + Number(retainedKg > 0)),
    ...physical, workJ: { ...physical.workJ, reconstruction: structural },
    apply: () => {
      if (leftover) Object.assign(source, leftover, { provenance: leftoverProvenance })
      else removeEntity(ctx.world, source.Identity)
      if (body) Object.assign(target, body)
      return retainedKg
    },
  }
}
