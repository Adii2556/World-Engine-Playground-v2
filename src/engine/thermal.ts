import { measure } from '../world/geometry'
import { checkTemperature, thermalDefaults, type Material } from '../world/materials'
import type { Entity } from '../world/model'
import { finite } from '../world/units'
import { materializationWork, type PhysicalWork } from './costs'

type State = Pick<Entity, 'Material' | 'kind' | 'Mass' | 'Temperature' | 'Geometry'>
const referenceKelvin = 600 + 273.15

function fireEnergy(state: State, material?: Material) {
  const coefficient = finite(material?.PhenomenonJPerM2 ?? thermalDefaults.PhenomenonJPerM2, 'Phenomenon J/m²', 0)
  const exponent = material?.PhenomenonTemperatureExponent ?? thermalDefaults.PhenomenonTemperatureExponent
  if (!Number.isFinite(exponent) || exponent <= 1) throw Error('Unsupported phenomenon temperature exponent.')
  const kelvin = state.Temperature + 273.15
  const area = measure(state.Geometry).Area
  return finite(area * coefficient * (kelvin / referenceKelvin) ** exponent, 'Phenomenon energy (J)',
    area > 0 && coefficient > 0 && kelvin > 0 ? Number.MIN_VALUE : 0)
}

// A boundary belongs to the warmer phase. The same crossing in reverse releases
// exactly the latent heat that was required going forward.
function latentHeat(from: number, to: number, point: number | undefined, latent: number | undefined) {
  if (point === undefined || (from >= point) === (to >= point)) return 0
  if (latent === undefined) throw Error('Unsupported physical state. Missing latent heat at ' + point + ' °C.')
  return finite(latent, 'Latent heat (J/kg)', 0)
}

export function thermalChange(before: State | undefined, after: State, registry: Record<string, Material>, sourceTemperature?: number) {
  const material = Object.hasOwn(registry, after.Material) ? registry[after.Material] :
    after.kind === 'matter' ? registry.Ground : undefined
  checkTemperature(after.Material, after.kind, after.Temperature, material)
  if (before) checkTemperature(before.Material, before.kind, before.Temperature, material)

  if (after.kind === 'phenomenon') {
    const change = fireEnergy(after, material) - (before ? fireEnergy(before, material) : 0)
    return { workJ: { phenomenon: Math.max(0, change) }, heatRemovedJ: Math.max(0, -change) }
  }
  if (after.kind === 'projection') {
    const original = before?.Temperature ?? sourceTemperature
    if (original !== undefined && original !== after.Temperature)
      throw Error('Unsupported physical state. No thermal model for projections.')
    return { workJ: materializationWork('matter', before?.Mass ?? 0, after.Mass, material ?? registry.Ground) }
  }
  if (after.kind !== 'matter') {
    const original = before?.Temperature ?? sourceTemperature
    if (original !== undefined && original !== after.Temperature)
      throw Error('Unsupported physical state. No thermal model for ' + after.kind + '.')
    return {}
  }

  const oldMass = before?.Mass ?? 0
  const workJ: PhysicalWork = materializationWork('matter', oldMass, after.Mass, material)!
  let heatRemovedJ = 0

  function conditionMass(mass: number, from: number) {
    if (mass === 0 || from === after.Temperature) return
    checkTemperature(after.Material, after.kind, from, material)
    const heatCapacity = material?.SpecificHeatJPerKgK
    if (heatCapacity === undefined || !Number.isFinite(heatCapacity) || heatCapacity <= 0)
      throw Error('Unsupported physical state for ' + after.Material + '. A positive specific heat is required.')
    const delta = after.Temperature - from
    const sensible = finite(mass * Math.abs(delta) * heatCapacity, 'Sensible heat (J)', Number.MIN_VALUE)
    const latentPerKg = latentHeat(from, after.Temperature, material?.MeltingPointC, material?.FusionJPerKg) +
      latentHeat(from, after.Temperature, material?.BoilingPointC, material?.VaporizationJPerKg)
    const latent = finite(mass * latentPerKg, 'Phase change heat (J)', latentPerKg > 0 ? Number.MIN_VALUE : 0)
    const ratio = delta < 0 ? finite(material?.CoolingWorkRatio ?? thermalDefaults.CoolingWorkRatio, 'Cooling work ratio', Number.MIN_VALUE) : 1
    workJ.thermal = finite((workJ.thermal ?? 0) + sensible * ratio, 'Thermal work (J)', Number.MIN_VALUE)
    if (latent > 0)
      workJ.phaseChange = finite((workJ.phaseChange ?? 0) + latent * ratio, 'Phase change work (J)', Number.MIN_VALUE)
    if (delta < 0) heatRemovedJ = finite(heatRemovedJ + sensible + latent, 'Heat removed (J)', 0)
  }

  // Retained mass moves from its current temperature. Added mass starts at
  // the registry reference, including when the final state came from a scan.
  if (before) conditionMass(Math.min(oldMass, after.Mass), before.Temperature)
  conditionMass(Math.max(0, after.Mass - oldMass), material?.Temperature ?? 20)
  return { workJ, heatRemovedJ }
}
