import { expect, it } from 'vitest'
import { compile } from '../src/language/compiler'
import { defaultSettings, validateSettings } from '../src/engine/costs'
import { estimateProgram, Machine } from '../src/engine/runtime'
import { validateWorld } from '../src/playground/storage'
import { scenario } from '../src/scenarios/library'
import { add, defaults, type Geometry, type World } from '../src/world/model'
import { defaultBody } from '../src/world/geometry'
import { structuralLoad } from '../src/world/structure'

const setup = `S=Observe.Detect(Name="Ground sample").First
T=Create(Ground,Name="Temporary",Geometry=Cube(0.01))
P=Create(Ground,Name="Permanent",Geometry=Cube(0.01),RawMaterials=[S])`
const compare = setup + '\nModify.ApplyLoad(T,85,"Tension")\nModify.ApplyLoad(P,85,"Tension")'
function run(w: World, source: string) {
  const vm = new Machine(compile(source), w).run()
  expect(vm.state, vm.reason).toBe('finished')
  return vm
}
function sample(shape = 'Cuboid', dims: Geometry['dims'] = { Length: 2, Width: 0.4, Height: 0.2 }) {
  const body = defaultBody(defaults.Ground, { Geometry: { tag: 'geometry', shape, dims } })
  return add(scenario(), 'Specimen', 'Ground', [0, 0, 0], defaults.Ground, body)
}
const material = { ...defaults.Ground, TensileStrengthPa: 1000, CompressiveStrengthPa: 2000,
  ShearStrengthPa: 500, FlexuralStrengthPa: 1500 }

it('applies the same 85 N to temporary and reconstructed cubes, with matching rehearsal and live receipts', () => {
  const w = scenario(), original = structuredClone(w)
  const preview = estimateProgram(compile(compare), w)
  expect(w).toEqual(original)
  const vm = run(w, compare)
  expect(w).toEqual(preview.world)
  expect(vm.spent).toBe(preview.spent)
  const [temporary, permanent] = vm.logs.filter(entry => entry.details?.structuralLoad).map(entry => entry.details!.structuralLoad)
  expect(temporary).toMatchObject({ forceN: 85, strengthFactor: 0.775, breakingForceN: 77.5, conditionAfter: 0 })
  expect(permanent).toMatchObject({ forceN: 85, strengthFactor: 1, breakingForceN: 100 })
  expect(permanent.conditionAfter).toBeCloseTo(1 - 0.15 * ((0.85 - 0.3) / 0.7) ** 2)
  expect(w.entities[vm.variables.get('T').id]).toBeUndefined()
  expect(w.entities[vm.variables.get('P').id].Condition).toBe(permanent.conditionAfter)
})

it('weakens progressively, resumes identically from save, and keeps exhausted permanent mass and identity', () => {
  const w = scenario(), vm = run(w, setup), p = w.entities[vm.variables.get('P').id]
  const load = 'P=Observe.Detect(Name="Permanent").First\nModify.ApplyLoad(P,85,"Tension")'
  run(w, load)
  const restored = validateWorld(JSON.parse(JSON.stringify(w)))
  run(w, load)
  run(restored, load)
  expect(w).toEqual(restored)
  expect(p.Condition).toBeLessThan(0.85)
  run(w, load)
  expect(w.entities[p.Identity]).toBe(p)
  expect(p).toMatchObject({ Condition: 0, provenance: { origin: 'reconstructed' } })
  expect(p.Mass).toBeCloseTo(0.0022, 12)
  expect(structuralLoad(p, defaults.Ground, 0, 'Tension').breakingForceN).toBe(0)
})

it('selects the material strength for each load mode and scales the break point by existing condition', () => {
  const e = sample()
  e.Condition = 0.5
  for (const [mode, strength] of Object.entries({ Tension: 1000, Compression: 2000, Shear: 500, Bending: 1500 })) {
    expect(structuralLoad(e, material, 0, mode).effectiveStrengthPa).toBe(strength / 2)
  }
  expect(structuralLoad(e, { ...material, TensileStrengthPa: 4000 }, 0, 'Tension').breakingForceN).toBeCloseTo(160)
})

it('uses the local cut, contact patch, bending depth and lever arm', () => {
  const e = sample()
  expect(structuralLoad(e, material, 0, 'Tension', 'X').breakingForceN).toBeCloseTo(80)
  expect(structuralLoad(e, material, 0, 'Tension', 'Z').breakingForceN).toBeCloseTo(800)
  expect(structuralLoad(e, material, 8, 'Shear', 'X', undefined, 0.02)).toMatchObject({ stressPa: 400, breakingForceN: 10 })
  const bent = structuralLoad(e, material, 0, 'Bending', 'X', 0.5)
  expect(bent.breakingForceN).toBeCloseTo(8)
  expect(structuralLoad(e, material, 0, 'Bending', 'X', 1).breakingForceN).toBeCloseTo(4)
  e.Geometry.dims.Height *= 2
  expect(structuralLoad(e, material, 0, 'Bending', 'X', 0.5).breakingForceN).toBeCloseTo(32)
})

it.each(['Sphere', 'Cylinder', 'Cone'])('uses a representative circular section for %s', shape => {
  const dims: Geometry['dims'] = { Radius: 0.4 }
  if (shape !== 'Sphere') dims.Height = 1
  const e = sample(shape, dims), r = shape === 'Cone' ? 0.2 : 0.4
  expect(structuralLoad(e, material, 0, 'Compression').breakingForceN).toBeCloseTo(2000 * Math.PI * r ** 2)
  expect(structuralLoad(e, material, 0, 'Bending', 'Z', 0.1).breakingForceN).toBeCloseTo(1500 * Math.PI * r ** 3 / 0.4)
})

it('honors the fatigue threshold and immediate failure exactly at capacity, including zero strength', () => {
  const e = sample('Cube', { Length: 1 })
  expect(structuralLoad(e, material, 300, 'Tension').conditionAfter).toBe(1)
  expect(structuralLoad(e, material, 650, 'Tension').conditionAfter).toBeCloseTo(0.9625)
  expect(structuralLoad(e, material, 1000, 'Tension').conditionAfter).toBe(0)
  const custom = { ...material, DamageThresholdRatio: 0.5, DamageCoefficient: 0.2 }
  expect(structuralLoad(e, custom, 750, 'Tension').conditionAfter).toBeCloseTo(0.95)
  const weak = { ...material, TensileStrengthPa: 0 }
  expect(structuralLoad(e, weak, 0, 'Tension').conditionAfter).toBe(1)
  expect(structuralLoad(e, weak, 1, 'Tension').conditionAfter).toBe(0)
})

it('retains custom registry strengths and fatigue parameters and supplies missing built-in modes for older saves', () => {
  const s = structuredClone(defaultSettings), old = s.materials.Ground
  Object.assign(old, { TensileStrengthPa: 23, DamageThresholdRatio: 0, DamageCoefficient: 0 })
  delete old.ShearStrengthPa
  const profile = validateSettings(JSON.parse(JSON.stringify(s))).materials.Ground
  const e = sample()
  expect(structuralLoad(e, profile, 1, 'Tension')).toMatchObject({ effectiveStrengthPa: 23, conditionAfter: 1 })
  expect(structuralLoad(e, profile, 1, 'Shear').effectiveStrengthPa).toBe(defaults.Ground.ShearStrengthPa)
  for (const invalid of [{ FlexuralStrengthPa: -1 }, { DamageThresholdRatio: 1 }, { DamageCoefficient: NaN }]) {
    const settings = structuredClone(s)
    Object.assign(settings.materials.Ground, invalid)
    expect(() => validateSettings(settings)).toThrow()
  }
})

it('weights temporary additions and releases them on permanent failure, preserving the original stock', () => {
  const w = scenario(), e = w.entities['ENT-004']
  const start = e.Mass
  run(w, 'S=Observe.Detect(Name="Ground sample").First\nModify(S.Mass,' + 2 * start + ')')
  expect(structuralLoad(e, defaults.Ground, 0, 'Tension').strengthFactor).toBeCloseTo(0.8875)
  run(w, 'S=Observe.Detect(Name="Ground sample").First\nModify.ApplyLoad(S,1000000,"Tension")')
  expect(e).toMatchObject({ Mass: start, Condition: 0, provenance: { origin: 'world' } })
  expect(e.provenance?.additions).toBeUndefined()
})

it('recalculates capacity after a geometry edit and clears links when fully funded temporary matter fails', () => {
  const w = scenario(), vm = run(w, setup), id = vm.variables.get('T').id
  const source = 'T=Observe.Detect(Name="Temporary").First\n'
  const reshaped = run(w, source + 'Modify.Transform(T,Cuboid(0.02,0.005,0.01))\nModify.ApplyLoad(T,10,"Tension")')
  const load = reshaped.logs.find(entry => entry.details?.structuralLoad)!.details!.structuralLoad
  expect(load).toMatchObject({ conditionAfter: 1, breakingForceN: 38.75 })
  w.links.push({ a: vm.variables.get('P').id, b: id })
  run(w, source + 'Modify.ApplyLoad(T,38.75,"Tension")')
  expect(w.entities[id]).toBeUndefined()
  expect(w.links).toEqual([])
  expect(w.entities[w.executor].Energy!.Current).toBeGreaterThan(w.entities[w.executor].Energy!.VitalReserve)
})

it('uses the saved material factor for temporary and unknown legacy stock', () => {
  const w = scenario(), vm = run(w, setup)
  const temp = w.entities[vm.variables.get('T').id], custom = { ...defaults.Ground, TemporaryStrengthFactor: 0.8 }
  expect(structuralLoad(temp, custom, 0, 'Tension').breakingForceN).toBe(80)
  const p = w.entities[vm.variables.get('P').id]
  p.provenance = { origin: 'legacy' }
  expect(structuralLoad(p, custom, 0, 'Tension').breakingForceN).toBe(80)
  run(w, 'P=Observe.Detect(Name="Permanent").First\nModify.ApplyLoad(P,100,"Tension")')
  expect(w.entities[p.Identity]).toMatchObject({ Condition: 0, provenance: { origin: 'legacy' } })
})

it('rejects invalid inputs, phases, missing coefficients, and unpaid loads before mutating the specimen', () => {
  const e = sample()
  for (const invalid of [
    () => structuralLoad(e, material, -1, 'Tension'), () => structuralLoad(e, material, Infinity, 'Tension'),
    () => structuralLoad(e, material, 1, 'Unknown'), () => structuralLoad(e, material, 1, 'Tension', 'A'),
    () => structuralLoad(e, material, 1, 'Bending', 'X', 3), () => structuralLoad(e, material, 1, 'Tension', 'X', 1),
    () => structuralLoad(e, material, 1, 'Shear', 'X', undefined, 0.2),
    () => structuralLoad(e, material, 1, 'Bending', 'X', undefined, 0.01),
    () => structuralLoad(sample('Plane', { Length: 1, Width: 1 }), material, 1, 'Tension'),
    () => structuralLoad({ ...e, Temperature: 1538 }, defaults.Iron, 1, 'Compression'),
    () => structuralLoad(e, defaults.Air, 1, 'Tension'),
    () => structuralLoad({ ...e, Material: 'Experimental' }, { ...material, ShearStrengthPa: undefined }, 1, 'Shear'),
  ]) expect(invalid).toThrow()
  const w = scenario()
  const vm = run(w, setup)
  w.entities[w.executor].Energy!.Current = w.entities[w.executor].Energy!.VitalReserve
  // Use an energy-bearing solid executor so the load is itself the first paid operation.
  const target = w.entities[vm.variables.get('T').id]
  target.Energy = structuredClone(w.entities[w.executor].Energy)
  const snapshot = structuredClone(w)
  const denied = new Machine(compile('Modify.ApplyLoad(Self,100,"Tension")'), w, target.Identity).run()
  expect(denied.reason).toMatch(/reserve|exhausted/i)
  expect(w).toEqual(snapshot)
})
