import { defaults, type Material } from './materials'
import { removeEntity, type Entity, type Geometry, type World } from './model'
import { resolveBody } from './geometry'
import { finite } from './units'
import { biologicalProfile } from './biology'

const strengths = {
  Tension: 'TensileStrengthPa', Compression: 'CompressiveStrengthPa',
  Shear: 'ShearStrengthPa', Bending: 'FlexuralStrengthPa',
} as const
type Mode = keyof typeof strengths

// Local section normal and outer-fiber section modulus Z = I/c.
export function section(geometry: Geometry, axis: string) {
  const { dims, shape } = geometry
  if (shape === 'Cube' || shape === 'Cuboid') {
    const x = dims.Length, y = dims.Width ?? x, z = dims.Height ?? x
    const [span, width, depth] = axis === 'X' ? [x, y, z] : axis === 'Y' ? [y, x, z] : [z, x, y]
    return { span, area: width * depth, modulus: width * depth ** 2 / 6 }
  }
  if (shape === 'Sphere' || shape === 'Cylinder' || shape === 'Cone') {
    if (shape !== 'Sphere' && axis !== 'Z') throw Error('Round columns require their local Z axis.')
    const radius = shape === 'Cone' ? dims.Radius / 2 : dims.Radius
    return { span: dims.Height ?? 2 * radius, area: Math.PI * radius ** 2, modulus: Math.PI * radius ** 3 / 4 }
  }
  throw Error('A structural load requires a solid cross-section.')
}

export function solidMatter(e: Entity, material?: Material): material is Material {
  return e.kind === 'matter' && material?.kind === 'matter' && e.Mass > 0 &&
    (material.MeltingPointC === undefined ? material.State === 'solid' : e.Temperature < material.MeltingPointC) &&
    (material.BoilingPointC === undefined || e.Temperature < material.BoilingPointC)
}

export function loadBearing(e: Entity, material?: Material): material is Material {
  return solidMatter(e, material) || (e.Mass > 0 && material !== undefined && biologicalProfile(e) === material)
}

export function structuralStrength(e: Entity, material: Material, mode: Mode) {
  const preset = Object.hasOwn(defaults, e.Material) ? defaults[e.Material] : undefined
  return material[strengths[mode]] ?? (preset?.State === 'solid' ? preset[strengths[mode]] : undefined)
}

export function structuralLoad(e: Entity, material: Material | undefined, forceN: number, mode: string,
  axis?: string, leverArm?: number, contactArea?: number, controlFactor = 1) {
  if (!loadBearing(e, material))
    throw Error('A structural load requires a supported solid body with positive mass.')
  if (!Object.hasOwn(strengths, mode)) throw Error('Load mode must be Tension, Compression, Shear or Bending.')
  axis ??= ['Cylinder', 'Cone'].includes(e.Geometry.shape) ? 'Z' : 'X'
  if (!['X', 'Y', 'Z'].includes(axis)) throw Error('Load axis must be X, Y or Z.')
  finite(forceN, 'Applied force (N)', 0)
  const { span, area, modulus } = section(e.Geometry, axis)
  finite(area, 'Cross-section (m²)', Number.MIN_VALUE)
  const key = strengths[mode as Mode]
  // Saved registries inherit missing mode coefficients from the same built-in solid.
  const strength = structuralStrength(e, material, mode as Mode)
  if (strength === undefined) throw Error('Missing ' + key + ' for ' + e.Material + '.')
  finite(strength, key, 0)
  const conditionBefore = finite(e.Condition, 'Structural condition', 0, 1)
  const tempFactor = finite(material.TemporaryStrengthFactor ?? 0.775, 'Temporary strength factor', 0.75, 0.8)
  const source = e.provenance
  const knownPermanent = e.kind === 'living' || source?.origin === 'world' || source?.origin === 'reconstructed'
  const addedKg = source?.additions?.reduce((sum, share) => sum + share.massKg, 0) ?? 0
  const temporaryFraction = knownPermanent ? Math.min(1, addedKg / e.Mass) : 1
  const strengthFactor = 1 - temporaryFraction * (1 - tempFactor)
  const effectiveStrengthPa = finite(strength * strengthFactor * conditionBefore * controlFactor, 'Effective strength (Pa)',
    strength > 0 && conditionBefore > 0 ? Number.MIN_VALUE : 0)

  let loadArea = area
  if (mode === 'Bending') {
    if (contactArea !== undefined) throw Error('ContactArea applies to direct loads only.')
    leverArm = finite(leverArm ?? span, 'Bending lever arm (m)', Number.MIN_VALUE, span)
    loadArea = finite(modulus / leverArm, 'Bending section modulus / lever arm', Number.MIN_VALUE)
  } else {
    if (leverArm !== undefined) throw Error('LeverArm applies to bending only.')
    loadArea = finite(contactArea ?? area, 'Loaded area (m²)', Number.MIN_VALUE, area)
  }
  const stressPa = finite(forceN / loadArea, 'Applied stress (Pa)', 0)
  const breakingForceN = finite(effectiveStrengthPa * loadArea, 'Breaking force (N)', effectiveStrengthPa ? Number.MIN_VALUE : 0)
  const threshold = material.DamageThresholdRatio ?? 0.3, coefficient = material.DamageCoefficient ?? 0.15
  let conditionAfter = conditionBefore
  if (forceN > 0 && forceN >= breakingForceN) conditionAfter = 0
  else if (forceN > 0) {
    const ratio = forceN / breakingForceN
    if (ratio > threshold) conditionAfter = Math.max(0, conditionBefore - coefficient * ((ratio - threshold) / (1 - threshold)) ** 2)
  }
  return { mode, axis, forceN, sectionAreaM2: area, contactAreaM2: mode === 'Bending' ? undefined : loadArea,
    leverArmM: leverArm, strengthFactor, effectiveStrengthPa, stressPa, breakingForceN, conditionBefore, conditionAfter }
}

/** Prepare the same condition and provenance transition for a cast or impact. */
export function prepareStructuralDamage(w: World, e: Entity, condition: number) {
  const source = e.provenance
  const failed = condition === 0
  const lostMass = failed ? source?.additions?.reduce((sum, share) => sum + share.massKg, 0) ?? 0 : 0
  const remainingBody = lostMass && source?.origin !== 'temporary'
    ? resolveBody(e.kind, e, { Mass: Math.max(0, e.Mass - lostMass) }) : undefined
  return () => {
    e.Condition = condition
    if (failed && source?.origin === 'temporary') removeEntity(w, e.Identity)
    else if (remainingBody && source) {
      const { additions, ...base } = source
      Object.assign(e, remainingBody, { provenance: base })
    }
  }
}
