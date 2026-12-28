import { controlRules, type ControlRules } from '../engine/costs'
import { outputCapacity } from '../engine/energy'
import type { Action, Context } from '../engine/native'
import { DEFAULT_STABILIZATION_W_PER_KG, type Material } from './materials'
import type { Entity, World } from './model'
import { solidMatter } from './structure'
import { finite, joulesToME, meToJoules } from './units'

type Assignment = NonNullable<Entity['reinforcement']>
type Registry = Record<string, Material>

// The assignment stores only a supply request. Strength is always derived from
// the live caster, target, material and rules.
export function controlSupply(w: World, target: Entity, registry: Registry,
  overrides?: Partial<ControlRules>, assignment = target.reinforcement) {
  const owner = assignment && w.entities[assignment.supplier]
  const p = owner?.Energy, discipline = owner?.discipline
  const source = target.provenance, material = Object.hasOwn(registry, target.Material) ? registry[target.Material] : undefined
  if (!assignment || !p || !discipline || owner.kind !== 'living' || source?.origin !== 'temporary' ||
      source.supplier !== owner.Identity || !solidMatter(target, material) || target.Condition <= 0 || target.Energy) return
  const rules = controlRules(overrides)
  if (![discipline.mastery, discipline.control].every(value => Number.isFinite(value) && value >= 0 && value <= 1)) return
  if (discipline.mastery < rules.minMastery || discipline.control < rules.minControl ||
      p.Stability < rules.minStability || p.Efficiency <= 0 || p.Current < p.VitalReserve) return
  const capacity = outputCapacity(owner)
  if (capacity < rules.minOutput || assignment.powerMEPerSecond <= 0 ||
      assignment.powerMEPerSecond > rules.maxAdditionalMEPerSecond) return
  try {
    const minimum = joulesToME(finite(target.Mass * (material.StabilizationWPerKg ??
      DEFAULT_STABILIZATION_W_PER_KG), 'Minimum maintenance power', 0))
    const rate = joulesToME(meToJoules(assignment.powerMEPerSecond), p.Efficiency)
    const extraMass = source.additions?.reduce((sum, share) => sum + share.massKg, 0) ?? 0
    const ownMinimum = minimum * Math.max(0, 1 - extraMass / target.Mass) / p.Efficiency
    if (rate + ownMinimum > capacity) return
    const denominator = Math.max(minimum, rules.minMaintenanceMEPerSecond)
    const ratio = assignment.powerMEPerSecond / denominator
    const log = Number.isFinite(ratio) ? Math.log1p(ratio) : Math.log(assignment.powerMEPerSecond) - Math.log(denominator)
    const factor = Math.min(rules.maxFactor, 1 + rules.gain * discipline.mastery * discipline.control * p.Stability * log)
    if (factor <= 1) return
    return { owner, rate, factor: finite(factor, 'Effective control factor', 1) }
  } catch {
    // Unrepresentable maintenance cannot be sustained by the clock.
    return
  }
}

export function reinforcementFactor(w: World, target: Entity, materials: Registry, overrides = w.rules?.advancedControl) {
  return controlSupply(w, target, materials, overrides)?.factor ?? 1
}

/** Alternate transfer destination: establish or release the caster's own extra supply. */
export function prepareControlTransfer(target: Entity, amount: number, ctx: Context): Action {
  const { world: w, self, materials } = ctx
  const power = finite(amount, 'Amount', 0)
  if (target.provenance?.origin !== 'temporary' || target.provenance.supplier !== self.Identity)
    throw Error('Transfer requires a different compatible recipient.')
  if (power === 0 && target.reinforcement?.supplier === self.Identity) {
    return { target: target.Identity, apply: () => { delete target.reinforcement; return 0 } }
  }
  const assignment: Assignment = { supplier: self.Identity, powerMEPerSecond: power }
  const supply = controlSupply(w, target, materials, w.rules?.advancedControl, assignment)
  if (!supply) throw Error('Transfer requires a different compatible recipient.')
  return {
    target: target.Identity,
    workJ: { structural: meToJoules(power) },
    apply: () => { target.reinforcement = assignment; return power },
  }
}
