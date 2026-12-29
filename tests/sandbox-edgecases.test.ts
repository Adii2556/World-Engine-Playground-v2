import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import RAPIER from '@dimforge/rapier3d-compat'
import { CAST_BUDGET, SandboxWorld, from3, to3 } from '../sandbox/src/game-world'
import { Machine } from '../src/engine/runtime'
import { compile } from '../src/language/compiler'
import { add, type Vec } from '../src/world/model'
import { defaultBody } from '../src/world/geometry'

beforeAll(async () => { await RAPIER.init() })

const games: SandboxWorld[] = []
afterEach(() => {
  for (const game of games.splice(0)) game.dispose()
})

function sandbox(populate = false) {
  const game = new SandboxWorld(populate)
  games.push(game)
  return game
}

const findRock = 'R = Observe.Search(Name="Transaction rock").First'

function specimen(game: SandboxWorld, velocity: Vec = [0, 0, 0]) {
  const rock = add(game.world, 'Transaction rock', 'Ground', [3, 4, 5], undefined,
    defaultBody(game.world.rules!.materials.Ground, {
      Mass: 2,
      Geometry: { tag: 'geometry', shape: 'Cube', dims: { Length: 0.25 } },
    }))
  rock.Velocity = velocity
  game.reconcile()
  return rock
}

function stepUntil(game: SandboxWorld, machine: Machine, condition: () => boolean) {
  for (let i = 0; machine.active && !condition() && i <= CAST_BUDGET; i++) {
    game.stepMachine(machine)
  }
  expect(condition(), machine.reason).toBe(true)
}

function finish(game: SandboxWorld, machine: Machine) {
  stepUntil(game, machine, () => !machine.active)
  return machine
}

function cast(game: SandboxWorld, source: string) {
  return finish(game, game.createMachine(source))
}

function checkpoint(game: SandboxWorld, machine: Machine, variable: string) {
  stepUntil(game, machine, () => machine.variables.has(variable))
  expect(machine.active).toBe(true)
}

function physicalState(game: SandboxWorld) {
  return {
    bodies: game.physics.bodies.len(),
    colliders: game.physics.colliders.len(),
    bindings: [...game.bindings].map(([id, { body, collider }]) => ({
      id,
      body: body.handle,
      collider: collider.handle,
      position: from3(body.translation()),
      velocity: from3(body.linvel()),
      rotation: body.rotation(),
      mass: body.mass(),
      sleeping: body.isSleeping(),
    })),
    reverse: [...game.colliderIds],
    steps: game.physicsSteps,
  }
}

function transactionState(game: SandboxWorld) {
  return { world: structuredClone(game.world), physics: physicalState(game) }
}

function expectVector(actual: Vec, expected: Vec, digits = 6) {
  actual.forEach((value, axis) => expect(value).toBeCloseTo(expected[axis], digits))
}

describe('sandbox native transaction boundaries', () => {
  it.each([
    ['Spatial(Region=R, Transformation="Expand", Factor=2)', /not supported/i],
    ['Temporal.Decelerate(R, Rate=0.5)', /not supported/i],
    ['Create(Fire, Position=(2,2,3))', /temporary Ground|not supported/i],
    ['Create(Air, Mass=1, Position=(2,2,3))', /temporary Ground|not supported/i],
    ['Create(Ground, Mass=1, RawMaterials=[R])', /reconstruction|not supported/i],
    ['Create(B)', /temporary Ground|blueprint|not supported/i],
  ] as const)('rejects %s at its own transaction boundary', (operation, error) => {
    const game = sandbox()
    specimen(game)
    // Prepare the geometry or blueprint before the transaction under test.
    const preparation = operation === 'Create(B)' ? '\nB = Observe.Scan(R)' : ''
    const prefix = findRock + preparation
    const marker = operation === 'Create(B)' ? 'B' : 'R'
    const machine = game.createMachine(prefix + '\n' + operation)
    checkpoint(game, machine, marker)
    const before = transactionState(game)
    const spent = machine.spent
    const completed = machine.completed
    expect(spent).toBeGreaterThan(0)

    finish(game, machine)
    expect(machine.state).toBe('failed')
    expect(machine.reason).toMatch(error)
    expect(machine.spent).toBe(spent)
    expect(machine.completed).toBe(completed)
    expect(transactionState(game)).toEqual(before)
  })

  it.each([
    ['Create(Ground, Mass=0.0001, Geometry=Cube(0.1))', /mass|dimensions/i],
    ['Create(Ground, Mass=1001, Geometry=Cube(1))', /mass|dimensions/i],
    ['Create(Ground, Mass=1, Geometry=Cube(0.039))', /mass|dimensions/i],
    ['Create(Ground, Mass=1, Geometry=Cube(2.01))', /mass|dimensions/i],
    ['Create(Ground, Mass=1, Acceleration=Up)', /acceleration/i],
    ['Create(Ground, Mass=1, Geometry=Cube(0.2), Position=(2,2,0.01))', /below ground|outside/i],
    ['Create(Ground, Mass=1, Speed=36, Direction=Forward)', /velocit|speed/i],
    ['Modify(R.Position, (0,31,5))', /outside/i],
    ['Modify.Move(R, Down*6)', /below ground|outside/i],
    ['Modify.ApplyForce(R, Forward*72, Duration=1)', /velocit|speed/i],
    ['Modify.Rotate(R, 36001)', /yaw|angle/i],
  ] as const)('rejects unrepresentable body parameters in %s without paying', (operation, error) => {
    const game = sandbox()
    specimen(game)
    const machine = game.createMachine(findRock + '\n' + operation)
    checkpoint(game, machine, 'R')
    const before = transactionState(game)
    const spent = machine.spent
    const completed = machine.completed

    finish(game, machine)
    expect(machine.state).toBe('failed')
    expect(machine.reason).toMatch(error)
    expect(machine.spent).toBe(spent)
    // Geometry constructors may themselves complete before Create is rejected.
    expect(machine.completed).toBe(completed + (operation.includes('Cube(') ? 1 : 0))
    expect(transactionState(game)).toEqual(before)
  })

  it('catches a rejected move and continues with the next paid operation', () => {
    const game = sandbox()
    const rock = specimen(game)
    const source = findRock + '\ntry { Modify.Move(R, Down*10) } catch reason { Print(reason) }\nModify.Move(R, Forward*0.5)'
    const control = new Machine(compile(findRock + '\nModify.Move(R, Forward*0.5)'), structuredClone(game.world)).run()
    const machine = cast(game, source)

    expect(machine.state, machine.reason).toBe('finished')
    expect(machine.logs.some(log => log.kind === 'warning' && /outside|below ground/i.test(log.text))).toBe(true)
    expect(machine.spent).toBeCloseTo(control.spent, 10)
    expectVector(rock.Position, [3, 4.5, 5])
    expectVector(from3(game.bindings.get(rock.Identity)!.body.translation()), [3, 4.5, 5])
  })

  it.each([
    'Create(Ground, Mass=1, Position=(Pow(10,20),0,3))',
    'Create(Ground, Mass=1, Position=(0,-Pow(10,8),3))',
    'Modify(Self.Position, (65537,0,3))',
    'Modify.Move(Self, Forward*Pow(10,20))',
  ])('rejects %s outside the numeric range of streamed terrain before payment', source => {
    const game = sandbox(true)
    const before = transactionState(game)
    const archive = game.stream!.snapshotArchive()
    const machine = cast(game, source)

    expect(machine.state, machine.reason).toBe('failed')
    expect(machine.reason).toMatch(/position|terrain|range/i)
    expect(machine.spent).toBe(0)
    expect(machine.completed).toBe(0)
    expect(transactionState(game)).toEqual(before)
    expect(game.stream!.snapshotArchive()).toEqual(archive)
  })

  it('keeps the last supported streamed coordinates usable by a paid spell', () => {
    const game = sandbox(true)
    const machine = cast(game, 'T = Create(Ground, Mass=1, Position=(65536,-65536,3))')
    expect(machine.state, machine.reason).toBe('finished')
    expect(machine.spent).toBeGreaterThan(0)
    const id = machine.variables.get('T').id
    expectVector(game.world.entities[id].Position, [65536, -65536, 3])
    expectVector(from3(game.bindings.get(id)!.body.translation()), [65536, -65536, 3])
  })
})

describe('sandbox cast and physics synchronization', () => {
  it('reconciles every consecutive force and move exactly once, with native WEP fees', () => {
    const game = sandbox()
    const rock = specimen(game, [0.5, -0.25, 0.75])
    const binding = game.bindings.get(rock.Identity)!
    const initialEnergy = game.player.Energy!.Current
    const source = [
      findRock,
      'Modify.ApplyForce(R, (2,4,-2), Duration=0.5)',
      'Modify.Move(R, (0.5,-0.25,0.75))',
      'Modify.ApplyForce(R, (-3,1,2), Duration=0.5)',
      'Modify.Move(R, (-0.25,0.5,-0.25))',
      'V = Observe(R.Velocity)',
      'P = Observe(R.Position)',
    ].join('\n')
    const oracle = new Machine(compile(source), structuredClone(game.world)).run()
    expect(oracle.state, oracle.reason).toBe('finished')
    const machine = game.createMachine(source)
    const expected = [
      { position: [3, 4, 5], velocity: [1, 0.75, 0.25] },
      { position: [3.5, 3.75, 5.75], velocity: [1, 0.75, 0.25] },
      { position: [3.5, 3.75, 5.75], velocity: [0.25, 1, 0.75] },
      { position: [3.25, 4.25, 5.5], velocity: [0.25, 1, 0.75] },
    ] as const
    for (const [index, state] of expected.entries()) {
      stepUntil(game, machine, () => machine.completed === index + 2)
      expect(game.bindings.get(rock.Identity)).toBe(binding)
      expectVector(rock.Position, [...state.position])
      expectVector(rock.Velocity, [...state.velocity])
      expectVector(from3(binding.body.translation()), [...state.position])
      expectVector(from3(binding.body.linvel()), [...state.velocity])
      // A no-change reconciliation must not replay an already committed delta.
      const before = physicalState(game)
      game.reconcile()
      game.reconcile()
      expect(physicalState(game)).toEqual(before)
    }
    finish(game, machine)
    expect(machine.state, machine.reason).toBe('finished')
    expect(machine.spent).toBeCloseTo(oracle.spent, 10)
    expect(initialEnergy - game.player.Energy!.Current).toBeCloseTo(machine.spent, 10)
    expect(game.world.meters![game.playerId].output).toBeCloseTo(machine.spent, 10)
    expect(machine.variables.get('V')).toEqual(oracle.variables.get('V'))
    expect(machine.variables.get('P')).toEqual(oracle.variables.get('P'))
    expect(game.physicsSteps).toBe(0)
  })

  it('observes gravity and uses the latest motion state after a mid-cast world tick', () => {
    const game = sandbox()
    const rock = specimen(game, [1, -2, 0.5])
    const body = game.bindings.get(rock.Identity)!.body
    const machine = game.createMachine([
      findRock,
      'Before = Observe(R.Position)',
      'After = Observe(R.Position)',
      'Velocity = Observe(R.Velocity)',
      'Modify.ApplyForce(R, Forward*4, Duration=0.5)',
      'Modify.Move(R, Up*0.5)',
      'Final = Observe(R.Position)',
    ].join('\n'))
    checkpoint(game, machine, 'Before')
    expectVector(machine.variables.get('Before').v, [3, 4, 5])
    for (let i = 0; i < 6; i++) game.step(1 / 60)
    const position = from3(body.translation())
    const velocity = from3(body.linvel())
    expect(position[0]).toBeGreaterThan(3.05)
    expect(position[1]).toBeLessThan(3.9)
    expect(velocity[2]).toBeLessThan(-0.4)
    expect(game.world.time).toBeCloseTo(0.1, 12)

    finish(game, machine)
    expect(machine.state, machine.reason).toBe('finished')
    expectVector(machine.variables.get('After').v, position)
    expectVector(machine.variables.get('Velocity').v, velocity)
    expectVector(rock.Velocity, [velocity[0], velocity[1] + 1, velocity[2]])
    expectVector(from3(body.linvel()), rock.Velocity)
    expectVector(machine.variables.get('Final').v, [position[0], position[1], position[2] + 0.5])
    expectVector(from3(body.translation()), rock.Position)
    expect(game.physicsSteps).toBe(6)
  })

  it('reads host-side Rapier changes before resuming a suspended native operation', () => {
    const game = sandbox()
    const rock = specimen(game)
    const body = game.bindings.get(rock.Identity)!.body
    const machine = game.createMachine([
      findRock,
      'P = Observe(R.Position)',
      'V = Observe(R.Velocity)',
      'Modify.ApplyForce(R, Right*2, Duration=1)',
      'Modify.Move(R, Forward*0.5)',
    ].join('\n'))
    checkpoint(game, machine, 'R')
    // The host owns physical state and may update it between instructions.
    body.setTranslation(to3([4, -2, 6]), true)
    body.setLinvel(to3([2, -1, 0.5]), true)

    finish(game, machine)
    expect(machine.state, machine.reason).toBe('finished')
    expect({
      observedPosition: machine.variables.get('P').v,
      observedVelocity: machine.variables.get('V').v,
      wepPosition: rock.Position,
      wepVelocity: rock.Velocity,
      rapierPosition: from3(body.translation()),
      rapierVelocity: from3(body.linvel()),
    }).toEqual({
      observedPosition: [4, -2, 6],
      observedVelocity: [2, -1, 0.5],
      wepPosition: [4, -1.5, 6],
      wepVelocity: [3, -1, 0.5],
      rapierPosition: [4, -1.5, 6],
      rapierVelocity: [3, -1, 0.5],
    })
  })

  it.each(['reserve', 'output'] as const)('preserves a prior paid move when a later force exceeds the %s', limit => {
    const game = sandbox()
    const rock = specimen(game, [0.5, -0.25, 0.75])
    const prefix = findRock + '\nModify.Move(R, Forward*0.5)'
    const oracle = new Machine(compile(prefix), structuredClone(game.world)).run()
    expect(oracle.state, oracle.reason).toBe('finished')
    const energy = game.player.Energy!
    if (limit === 'reserve') energy.Current = energy.VitalReserve + oracle.spent + 0.001
    else energy.Output = oracle.spent + 0.001
    const machine = game.createMachine(prefix + '\ntry { Modify.ApplyForce(R, Up*20, Duration=1) } catch reason { Print(reason) }\nModify.Move(R, Right*1)')
    stepUntil(game, machine, () => machine.completed === 2)
    expectVector(rock.Position, [3, 4.5, 5])
    const before = transactionState(game)
    const paid = machine.spent
    expect(paid).toBeCloseTo(oracle.spent, 10)

    finish(game, machine)
    expect(machine.state).toBe('failed')
    expect(machine.result.Status).toBe('Partial')
    expect(machine.reason).toMatch(limit === 'reserve' ? /protected reserve/i : /output limit/i)
    expect(machine.spent).toBe(paid)
    expect(machine.completed).toBe(2)
    expect(transactionState(game)).toEqual(before)
  })
})

describe('sandbox body and supply lifetime boundaries', () => {
  it('removes only the released or destroyed handle and stops exactly its share of upkeep', () => {
    const game = sandbox()
    game.player.Energy!.Replenishment = 0
    game.world.rules!.materials.Ground.StabilizationWPerKg = 5000
    const created = cast(game, [
      'A = Create(Ground, Mass=1, Name="First supply", Position=(3,3,6))',
      'B = Create(Ground, Mass=2, Name="Second supply", Position=(-3,3,6))',
    ].join('\n'))
    expect(created.state, created.reason).toBe('finished')
    const a = created.variables.get('A').id as string
    const b = created.variables.get('B').id as string
    const aBinding = game.bindings.get(a)!
    const bBinding = game.bindings.get(b)!
    const bodyCount = game.physics.bodies.len()
    const colliderCount = game.physics.colliders.len()
    const paid = () => game.world.stabilizationPaid?.[game.playerId] ?? 0

    game.step(0.125)
    expect(paid()).toBeCloseTo(0.375, 10)

    const stale = game.createMachine('R = Observe.Search(Name="First supply").First\nModify.Move(R, Up)')
    checkpoint(game, stale, 'R')
    const bound = cast(game, 'Modify.Bind(Self)')
    expect(bound.state, bound.reason).toBe('finished')
    const release = game.createMachine('R = Observe.Search(Name="First supply").First\nModify.ReleaseStabilization(R)')
    checkpoint(game, release, 'R')
    const beforeBoundRelease = transactionState(game)
    const beforeFee = release.spent
    finish(game, release)
    expect(release.state).toBe('failed')
    expect(release.reason).toMatch(/binding/i)
    expect(release.spent).toBe(beforeFee)
    expect(transactionState(game)).toEqual(beforeBoundRelease)

    const unbound = cast(game, 'Modify.Unbind(Self)\nR = Observe.Search(Name="First supply").First\nModify.ReleaseStabilization(R)')
    expect(unbound.state, unbound.reason).toBe('finished')
    expect(game.world.entities[a]).toBeUndefined()
    expect(game.bindings.has(a)).toBe(false)
    expect(game.colliderIds.has(aBinding.collider.handle)).toBe(false)
    expect(aBinding.body.isValid()).toBe(false)
    expect(aBinding.collider.isValid()).toBe(false)
    expect(game.physics.bodies.len()).toBe(bodyCount - 1)
    expect(game.physics.colliders.len()).toBe(colliderCount - 1)
    expect(game.bindings.get(b)).toBe(bBinding)
    expect(bBinding.body.isValid()).toBe(true)

    const beforeStale = transactionState(game)
    const staleFee = stale.spent
    finish(game, stale)
    expect(stale.state).toBe('failed')
    expect(stale.reason).toMatch(/no longer exists/i)
    expect(stale.spent).toBe(staleFee)
    expect(transactionState(game)).toEqual(beforeStale)

    const beforeRemaining = game.player.Energy!.Current
    game.step(0.125)
    expect(paid()).toBeCloseTo(0.625, 10)
    expect(beforeRemaining - game.player.Energy!.Current).toBeCloseTo(0.25, 10)

    const destroy = cast(game, 'R = Observe.Search(Name="Second supply").First\nDestroy(R)')
    expect(destroy.state, destroy.reason).toBe('finished')
    expect(game.world.entities[b]).toBeUndefined()
    expect(game.bindings.has(b)).toBe(false)
    expect(game.colliderIds.has(bBinding.collider.handle)).toBe(false)
    expect(bBinding.body.isValid()).toBe(false)
    expect(bBinding.collider.isValid()).toBe(false)
    expect(game.physics.bodies.len()).toBe(bodyCount - 2)
    expect(game.physics.colliders.len()).toBe(colliderCount - 2)
    const beforeIdle = game.player.Energy!.Current
    game.step(0.125)
    expect(paid()).toBeCloseTo(0.625, 10)
    expect(game.player.Energy!.Current).toBe(beforeIdle)
  })
})
