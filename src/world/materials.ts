import { materials as builtInMaterials } from '../language/catalog'
import { finite } from './units'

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
  ElasticModulusPa?: number
  MaterializationJPerKg?: number
  StabilizationWPerKg?: number
  ReconstructionJPerKg?: number
  TemporaryStrengthFactor?: number
  PhenomenonJPerM2?: number
}

// Experimental starting values. Object-specific calibration belongs to M6.
export const DEFAULT_MATERIALIZATION_J_PER_KG = 5_000
const matter = {
  kind: 'matter',
  MaterializationJPerKg: DEFAULT_MATERIALIZATION_J_PER_KG,
  StabilizationWPerKg: 5,
  ReconstructionJPerKg: 1_000,
  TemporaryStrengthFactor: 0.775,
}

export const defaults: Record<string, Material> = {
  Water: {
    ...matter, Temperature: 20, Density: 1000, Mass: 1, shape: 'Sphere', State: 'liquid',
    SpecificHeatJPerKgK: 4200, MeltingPointC: 0, BoilingPointC: 100,
    FusionJPerKg: 334_000, VaporizationJPerKg: 2_260_000, ConductivityWPerMK: 0.6,
  },
  Fire: {
    kind: 'phenomenon', Temperature: 600, Density: 0.3, Mass: 0.1, shape: 'Cone',
    PhenomenonJPerM2: 5_000,
  },
  Ground: {
    ...matter, Temperature: 18, Density: 2200, Mass: 2, shape: 'Cube', State: 'solid',
    SpecificHeatJPerKgK: 800,
  },
  Air: {
    ...matter, Temperature: 20, Density: 1.225, Mass: 0.2, shape: 'Sphere', State: 'gas',
    SpecificHeatJPerKgK: 1000, ConductivityWPerMK: 0.026,
  },
  Energy: { kind: 'energy', Temperature: 20, Density: 0, Mass: 0, shape: 'Sphere' },
  Basalt: {
    ...matter, Temperature: 18, Density: 2900, Mass: 3, shape: 'Cube', State: 'solid',
    SpecificHeatJPerKgK: 840, CompressiveStrengthPa: 150e6,
  },
  Wood: {
    ...matter, Temperature: 20, Density: 600, Mass: 1, shape: 'Cube', State: 'solid',
    SpecificHeatJPerKgK: 1700, ConductivityWPerMK: 0.12,
    TensileStrengthPa: 60e6, CompressiveStrengthPa: 35e6, ElasticModulusPa: 10e9,
  },
  Iron: {
    ...matter, Temperature: 20, Density: 7870, Mass: 1, shape: 'Cube', State: 'solid',
    SpecificHeatJPerKgK: 450, MeltingPointC: 1538, BoilingPointC: 2860,
    FusionJPerKg: 250_000, VaporizationJPerKg: 6_100_000, ConductivityWPerMK: 80,
    TensileStrengthPa: 200e6, ElasticModulusPa: 200e9,
  },
}

function validateMaterial(name: string, m: Material) {
  if (!name.trim() || name !== name.trim() || ['__proto__', 'prototype', 'constructor'].includes(name))
    throw Error('Invalid material name.')
  if (!m || typeof m !== 'object' || Array.isArray(m)) throw Error('Invalid definition for ' + name + '.')
  finite(m.Mass, name + ' Mass', 0)
  finite(m.Density, name + ' Density', 0)
  finite(m.Temperature, name + ' Temperature', -273.15)
  if (!['matter', 'phenomenon', 'energy'].includes(m.kind) || !['Sphere', 'Cube', 'Cone'].includes(m.shape))
    throw Error('Invalid material category or default shape for ' + name + '.')
  if (m.State !== undefined && !['solid', 'liquid', 'gas'].includes(m.State))
    throw Error('Invalid physical state for ' + name + '.')
  for (const key of [
    'SpecificHeatJPerKgK', 'FusionJPerKg', 'VaporizationJPerKg', 'ConductivityWPerMK',
    'TensileStrengthPa', 'CompressiveStrengthPa', 'ElasticModulusPa', 'MaterializationJPerKg',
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
}

export function validateMaterials(registry: Record<string, Material>, version: number | undefined) {
  if (version !== undefined && version !== 1) throw Error('Unsupported material registry version.')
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
  }
  if (version === undefined) {
    for (const name of ['Wood', 'Iron']) {
      if (!Object.hasOwn(result, name)) result[name] = { ...defaults[name] }
    }
  }
  return result
}
