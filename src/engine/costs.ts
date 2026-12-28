import { DEFAULT_MATERIALIZATION_J_PER_KG, defaults, validateMaterials, type Material } from '../world/materials'
import { finite, joulesToME } from '../world/units'
import type { Action, Args } from './native'
export type Policy = {
  operation: Record<string, number>
  magnitude: number
  quantity: number
  complexity: number
  precision: number
  duration: number
  resistance: number
  maintenance: number
  momentumJPerNs?: number
  loadJPerN?: number
  information?: number
  portalJPerMeter?: number
  spatialScaleJPerDoubling?: number
  spatialIsolationJ?: number
  temporalRateJPerUnit?: number
  temporalReverseJPerSecond?: number
  temporalReverseJPerMeter?: number
  spacetimeUpkeepPerSecond?: number
  mode: 'additive' | 'scaled'
}
const defaultMomentumJPerNs = 1
export const defaultLoadJPerN = 0.1
const defaultInformationME = 0.006
export const spacetimeDefaults = {
  portalJPerMeter: 250,
  spatialScaleJPerDoubling: 500,
  spatialIsolationJ: 500,
  temporalRateJPerUnit: 1000,
  temporalReverseJPerSecond: 250,
  temporalReverseJPerMeter: 250,
  spacetimeUpkeepPerSecond: 0.1,
}
export function spacetimeCost(policy: Policy, key: keyof typeof spacetimeDefaults) {
  return finite(policy[key] === undefined ? spacetimeDefaults[key] : policy[key], key, 0)
}
export const basePolicy: Policy = {
  operation: {
    Observe: 0.12,
    Create: 1.5,
    Modify: 0.35,
    Destroy: 0.6,
    Spatial: 2,
    Temporal: 1.25,
  },
  magnitude: 0.008,
  quantity: 0.035,
  complexity: 0.05,
  precision: 0.04,
  duration: 0.03,
  resistance: 0.02,
  maintenance: 0.015,
  momentumJPerNs: defaultMomentumJPerNs,
  loadJPerN: defaultLoadJPerN,
  information: defaultInformationME,
  ...spacetimeDefaults,
  mode: 'additive',
}
export const defaultSettings = {
  cost: basePolicy,
  materialRegistryVersion: 3,
  materials: structuredClone(defaults),
  tiers: { intermediate: 20, advanced: 50 },
  recoveryPeriod: 60,
  growthPerCycle: 0,
  classification: {
    structure: 1,
    precision: 1,
    scale: 1,
    knowledge: 1,
    cost: 1,
    difficulty: 1,
  },
}
export const controlDefaults = {
  minMastery: 0.85, minControl: 0.8, minStability: 0.8, minOutput: 5,
  minMaintenanceMEPerSecond: 0.01, maxAdditionalMEPerSecond: 20, gain: 0.75, maxFactor: 3,
}
export type ControlRules = typeof controlDefaults
export type Settings = typeof defaultSettings & { advancedControl?: Partial<ControlRules> }

export function controlRules(overrides?: Partial<ControlRules>): ControlRules {
  const rules = { ...controlDefaults, ...overrides }
  for (const key of ['minMastery', 'minControl', 'minStability'] as const)
    finite(rules[key], key, Number.MIN_VALUE, 1)
  for (const key of ['minOutput', 'minMaintenanceMEPerSecond', 'maxAdditionalMEPerSecond', 'gain'] as const)
    finite(rules[key], key, Number.MIN_VALUE)
  finite(rules.maxFactor, 'Strength limit', 1, 10)
  return rules
}
export type PhysicalWork = Partial<Record<'materialization' | 'thermal' | 'phaseChange' | 'phenomenon' | 'kinetic' | 'momentumControl' | 'potential' |
  'structural' | 'reconstruction' | 'spatial' | 'temporal', number>>

export function materializationWork(kind: string, beforeKg: number, afterKg: number, material?: Material): PhysicalWork | undefined {
  if (kind !== 'matter') return
  const gained = Math.max(0, afterKg - beforeKg)
  const coefficient = finite(material?.MaterializationJPerKg ?? DEFAULT_MATERIALIZATION_J_PER_KG, 'Materialization coefficient', 0)
  return { materialization: finite(gained * coefficient, 'Materialization work (J)', gained > 0 && coefficient > 0 ? Number.MIN_VALUE : 0) }
}

export function quote(name: string, action: Action, a: Args, policy: Policy, efficiency = 1) {
  const componentsJ: PhysicalWork = { ...action.workJ }
  const motion = action.motion
  if (motion?.kineticJ) componentsJ.kinetic = motion.kineticJ
  if (motion?.impulseNs) {
    const coefficient = finite(policy.momentumJPerNs ?? defaultMomentumJPerNs, 'Momentum control (J per N·s)', Number.MIN_VALUE)
    componentsJ.momentumControl = finite(motion.impulseNs * coefficient, 'Momentum control work (J)', Number.MIN_VALUE)
  }
  const pricedPhysically = action.workJ !== undefined || motion !== undefined
  const physicalJ = finite(Object.values(componentsJ).reduce(
    (sum, work) => sum + finite(work, 'Physical component (J)', 0), 0,
  ), 'Physical energy (J)', 0)
  finite(efficiency, 'Executor efficiency', 0, 1)
  const physicalME = joulesToME(physicalJ)
  const supplyME = physicalJ > 0 ? joulesToME(physicalJ, efficiency) : 0
  const efficiencyLossME = supplyME - physicalME
  const op = policy.operation[name.split('.')[0]]
  const factor = policy.mode === 'scaled' ? op : 1
  // ApplyForce integrates the duration into one instantaneous impulse.
  const duration = name === 'Modify.ApplyForce' ? 0 : (a.Duration ?? 0)
  const taskComplexity = op === undefined ? 0 : finite(action.complexity ?? 1, 'Task complexity', 0)
  const requestedPrecision = finite(a.Precision ?? 0, 'Precision', 0)
  const precisionChannels = finite(action.precisionChannels ?? 1, 'Precision channels', 0)
  const precisionUnits = op === undefined ? 0 : finite(requestedPrecision * precisionChannels, 'Precision effort', 0)
  const informationUnits = finite(Object.values(action.information ?? {}).reduce(
    (sum, units) => sum + finite(units, 'Information units', 0), 0), 'Total information units', 0)
  const overhead: Record<string, number> = op === undefined ? {} : {
    operation: op,
    magnitude: pricedPhysically ? 0 : (action.magnitude ?? 0) * policy.magnitude * factor,
    quantity: pricedPhysically ? 0 : (action.quantity ?? 0) * policy.quantity * factor,
    complexity: taskComplexity * policy.complexity * factor,
    precision: precisionUnits * policy.precision * factor,
    ...(action.information && { information: informationUnits * finite(policy.information ?? defaultInformationME, 'Information coefficient', 0) * factor }),
    duration: duration * policy.duration * factor,
    resistance: (action.resistance ?? 0) * policy.resistance * factor,
    maintenance: duration * policy.maintenance * factor,
  }
  const overheadME = Object.values(overhead).reduce((sum, fee) => sum + finite(fee, 'Casting overhead', 0), 0)
  const total = finite(overheadME + supplyME, 'Estimated cost', 0)
  const breakdown = pricedPhysically ? { ...overhead, physical: physicalME, efficiencyLoss: efficiencyLossME } : overhead
  return { total, breakdown, overheadME, componentsJ, physicalJ, supplyME, efficiencyLossME, efficiency,
    taskComplexity, requestedPrecision, precisionChannels: op === undefined ? 0 : precisionChannels, precisionUnits, informationUnits,
    ...(action.information && { information: action.information }),
    ...(action.spacetimeSupply && { maintenanceW: action.spacetimeSupply.powerW }),
    heatRemovedJ: action.heatRemovedJ ?? 0, impulseNs: motion?.impulseNs ?? 0, kineticRemovedJ: motion?.kineticRemovedJ ?? 0 }
}
export function validateSettings(s: Settings): Settings {
  if (s.advancedControl !== undefined) {
    if (!s.advancedControl || typeof s.advancedControl !== 'object' || Array.isArray(s.advancedControl))
      throw Error('Invalid advanced control settings.')
    controlRules(s.advancedControl)
  }
  if (!['additive', 'scaled'].includes(s.cost.mode))
    throw Error('Unknown cost policy.')
  for (const k of Object.keys(basePolicy.operation))
    finite(s.cost.operation[k], k, 0)
  if (s.cost.momentumJPerNs === undefined) s.cost.momentumJPerNs = defaultMomentumJPerNs
  if (s.cost.loadJPerN === undefined) s.cost.loadJPerN = defaultLoadJPerN
  if (s.cost.information === undefined) s.cost.information = defaultInformationME
  for (const key of Object.keys(spacetimeDefaults) as (keyof typeof spacetimeDefaults)[])
    s.cost[key] = spacetimeCost(s.cost, key)
  finite(s.cost.momentumJPerNs, 'Momentum control (J per N·s)', Number.MIN_VALUE)
  for (const [k, v] of Object.entries(basePolicy))
    if (typeof v === 'number') finite(s.cost[k as keyof Policy] as number, k, 0)
  if (finite(s.recoveryPeriod, 'Recovery period') <= 0)
    throw Error('Recovery period must be positive.')
  finite(s.growthPerCycle, 'Growth', 0)
  for (const k of Object.keys(defaultSettings.classification))
    finite(s.classification[k as keyof typeof s.classification], k, 0)
  // Version 2 settings saved before descriptive tiers were introduced.
  if (s.tiers === undefined) s.tiers = { ...defaultSettings.tiers }
  finite(s.tiers.intermediate, 'Intermediate threshold', 0)
  finite(s.tiers.advanced, 'Advanced threshold', 0)
  if (s.tiers.intermediate >= s.tiers.advanced) throw Error('Advanced threshold must exceed intermediate.')
  s.materials = validateMaterials(s.materials, s.materialRegistryVersion)
  s.materialRegistryVersion = defaultSettings.materialRegistryVersion
  return s
}
