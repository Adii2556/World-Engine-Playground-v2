import { materials as builtInMaterials } from '../language/catalog'
import { finite, meToJoules } from './units'
import { measure } from './geometry'
import type { Geometry } from './model'

export type Material = {
  kind: string
  Temperature: number
  Density: number
  Mass: number
  shape: string
  State?: 'solid' | 'liquid' | 'gas'
  SpecificHeatJPerKgK?: number
  MeltingPointC?: number
  BoilingPointC?: number
  FusionJPerKg?: number
  VaporizationJPerKg?: number
  ConductivityWPerMK?: number
  TensileStrengthPa?: number
  CompressiveStrengthPa?: number
  ShearStrengthPa?: number
  FlexuralStrengthPa?: number
  DamageThresholdRatio?: number
  DamageCoefficient?: number
  ElasticModulusPa?: number
  MaterializationJPerKg?: number
  StabilizationWPerKg?: number
  ReconstructionJPerKg?: number
  ReconstructionInputs?: Record<string, number>
  TemporaryStrengthFactor?: number
  PhenomenonJPerM2?: number
  PhenomenonTemperatureExponent?: number
  CoolingWorkRatio?: number
  MinTemperatureC?: number
  MaxTemperatureC?: number
}

export const DEFAULT_MATERIALIZATION_J_PER_KG = 5_000
export const DEFAULT_STABILIZATION_W_PER_KG = 5
export const DEFAULT_RECONSTRUCTION_J_PER_KG = 1_000

// Volume-equivalent cuboids for the playground's reference objects.
function referenceSword(density: number, height: number, initialME: number, upkeepMEPerSecond: number) {
  const geometry: Geometry = { tag: 'geometry', shape: 'Cuboid', dims: { Length: 1, Width: 0.04, Height: height } }
  const massKg = density * measure(geometry).Volume
  return { geometry, density, massKg, initialME, materializationJPerKg: meToJoules(initialME) / massKg,
    stabilizationWPerKg: meToJoules(upkeepMEPerSecond) / massKg }
}
export const referenceSwords = {
  Wood: referenceSword(600, 0.020, 10, 0.05),
  Iron: referenceSword(7870, 0.005, 60, 0.5),
}
export const thermalDefaults = {
  CoolingWorkRatio: 0.25, PhenomenonJPerM2: 5_000, PhenomenonTemperatureExponent: 2,
}
const matter = {
  kind: 'matter',
  MaterializationJPerKg: DEFAULT_MATERIALIZATION_J_PER_KG,
  StabilizationWPerKg: DEFAULT_STABILIZATION_W_PER_KG,
  ReconstructionJPerKg: DEFAULT_RECONSTRUCTION_J_PER_KG,
  TemporaryStrengthFactor: 0.775,
  CoolingWorkRatio: thermalDefaults.CoolingWorkRatio,
}

export const defaults: Record<string, Material> = {
  Water: {
    ...matter, Temperature: 20, Density: 1000, Mass: 1, shape: 'Sphere', State: 'liquid',
    SpecificHeatJPerKgK: 4200, MeltingPointC: 0, BoilingPointC: 100,
    MinTemperatureC: -100, MaxTemperatureC: 400,
    FusionJPerKg: 334_000, VaporizationJPerKg: 2_260_000, ConductivityWPerMK: 0.6,
  },
  Fire: {
    kind: 'phenomenon', Temperature: 600, Density: 0.3, Mass: 0.1, shape: 'Cone',
    PhenomenonJPerM2: thermalDefaults.PhenomenonJPerM2,
    PhenomenonTemperatureExponent: thermalDefaults.PhenomenonTemperatureExponent,
    MinTemperatureC: 200, MaxTemperatureC: 2500,
  },
  Ground: {
    ...matter, Temperature: 18, Density: 2200, Mass: 2, shape: 'Cube', State: 'solid',
    SpecificHeatJPerKgK: 800, MinTemperatureC: -100, MaxTemperatureC: 300,
    TensileStrengthPa: 1e6, CompressiveStrengthPa: 10e6, ShearStrengthPa: 2e6, FlexuralStrengthPa: 2e6,
  },
  Air: {
    ...matter, Temperature: 20, Density: 1.225, Mass: 0.2, shape: 'Sphere', State: 'gas',
    SpecificHeatJPerKgK: 1000, ConductivityWPerMK: 0.026,
    MinTemperatureC: -100, MaxTemperatureC: 500,
  },
  Energy: { kind: 'energy', Temperature: 20, Density: 0, Mass: 0, shape: 'Sphere' },
  Basalt: {
    ...matter, Temperature: 18, Density: 2900, Mass: 3, shape: 'Cube', State: 'solid',
    SpecificHeatJPerKgK: 840, CompressiveStrengthPa: 150e6,
    TensileStrengthPa: 10e6, ShearStrengthPa: 20e6, FlexuralStrengthPa: 15e6,
    MinTemperatureC: -100, MaxTemperatureC: 800,
  },
  Wood: {
    ...matter, Temperature: 20, Density: referenceSwords.Wood.density, Mass: 1, shape: 'Cube', State: 'solid',
    MaterializationJPerKg: referenceSwords.Wood.materializationJPerKg,
    StabilizationWPerKg: referenceSwords.Wood.stabilizationWPerKg,
    SpecificHeatJPerKgK: 1700, ConductivityWPerMK: 0.12,
    MinTemperatureC: -50, MaxTemperatureC: 150,
    TensileStrengthPa: 60e6, CompressiveStrengthPa: 35e6, ElasticModulusPa: 10e9,
    ShearStrengthPa: 8e6, FlexuralStrengthPa: 70e6,
  },
  Iron: {
    ...matter, Temperature: 20, Density: referenceSwords.Iron.density, Mass: 1, shape: 'Cube', State: 'solid',
    MaterializationJPerKg: referenceSwords.Iron.materializationJPerKg,
    StabilizationWPerKg: referenceSwords.Iron.stabilizationWPerKg,
    SpecificHeatJPerKgK: 450, MeltingPointC: 1538, BoilingPointC: 2860,
    MinTemperatureC: -100, MaxTemperatureC: 3200,
    FusionJPerKg: 250_000, VaporizationJPerKg: 6_100_000, ConductivityWPerMK: 80,
    TensileStrengthPa: 200e6, ElasticModulusPa: 200e9,
    CompressiveStrengthPa: 200e6, ShearStrengthPa: 120e6, FlexuralStrengthPa: 220e6,
  },
}

// Simulation bounds. Legacy rules inherit the shipped range for a matching material.
function temperatureRange(name: string, kind: string, material?: Material) {
  const preset = Object.hasOwn(defaults, name) && defaults[name].kind === kind ? defaults[name] : undefined
  const min = material?.MinTemperatureC ?? preset?.MinTemperatureC ?? -100
  const max = material?.MaxTemperatureC ?? preset?.MaxTemperatureC ?? 400
  finite(min, name + ' minimum temperature', -273.15, 4000)
  finite(max, name + ' maximum temperature', min, 4000)
  return { min, max }
}

export function checkTemperature(name: string, kind: string, temperature: number, material?: Material) {
  const { min, max } = temperatureRange(name, kind, material)
  if (!Number.isFinite(temperature) || temperature < min || temperature > max)
    throw Error('Unsupported physical state for ' + name + '. Temperature must be within ' + min + ' to ' + max + ' °C.')
}

function validateMaterial(name: string, m: Material) {
  if (!name.trim() || name !== name.trim() || ['__proto__', 'prototype', 'constructor'].includes(name))
    throw Error('Invalid material name.')
  if (!m || typeof m !== 'object' || Array.isArray(m)) throw Error('Invalid definition for ' + name + '.')
  finite(m.Mass, name + ' Mass', 0)
  finite(m.Density, name + ' Density', 0)
  finite(m.Temperature, name + ' Temperature', -273.15)
  temperatureRange(name, m.kind, m)
  if (m.CoolingWorkRatio !== undefined) finite(m.CoolingWorkRatio, name + ' cooling work ratio', Number.MIN_VALUE)
  if (m.PhenomenonTemperatureExponent !== undefined && !(Number.isFinite(m.PhenomenonTemperatureExponent) && m.PhenomenonTemperatureExponent > 1))
    throw Error(name + ' phenomenon temperature exponent must be finite and greater than one.')
  if (!['matter', 'phenomenon', 'energy'].includes(m.kind) || !['Sphere', 'Cube', 'Cone'].includes(m.shape))
    throw Error('Invalid material category or default shape for ' + name + '.')
  if (m.State !== undefined && !['solid', 'liquid', 'gas'].includes(m.State))
    throw Error('Invalid physical state for ' + name + '.')
  for (const key of [
    'SpecificHeatJPerKgK', 'FusionJPerKg', 'VaporizationJPerKg', 'ConductivityWPerMK',
    'TensileStrengthPa', 'CompressiveStrengthPa', 'ShearStrengthPa', 'FlexuralStrengthPa', 'ElasticModulusPa', 'MaterializationJPerKg',
    'StabilizationWPerKg', 'ReconstructionJPerKg', 'PhenomenonJPerM2',
  ] as const) {
    if (m[key] !== undefined) finite(m[key], name + ' ' + key, 0)
  }
  for (const key of ['MeltingPointC', 'BoilingPointC'] as const) {
    if (m[key] !== undefined) finite(m[key], name + ' ' + key, -273.15)
  }
  if (m.MeltingPointC !== undefined && m.BoilingPointC !== undefined && m.BoilingPointC <= m.MeltingPointC)
    throw Error(name + ' boiling point must exceed its melting point.')
  if (m.TemporaryStrengthFactor !== undefined)
    finite(m.TemporaryStrengthFactor, name + ' TemporaryStrengthFactor', 0.75, 0.8)
  if (m.DamageThresholdRatio !== undefined) {
    finite(m.DamageThresholdRatio, name + ' DamageThresholdRatio', 0, 1)
    if (m.DamageThresholdRatio === 1) throw Error('Damage threshold must be below the breaking point.')
  }
  if (m.DamageCoefficient !== undefined) finite(m.DamageCoefficient, name + ' DamageCoefficient', 0, 1)
}

export function validateReconstructionInputs(name: string, material: Material, registry: Record<string, Material>) {
  const recipe = material.ReconstructionInputs
  if (recipe === undefined) return
  if (!recipe || typeof recipe !== 'object' || Array.isArray(recipe) || material.kind !== 'matter')
    throw Error('Invalid reconstruction recipe for ' + name + '.')
  let total = 0
  for (const [ingredient, fraction] of Object.entries(recipe)) {
    if (ingredient === name || !Object.hasOwn(registry, ingredient) || registry[ingredient].kind !== 'matter' ||
        registry[ingredient].ReconstructionInputs !== undefined)
      throw Error('Invalid reconstruction ingredient ' + ingredient + ' for ' + name + '.')
    total += finite(fraction, ingredient + ' mass fraction', Number.MIN_VALUE, 1)
  }
  if (Math.abs(total - 1) > 8 * Number.EPSILON) throw Error('Reconstruction mass fractions must sum to one.')
}

export function validateMaterials(registry: Record<string, Material>, version: number | undefined) {
  if (version !== undefined && ![1, 2, 3].includes(version)) throw Error('Unsupported material registry version.')
  if (!registry || typeof registry !== 'object' || Array.isArray(registry)) throw Error('Invalid material registry.')
  for (const name of builtInMaterials) {
    if (!Object.hasOwn(registry, name)) throw Error('Missing built-in material ' + name + '.')
  }
  const result = { ...registry }
  for (const [name, saved] of Object.entries(registry)) {
    validateMaterial(name, saved)
    if (version === undefined && Object.hasOwn(defaults, name) && defaults[name].kind === saved.kind) {
      result[name] = { ...defaults[name], ...saved }
      validateMaterial(name, result[name])
    }
    if (version === 1 && (name === 'Wood' || name === 'Iron') && saved.kind === 'matter' &&
        saved.MaterializationJPerKg === DEFAULT_MATERIALIZATION_J_PER_KG) {
      result[name] = { ...saved, MaterializationJPerKg: referenceSwords[name].materializationJPerKg }
    }
    if ((version === 1 || version === 2) && (name === 'Wood' || name === 'Iron') && saved.kind === 'matter' &&
        saved.StabilizationWPerKg === DEFAULT_STABILIZATION_W_PER_KG) {
      result[name] = { ...result[name], StabilizationWPerKg: referenceSwords[name].stabilizationWPerKg }
    }
  }
  if (version === undefined) {
    for (const name of ['Wood', 'Iron']) {
      if (!Object.hasOwn(result, name)) result[name] = { ...defaults[name] }
    }
  }
  for (const [name, material] of Object.entries(result)) validateReconstructionInputs(name, material, result)
  return result
}
