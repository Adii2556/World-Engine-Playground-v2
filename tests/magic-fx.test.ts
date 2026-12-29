import * as THREE from 'three'
import RAPIER from '@dimforge/rapier3d-compat'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { SandboxWorld } from '../sandbox/src/game-world'
import { MagicFx, MAGIC_FX_CAPACITY, type MagicFxKind, type MagicFxPosition } from '../sandbox/src/magic-fx'

describe('MagicFx', () => {
  let scene: THREE.Scene
  let fx: MagicFx
  let mesh: THREE.InstancedMesh<THREE.OctahedronGeometry, THREE.MeshBasicMaterial>
  const origin = { x: 17, y: 3, z: -42 }
  const matrix = new THREE.Matrix4()
  const firstPosition = () => new THREE.Vector3().setFromMatrixPosition(mesh.getMatrixAt(0, matrix))

  beforeEach(() => {
    scene = new THREE.Scene()
    fx = new MagicFx(scene)
    mesh = scene.children[0] as typeof mesh
  })

  afterEach(() => fx.dispose())

  it('starts empty and emits only when explicitly given a position', () => {
    expect(scene.children).toEqual([mesh])
    expect(mesh.isInstancedMesh).toBe(true)
    expect(mesh.visible).toBe(false)
    fx.update(0.25)
    expect(fx.activeCount).toBe(0)

    const position = { ...origin }
    const emitted = fx.emit('create', position)
    expect(emitted).toBeGreaterThan(0)
    expect(fx.activeCount).toBe(emitted)
    expect(mesh.count).toBe(emitted)
    expect(mesh.visible).toBe(true)
    const start = firstPosition()
    expect(start.distanceTo(new THREE.Vector3(origin.x, origin.y, origin.z))).toBeLessThan(0.6)

    position.x = -500
    mesh.getMatrixAt(0, matrix)
    const initialSize = matrix.elements[0]
    fx.update(0.1)
    expect(firstPosition().y).toBeGreaterThan(start.y)
    expect(firstPosition().distanceTo(start)).toBeLessThan(0.3)
    expect(matrix.elements[0]).toBeLessThan(initialSize)
    fx.update(1)
    expect(fx.activeCount).toBe(0)
    expect(mesh.count).toBe(0)
    expect(mesh.visible).toBe(false)
  })

  it('gives all four event kinds distinct colors and short lifetimes', () => {
    const kinds: MagicFxKind[] = ['cast', 'create', 'release', 'impact']
    const colors = new Set<number>()
    for (const kind of kinds) {
      expect(fx.emit(kind, origin)).toBeGreaterThan(0)
      const color = new THREE.Color()
      mesh.getColorAt(0, color)
      colors.add(color.getHex())
      fx.update(0.01)
      expect(fx.activeCount).toBeGreaterThan(0)
      fx.update(0.8)
      expect(fx.activeCount).toBe(0)
    }
    expect(colors.size).toBe(kinds.length)
  })

  it('compacts expired slots without losing a longer-lived burst or its color', () => {
    const impacts = fx.emit('impact', origin)
    const creation = { x: -25, y: 6, z: 60 }
    const created = fx.emit('create', creation)
    const createColor = new THREE.Color()
    mesh.getColorAt(impacts, createColor)

    fx.update(0.4)
    expect(fx.activeCount).toBe(created)
    for (let i = 0; i < created; i++) {
      mesh.getMatrixAt(i, matrix)
      const position = new THREE.Vector3().setFromMatrixPosition(matrix)
      expect(position.distanceTo(new THREE.Vector3(creation.x, creation.y, creation.z))).toBeLessThan(1.5)
      const color = new THREE.Color()
      mesh.getColorAt(i, color)
      expect(color.equals(createColor)).toBe(true)
    }
    fx.update(0.5)
    expect(fx.activeCount).toBe(0)
  })

  it('saturates gracefully and reuses the original allocations across bursts', () => {
    const transforms = mesh.instanceMatrix.array
    const colors = mesh.instanceColor!.array
    expect(mesh.instanceMatrix.count).toBe(MAGIC_FX_CAPACITY)
    expect(mesh.instanceColor!.count).toBe(MAGIC_FX_CAPACITY)

    for (let cycle = 0; cycle < 5; cycle++) {
      let admitted = 0
      for (let i = 0; i < 100; i++) admitted += fx.emit('create', origin)
      expect(admitted).toBe(MAGIC_FX_CAPACITY)
      expect(fx.activeCount).toBe(MAGIC_FX_CAPACITY)
      const saturated = new THREE.Matrix4()
      mesh.getMatrixAt(0, saturated)
      expect(fx.emit('impact', { x: 1, y: 2, z: 3 })).toBe(0)
      mesh.getMatrixAt(0, matrix)
      expect(matrix.equals(saturated)).toBe(true)
      fx.update(0.9)
      expect(fx.activeCount).toBe(0)
      expect(scene.children).toEqual([mesh])
      expect(mesh.instanceMatrix.array).toBe(transforms)
      expect(mesh.instanceColor!.array).toBe(colors)
    }
  })

  it('ignores invalid input and handles large positive time steps', () => {
    expect(fx.emit('cast', { x: NaN, y: 0, z: 0 })).toBe(0)
    expect(fx.emit('cast', { x: 0, y: Infinity, z: 0 })).toBe(0)
    expect(fx.emit('cast', { x: 0, y: 0, z: 1e100 })).toBe(0)
    const emitted = fx.emit('cast', origin)
    const initial = new THREE.Matrix4()
    mesh.getMatrixAt(0, initial)
    for (const dt of [0, -1, NaN, Infinity]) fx.update(dt)
    expect(fx.activeCount).toBe(emitted)
    mesh.getMatrixAt(0, matrix)
    expect(matrix.equals(initial)).toBe(true)
    fx.update(100)
    expect(fx.activeCount).toBe(0)
  })

  it('removes its own mesh and disposes its GPU resources once', () => {
    const unrelated = new THREE.Object3D()
    scene.add(unrelated)
    const instanceDispose = vi.fn()
    const geometryDispose = vi.fn()
    const materialDispose = vi.fn()
    mesh.addEventListener('dispose', instanceDispose)
    mesh.geometry.addEventListener('dispose', geometryDispose)
    mesh.material.addEventListener('dispose', materialDispose)
    fx.emit('release', origin)

    fx.dispose()
    fx.dispose()
    expect(scene.children).toEqual([unrelated])
    expect(instanceDispose).toHaveBeenCalledTimes(1)
    expect(geometryDispose).toHaveBeenCalledTimes(1)
    expect(materialDispose).toHaveBeenCalledTimes(1)
    expect(fx.activeCount).toBe(0)
    expect(fx.emit('release', origin)).toBe(0)
    fx.update(0.1)
    expect(scene.children).toEqual([unrelated])
  })
})

describe('sandbox magic event integration', () => {
  beforeAll(async () => { await RAPIER.init() })

  function cast(game: SandboxWorld, source: string) {
    const machine = game.createMachine(source)
    while (machine.active) game.stepMachine(machine)
    return machine
  }

  function events(game: SandboxWorld) {
    const events: { kind: MagicFxKind; position: MagicFxPosition }[] = []
    game.drainMagicFx((kind, position) => events.push({ kind, position }))
    return events
  }

  it('captures creation, movement and release in commit order even within one cast', () => {
    const game = new SandboxWorld(false)
    try {
      const denied = cast(game, 'Create(Ground, Mass=2, Position=(2,3,100))')
      expect(denied.state).toBe('failed')
      expect(denied.spent).toBe(0)
      expect(events(game)).toEqual([])

      const machine = cast(game, 'T = Create(Ground, Mass=2, Position=(2,3,2))\nModify.Move(T, (1,0,0))\nModify.ReleaseStabilization(T)')
      expect(machine.state).toBe('finished')
      expect(game.world.entities[machine.variables.get('T').id]).toBeUndefined()
      expect(events(game)).toEqual([
        { kind: 'create', position: { x: 2, y: 2, z: -3 } },
        { kind: 'cast', position: { x: 3, y: 2, z: -3 } },
        { kind: 'release', position: { x: 3, y: 2, z: -3 } },
      ])
      expect(events(game)).toEqual([])
    } finally { game.dispose() }
  })

  it('captures stabilization shortage at the last physical position', () => {
    const game = new SandboxWorld(false)
    try {
      const machine = cast(game, 'T = Create(Ground, Mass=2, Position=(2,3,2))')
      expect(machine.state).toBe('finished')
      expect(events(game)).toHaveLength(1)
      const id = machine.variables.get('T').id
      const position = game.bindings.get(id)!.body.translation()
      game.player.Energy!.Current = game.player.Energy!.VitalReserve
      game.player.Energy!.Replenishment = 0
      delete game.player.stabilizationCarry
      game.step(1 / 60)
      expect(game.world.entities[id]).toBeUndefined()
      expect(events(game).filter(e => e.kind === 'release')).toEqual([{ kind: 'release', position }])
    } finally { game.dispose() }
  })

  it('limits undrained host events without affecting committed operations', () => {
    const game = new SandboxWorld(false)
    try {
      const machine = cast(game, ['T = Create(Ground, Mass=2, Position=(2,3,2))',
        ...Array.from({ length: 40 }, () => 'Modify.Move(T, (0.01,0,0))')].join('\n'))
      expect(machine.state).toBe('finished')
      expect(machine.completed).toBe(41)
      expect(events(game)).toHaveLength(32)
      expect(game.world.entities[machine.variables.get('T').id].Position[0]).toBeCloseTo(2.4, 4)
      expect(cast(game, 'T = Observe.Search(Radius=10, Name="Ground").First\nModify.ReleaseStabilization(T)').state).toBe('finished')
      expect(events(game).map(e => e.kind)).toEqual(['release'])
    } finally { game.dispose() }
  })

  it('emits impacts at solver contact points and does not repeat resting contacts', () => {
    const game = new SandboxWorld(false)
    try {
      const machine = cast(game, 'T = Create(Ground, Mass=2, Position=(2,3,2))')
      expect(machine.state).toBe('finished')
      events(game)
      const impacts = []
      for (let i = 0; i < 120; i++) {
        game.step(1 / 60)
        impacts.push(...events(game).filter(e => e.kind === 'impact' && Math.abs(e.position.x - 2) < 0.3))
      }
      expect(impacts.length).toBeGreaterThan(0)
      expect(impacts[0].position.y).toBeCloseTo(0, 1)
      expect(impacts[0].position.z).toBeCloseTo(-3, 1)
      for (let i = 0; i < 60; i++) {
        game.step(1 / 60)
        expect(events(game).filter(e => e.kind === 'impact')).toEqual([])
      }
    } finally { game.dispose() }
  })
})
