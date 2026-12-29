import { beforeAll, describe, expect, it } from 'vitest'
import RAPIER from '@dimforge/rapier3d-compat'
import { compile } from '../src/language/compiler'
import { Machine } from '../src/engine/runtime'
import { add } from '../src/world/model'
import { defaultBody } from '../src/world/geometry'
import { CAST_BUDGET, FIELD_HALF, PLAYER_BOTTOM, SandboxWorld, from3, idleControls, to3, type Controls } from '../sandbox/src/game-world'

beforeAll(async () => { await RAPIER.init() })

function ticks(game: SandboxWorld, count: number, controls: Controls = idleControls) {
  for (let i = 0; i < count; i++) game.step(1 / 60, controls)
}

function cast(game: SandboxWorld, source: string) {
  const machine = game.createMachine(source)
  for (let i = 0; machine.active && i <= CAST_BUDGET + 1; i++) game.stepMachine(machine)
  expect(machine.active).toBe(false)
  return machine
}

describe('WEP 3D host', () => {
  it('settles a natural rock, maps axes, and advances only Rapier on the shared clock', () => {
    const game = new SandboxWorld()
    try {
      expect(from3(to3([3, -2, 5]))).toEqual([3, -2, 5])
      ticks(game, 60)
      const specimen = Object.values(game.world.entities).find(e => e.Name === 'Ground sample')!
      const body = game.bindings.get(specimen.Identity)!.body
      expect(game.world.time).toBeCloseTo(1, 10)
      expect(game.physicsSteps).toBe(60)
      expect(game.world.collisionContacts).toBeUndefined()
      expect(body.mass()).toBeCloseTo(specimen.Mass, 3)
      expect(specimen.Position[2]).toBeCloseTo(specimen.Geometry.dims.Radius, 2)
      expect(specimen.Velocity[2]).toBeCloseTo(0, 2)
      expect(game.player.Position[2]).toBeCloseTo(PLAYER_BOTTOM, 2)
    } finally { game.dispose() }
  })

  it('casts real detection, displacement and impulse with the same payment as native WEP', () => {
    const game = new SandboxWorld()
    try {
      ticks(game, 60)
      const specimen = Object.values(game.world.entities).find(e => e.Name === 'Ground sample')!
      const position = [...specimen.Position], initialVelocity = specimen.Velocity[0]
      const energy = game.player.Energy!.Current
      const source = 'R = Observe.Search(Name="Ground sample", Radius=10).First\nkg = Observe(R.Mass)\nModify.Move(R, Up * 1.5)\nModify.ApplyForce(R, Right * kg * 2, Duration=1)\nPrint(Observe(R.Velocity))'
      const referenceWorld = structuredClone(game.world)
      const reference = new Machine(compile(source), referenceWorld).run()
      const machine = cast(game, source)
      expect(machine.state).toBe('finished')
      expect(machine.spent).toBeCloseTo(reference.spent, 8)
      expect(energy - game.player.Energy!.Current).toBeCloseTo(machine.spent, 8)
      expect(game.world.meters![game.playerId].output).toBeCloseTo(machine.spent, 8)
      expect(machine.variables.get('R').id).toBe(specimen.Identity)
      expect(specimen.Position[2] - position[2]).toBeCloseTo(1.5, 5)
      expect(specimen.Velocity[0] - initialVelocity).toBeCloseTo(2, 5)
      expect(game.bindings.get(specimen.Identity)!.body.linvel().x).toBeCloseTo(specimen.Velocity[0], 6)
      const beforeStep = specimen.Position[0]
      const steps = game.physicsSteps
      game.step(1 / 60)
      expect(game.physicsSteps - steps).toBe(1)
      expect(specimen.Position[0] - beforeStep).toBeCloseTo(2 / 60, 3)
      expect(specimen.Velocity[0]).toBeCloseTo(2, 3)
      expect(specimen.Velocity[2]).toBeLessThan(0)
    } finally { game.dispose() }
  })

  it('rejects unsupported and physically out-of-bounds effects before payment or mutation', () => {
    const game = new SandboxWorld(false)
    try {
      const before = structuredClone(game.world)
      for (const source of [
        'Spatial.Isolate(Self)',
        'Temporal(Target=Self, Transformation="Freeze")',
        'Modify(Self.Mass, 1)',
        'Create(Fire, Temperature=10)',
        'Modify.Move(Self, Up * 300)',
        'Create(Ground, Geometry=Plane(1,1))',
        'Create(Ground, Mass=1, Velocity=Up*121)',
      ]) {
        const machine = cast(game, source)
        expect(machine.state, source).toBe('failed')
        expect(machine.result.Error, source).toMatch(/unsupported|supports|not supported|outside|cannot represent/i)
        expect(machine.spent, source).toBe(0)
        expect(game.world, source).toEqual(before)
        expect(game.bindings.size).toBe(1)
      }
      game.player.Energy!.Current = game.player.Energy!.VitalReserve
      const denied = cast(game, 'Create(Ground, Mass=2)')
      expect(denied.result.Error).toMatch(/protected reserve/i)
      expect(game.world.next).toBe(before.next)
      expect(game.bindings.size).toBe(1)
    } finally { game.dispose() }
  })

  it('reconciles created solids, exact fractional upkeep shortage and explicit release', () => {
    const game = new SandboxWorld(false)
    try {
      const machine = cast(game, 'T = Create(Ground, Mass=2, Position=(1,1,2))')
      expect(machine.state).toBe('finished')
      const id = machine.variables.get('T').id
      expect(game.world.entities[id].provenance).toEqual({ origin: 'temporary', supplier: game.playerId })
      expect(game.bindings.get(id)!.body.mass()).toBeCloseTo(2, 5)
      game.world.rules!.materials.Ground.StabilizationWPerKg = 5000
      game.player.Energy!.Replenishment = 0
      game.player.Energy!.Current = game.player.Energy!.VitalReserve + 0.02
      delete game.player.stabilizationCarry
      const before = game.physicsSteps
      game.step(1 / 60)
      expect(game.physicsSteps - before).toBe(2)
      expect(game.world.time).toBeCloseTo(1 / 60, 12)
      expect(game.world.stabilizationPaid![game.playerId]).toBeCloseTo(0.02, 9)
      expect(game.player.Energy!.Current).toBeCloseTo(game.player.Energy!.VitalReserve, 9)
      expect(game.world.entities[id]).toBeUndefined()
      expect(game.bindings.has(id)).toBe(false)
      expect(game.supplyLosses.at(-1)?.target).toBe(id)

      game.player.Energy!.Current = 200
      delete game.player.stabilizationCarry
      const release = cast(game, 'T = Create(Ground,Mass=1,Position=(1,1,2))\nModify.ReleaseStabilization(T)')
      expect(release.state).toBe('finished')
      expect(game.bindings.size).toBe(1)
      expect(game.world.entities[release.variables.get('T').id]).toBeUndefined()
    } finally { game.dispose() }
  })

  it('moves, jumps, collides with a rock, and stops at the field boundary', () => {
    const game = new SandboxWorld(false)
    try {
      const e = add(game.world, 'Rock', 'Ground', [0, 2, 0.38], undefined,
        defaultBody(game.world.rules!.materials.Ground, { Geometry: { tag: 'geometry', shape: 'Sphere', dims: { Radius: 0.35 } } }))
      game.reconcile()
      ticks(game, 30)
      const initialHeight = game.player.Position[2]
      game.step(1 / 60, { ...idleControls, jump: true })
      let apex = game.player.Position[2]
      for (let i = 0; i < 90; i++) {
        game.step(1 / 60)
        apex = Math.max(apex, game.player.Position[2])
      }
      expect(apex - initialHeight).toBeGreaterThan(1)
      expect(game.player.Position[2]).toBeCloseTo(initialHeight, 2)
      const rockStart = e.Position[1]
      ticks(game, 75, { ...idleControls, z: -1 })
      expect(game.player.Position[1]).toBeGreaterThan(1)
      expect(e.Position[1]).toBeGreaterThan(rockStart + 0.05)
      expect(Math.hypot(e.Position[0] - game.player.Position[0], e.Position[1] - game.player.Position[1])).toBeGreaterThan(0.5)
      const move = cast(game, 'Modify(Self.Position,(30,0,1))')
      expect(move.state).toBe('finished')
      ticks(game, 120, { ...idleControls, x: 1, sprint: true })
      expect(game.player.Position[0]).toBeLessThan(FIELD_HALF - 0.4)
      expect(game.player.Position[0]).toBeGreaterThan(30)
    } finally { game.dispose() }
  })

  it('slices infinite player code and respects normal withdrawal and binding', () => {
    const game = new SandboxWorld(false)
    try {
      const loop = game.createMachine('while true { x = 1 }')
      game.slice(loop)
      expect(loop.active).toBe(true)
      expect(loop.steps).toBeLessThanOrEqual(160)
      let slices = 1
      while (loop.active && slices < CAST_BUDGET) { game.slice(loop); slices++ }
      expect(loop.state).toBe('failed')
      expect(loop.steps).toBe(CAST_BUDGET + 1)
      expect(loop.reason).toMatch(/instruction budget/i)
      expect(slices).toBeGreaterThan(1)

      const unbound = game.createMachine('while true { x = 1 }')
      game.slice(unbound)
      expect(unbound.withdraw()).toBe(true)
      expect(unbound.state).toBe('interrupted')
      expect(cast(game, 'Modify.Bind(Self)').state).toBe('finished')
      const bound = game.createMachine('while true { x = 1 }')
      expect(bound.withdraw()).toBe(false)
      expect(cast(game, 'Modify.Unbind(Self)').state).toBe('finished')
      expect(bound.withdraw()).toBe(true)
    } finally { game.dispose() }
  })
})
