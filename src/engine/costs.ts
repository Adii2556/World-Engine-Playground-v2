import { defaults, finite, type Material } from '../world/model'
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
  mode: 'additive' | 'scaled'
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
  mode: 'additive',
}
export const defaultSettings = {
  cost: basePolicy,
  materials: { ...defaults, Basalt: { ...defaults.Ground, Density: 2900, Mass: 3 } } as Record<string, Material>,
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
export type Settings = typeof defaultSettings
export function quote(name: string, action: Action, a: Args, policy: Policy) {
  const op = policy.operation[name.split('.')[0]]
  if (op === undefined) return { total: 0, breakdown: {} }
  const factor = policy.mode === 'scaled' ? op : 1
  const breakdown = {
    operation: op,
    magnitude: (action.magnitude ?? 0) * policy.magnitude * factor,
    quantity: (action.quantity ?? 0) * policy.quantity * factor,
    complexity: (action.complexity ?? 1) * policy.complexity * factor,
    precision: (a.Precision ?? 0) * policy.precision * factor,
    duration: (a.Duration ?? 0) * policy.duration * factor,
    resistance: (action.resistance ?? 0) * policy.resistance * factor,
    maintenance: (a.Duration ?? 0) * policy.maintenance * factor,
  }
  const total = finite(
    Object.values(breakdown).reduce((s, n) => s + n, 0),
    'Estimated cost',
    0,
  )
  return { total, breakdown }
}
export function validateSettings(s: Settings): Settings {
  if (!['additive', 'scaled'].includes(s.cost.mode))
    throw Error('Unknown cost policy.')
  for (const k of Object.keys(basePolicy.operation))
    finite(s.cost.operation[k], k, 0)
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
  for (const k of Object.keys(defaults))
    if (!Object.hasOwn(s.materials, k)) throw Error('Missing built-in material ' + k + '.')
  for (const [name, m] of Object.entries(s.materials)) {
    if (!name.trim() || name !== name.trim() || ['__proto__', 'prototype', 'constructor'].includes(name))
      throw Error('Invalid material name.')
    if (!m || typeof m !== 'object') throw Error('Invalid definition for ' + name + '.')
    finite(m.Mass, 'Mass', 0)
    finite(m.Density, 'Density', 0)
    finite(m.Temperature, 'Temperature', -273.15)
    if (
      !['matter', 'phenomenon', 'energy'].includes(m.kind) ||
      !['Sphere', 'Cube', 'Cone'].includes(m.shape)
    )
      throw Error('Invalid material category or default shape.')
  }
  return s
}
