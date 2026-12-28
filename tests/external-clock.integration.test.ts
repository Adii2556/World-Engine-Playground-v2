import { expect, it } from 'vitest'
import { Machine } from '../src/engine/runtime'
import { compile } from '../src/language/compiler'
import { scenario } from '../src/scenarios/library'
import { advance } from '../src/world/simulation'
import { defaultSettings } from '../src/engine/costs'

it('delegates movement once while WEP retains world-clock upkeep', () => {
    const world = scenario()
    const vm = new Machine(compile('X=Create(Water,Velocity=Right*3)'), world).run()
    expect(vm.state, vm.reason).toBe('finished')
    const entity = world.entities[vm.variables.get('X').id]
    const payer = world.entities[world.executor].Energy!
    payer.Replenishment = 0
    const initial = payer.Current
    const startX = entity.Position[0]
    const slices: number[] = []
    advance(world, 3, undefined, undefined, { step: elapsed => { slices.push(elapsed); entity.Position[0] += entity.Velocity[0] * elapsed } })
    expect(slices.reduce((a, b) => a + b, 0)).toBeCloseTo(3)
    expect(entity.Position[0]).toBeCloseTo(startX + 9)
    expect(world.time).toBeCloseTo(3)
    expect(world.stabilizationPaid?.[world.executor]).toBeCloseTo(0.003)
    expect(payer.Current).toBeCloseTo(initial - 0.003, 10)

})

it('reports supply loss between external-step intervals', () => {
    const world = scenario()
    world.rules = structuredClone(defaultSettings)
    world.rules.materials.Water.StabilizationWPerKg = 5000
    const vm = new Machine(compile('A=Create(Water)\nB=Create(Water)'), world).run()
    expect(vm.state, vm.reason).toBe('finished')
    const payer = world.entities[world.executor].Energy!
    payer.Replenishment = 0
    payer.Current = 5.6
    const steps: number[] = []
    const callbacks: string[] = []
    const losses = advance(world, 0.75, undefined, undefined, { step: elapsed => steps.push(elapsed), onSupplyLoss: loss => callbacks.push(loss.target) })
    expect(losses.length).toBeGreaterThan(0)
    expect(callbacks).toEqual(losses.map(loss => loss.target))
    expect(steps.reduce((a, b) => a + b, 0)).toBeCloseTo(0.75)
    expect(world.time).toBeCloseTo(0.75)

})