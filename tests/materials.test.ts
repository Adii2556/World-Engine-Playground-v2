import { describe, expect, it } from 'vitest'
import { defaultSettings, validateSettings } from '../src/engine/costs'
import { Machine } from '../src/engine/runtime'
import { materials } from '../src/language/catalog'
import { compile } from '../src/language/compiler'
import { scenario } from '../src/scenarios/library'
import { add, defaults } from '../src/world/model'
import { joulesToME, meToJoules } from '../src/world/units'

describe('physical energy units', () => {
  it('converts at 5,000 J per ME and accounts for supply efficiency once', () => {
    expect(joulesToME(5_000)).toBe(1)
    expect(joulesToME(50_000)).toBe(10)
    expect(meToJoules(10)).toBe(50_000)
    expect(joulesToME(5_000, 0.25)).toBe(4)
    expect(joulesToME(0, 0.25)).toBe(0)
    expect(meToJoules(0)).toBe(0)
  })

  it('rejects invalid energy, efficiency and unrepresentable results', () => {
    for (const value of [-1, NaN, -Infinity, Infinity]) {
      expect(() => meToJoules(value)).toThrow()
      expect(() => joulesToME(value)).toThrow()
    }
    for (const efficiency of [0, -0.5, 1.1, Infinity, NaN])
      expect(() => joulesToME(10, efficiency)).toThrow()
    expect(() => meToJoules(Number.MAX_VALUE)).toThrow()
    expect(() => joulesToME(Number.MAX_VALUE, Number.MIN_VALUE)).toThrow()
    expect(() => joulesToME(Number.MIN_VALUE)).toThrow()
  })
})

describe('material registry', () => {
  it('creates each fundamental material directly', () => {
    expect(materials).toEqual(['Water', 'Fire', 'Ground', 'Air', 'Energy'])
    const vm = new Machine(compile(materials.map(m => 'Create(' + m + ')').join('\n')), scenario()).run()
    expect(vm.state, vm.reason).toBe('finished')
  })

  it.each(['Wood', 'Iron'])('requires discovery before a spell can create %s by name', name => {
    const world = scenario()
    add(world, 'Sample', name, [0, 0, 0])
    const run = (source: string) => new Machine(compile(source), world).run()
    const create = 'X=Create(Observe.Material("' + name + '"))'

    expect(() => compile('Create(' + name + ')')).toThrow('Unknown name')
    expect(run(create).reason).toContain('Undiscovered')
    const cast = run('Observe.Identify(Observe.Detect(Name="Sample").First)\n' + create)
    expect(cast.state, cast.reason).toBe('finished')
    expect(world.entities[cast.variables.get('X').id]).toMatchObject({
      Material: name, Density: defaults[name].Density, kind: 'matter',
    })
    expect(scenario().discoveries ?? []).not.toContain(name)
  })

  it('upgrades v2 material records once and retains custom definitions, zeroes and pricing', () => {
    const old = structuredClone(defaultSettings)
    Reflect.deleteProperty(old, 'materialRegistryVersion')
    const custom = { kind: 'matter', Temperature: -10, Density: 333, Mass: 0, shape: 'Cone' }
    old.materials = {
      ...Object.fromEntries(materials.map(name => {
        const { kind, Temperature, Density, Mass, shape } = defaults[name]
        return [name, { kind, Temperature, Density, Mass, shape }]
      })),
      Wood: { ...custom, SpecificHeatJPerKgK: 2345, StabilizationWPerKg: 0 },
      Clay: custom,
    }
    old.materials.Water.Temperature = 73
    old.materials.Fire.kind = 'energy'
    old.cost.magnitude = 0

    const migrated = validateSettings(old)
    expect(migrated.materialRegistryVersion).toBe(2)
    expect(migrated.materials.Wood).toMatchObject({
      ...custom, SpecificHeatJPerKgK: 2345, StabilizationWPerKg: 0, State: 'solid',
    })
    expect(migrated.materials.Iron).toEqual(defaults.Iron)
    expect(migrated.materials.Iron).not.toBe(defaults.Iron)
    expect(migrated.materials.Water).toMatchObject({ Temperature: 73, BoilingPointC: 100 })
    expect(migrated.materials.Fire.PhenomenonJPerM2).toBeUndefined()
    expect(migrated.materials.Clay).toEqual(custom)
    expect(migrated.materials.Basalt).toBeUndefined()
    expect(migrated.cost.magnitude).toBe(0)

    const world = scenario()
    world.rules = migrated
    expect(add(world, 'Clay sample', 'Clay', [0, 0, 0])).toMatchObject({
      Material: 'Clay', Mass: 0, Density: 333, Temperature: -10, Geometry: { shape: 'Cone' },
    })

    delete migrated.materials.Wood.ConductivityWPerMK
    delete migrated.materials.Iron
    const roundTrip = validateSettings(JSON.parse(JSON.stringify(migrated)))
    expect(roundTrip).toEqual(migrated)
  })

  it('verifies material units, ordered transitions, strength bounds and required built-ins', () => {
    for (const override of [
      { SpecificHeatJPerKgK: -1 }, { CompressiveStrengthPa: Infinity }, { MaterializationJPerKg: NaN },
      { TemporaryStrengthFactor: 0.81 }, { MeltingPointC: -300 }, { BoilingPointC: 0 }, { State: 'unknown' },
    ]) {
      const settings = structuredClone(defaultSettings)
      Object.assign(settings.materials.Water, override)
      expect(() => validateSettings(settings)).toThrow()
    }
    const settings = structuredClone(defaultSettings)
    delete settings.materials.Air
    expect(() => validateSettings(settings)).toThrow('Missing built-in material Air')
  })
})
