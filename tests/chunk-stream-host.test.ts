import { beforeAll, expect, it, vi } from 'vitest'
import RAPIER from '@dimforge/rapier3d-compat'
import * as THREE from 'three'
import { GameScene } from '../sandbox/src/game-scene'
import { SandboxWorld, MAX_ENTITIES, PLAYER_BOTTOM, idleControls } from '../sandbox/src/game-world'
import { CHUNK_SIZE, ROCKS_PER_CHUNK, chunkAt } from '../sandbox/src/chunk-stream'

vi.mock('three', async importOriginal => {
  const three = await importOriginal<typeof import('three')>()
  return {
    ...three,
    WebGLRenderer: class {
      readonly shadowMap = { enabled: false, type: 0 }
      readonly domElement = { setAttribute() {}, remove() {} }
      readonly capabilities = { getMaxAnisotropy: () => 1 }
      setPixelRatio() {}
      setSize() {}
      dispose() {}
    },
    TextureLoader: class { load() { return new three.Texture() } },
  }
})

beforeAll(async () => { await RAPIER.init() })

function cast(game: SandboxWorld, source: string) {
  const machine = game.createMachine(source)
  while (machine.active) game.stepMachine(machine)
  expect(machine.state, machine.reason).toBe('finished')
  return machine
}

function movePlayer(game: SandboxWorld, x: number, z = 0) {
  game.playerBody.setTranslation({ x, y: PLAYER_BOTTOM + 0.03, z }, true)
  game.streamAround()
}

function expectRegistries(game: SandboxWorld) {
  expect(game.bindings.size).toBe(Object.keys(game.world.entities).length)
  expect(game.bindings.size).toBeLessThanOrEqual(MAX_ENTITIES)
  expect(game.physics.bodies.len()).toBe(game.bindings.size)
  expect(game.colliderIds.size).toBe(game.bindings.size)
  expect(game.physics.colliders.len()).toBe(game.bindings.size + game.stream!.loadedChunks.size)
  for (const [id, binding] of game.bindings) expect(game.colliderIds.get(binding.collider.handle)).toBe(id)
}

it('walks through positive and negative chunks on Rapier alone and revisits the same moved identity', () => {
  const game = new SandboxWorld()
  try {
    const initial = game.stream!.identityForSlot('0,0:0')!
    expect(game.bindings.size).toBe(1 + 9 * ROCKS_PER_CHUNK)
    expect(Object.values(game.world.entities).filter(e => e.Name === 'Ground sample').map(e => e.Identity)).toEqual([initial])
    cast(game, `R=Observe.Search(Identity="${initial}",Radius=10).First\nModify.Move(R, Right)\nModify(R.Name,"Moved sample")`)
    const start = game.world.entities[initial].Position[0]
    const tick = (count: number, x: number) => {
      for (let i = 0; i < count; i++) {
        game.step(1 / 60, { ...idleControls, sprint: true, x })
        if (i % 120 === 0) expectRegistries(game)
      }
    }
    tick(930, 1)
    expect(game.player.Position[0]).toBeGreaterThan(2 * CHUNK_SIZE)
    expect(game.player.Position[2]).toBeCloseTo(PLAYER_BOTTOM, 1)
    expect(game.stream!.loadedChunks.size).toBe(9)
    expect(game.world.entities[initial]).toBeUndefined()
    tick(930, -1)
    expect(Math.abs(game.player.Position[0])).toBeLessThan(CHUNK_SIZE)
    expect(game.world.entities[initial]).toMatchObject({ Identity: initial, Name: 'Moved sample' })
    expect(game.world.entities[initial].Position[0]).toBeCloseTo(start, 2)
    tick(700, -1)
    expect(game.player.Position[0]).toBeLessThan(-2 * CHUNK_SIZE)
    expect(game.player.Position[2]).toBeCloseTo(PLAYER_BOTTOM, 1)
    expect(game.stream!.loadedChunks.has(`${chunkAt(game.player.Position).x},0`)).toBe(true)
    expect(game.physicsSteps).toBe(2560)
    expect(game.world.time).toBeCloseTo(2560 / 60, 10)
    expectRegistries(game)
  } finally { game.dispose() }
}, 20_000)

it('reconciles live machine references, supplied creations, and tombstones without extra bodies', () => {
  const game = new SandboxWorld()
  try {
    const id = game.stream!.identityForSlot('0,0:0')!
    const machine = game.createMachine(`R=Observe.Search(Identity="${id}",Radius=10).First\nwhile true { n=1 }`)
    while (machine.active && !machine.variables.has('R')) game.stepMachine(machine)
    expect(machine.active).toBe(true)
    const temporary = cast(game, 'T=Create(Ground, Mass=1, Name="Travelling supply", Position=(0,4,2))').variables.get('T').id
    game.player.Energy!.Replenishment = 0
    movePlayer(game, 200)
    expect(game.bindings.has(id)).toBe(true)
    expect(game.bindings.has(temporary)).toBe(true)
    expect(game.stream!.loadedChunks.has('0,0')).toBe(true)
    const balance = game.player.Energy!.Current
    game.step(1 / 60)
    expect(game.player.Energy!.Current).toBeLessThan(balance)
    machine.withdraw()
    game.step(1 / 60)
    expect(game.bindings.has(id)).toBe(false)
    cast(game, `T=Observe.Search(Identity="${temporary}").First\nModify.ReleaseStabilization(T)`)
    expect(game.world.entities[temporary]).toBeUndefined()
    expect(game.bindings.has(temporary)).toBe(false)
    expect(game.stream!.loadedChunks.has('0,0')).toBe(false)

    movePlayer(game, 0)
    expect(game.bindings.has(id)).toBe(true)
    cast(game, `R=Observe.Search(Identity="${id}",Radius=10).First\nDestroy(R)`)
    movePlayer(game, 200)
    movePlayer(game, 0)
    expect(game.stream!.identityForSlot('0,0:0')).toBe(id)
    expect(game.world.entities[id]).toBeUndefined()
    expect(game.bindings.has(id)).toBe(false)
    const energy = game.player.Energy!.Current
    const rejected = game.createMachine('Observe.Detect(Radius=1000)')
    while (rejected.active) game.stepMachine(rejected)
    expect(rejected.reason).toContain('Detection radius')
    expect(rejected.spent).toBe(0)
    expect(game.player.Energy!.Current).toBe(energy)
    expectRegistries(game)
  } finally { game.dispose() }
})

it('validates persisted archive identities before creating physical objects', () => {
  const game = new SandboxWorld()
  try {
    movePlayer(game, 200)
    const snapshot = game.snapshot()
    const invalid = structuredClone(snapshot)
    invalid.archive.dormant.push(structuredClone(invalid.world.entities[game.playerId]))
    expect(() => new SandboxWorld(true, invalid)).toThrow(/archived entity/)
    const duplicate = structuredClone(snapshot)
    duplicate.archive.slotIds[1][1] = duplicate.archive.slotIds[0][1]
    expect(() => new SandboxWorld(true, duplicate)).toThrow(/duplicate chunk slot/)
    const badPosition = structuredClone(snapshot)
    badPosition.world.entities[game.playerId].Position = [1e20, 0, 1]
    expect(() => new SandboxWorld(true, badPosition)).toThrow(/saved position/)
    const badArchived = structuredClone(snapshot)
    const archived = badArchived.archive.procedural![0][1]
    archived.Position = [1e20, 0, 1]
    expect(() => new SandboxWorld(true, badArchived)).toThrow(/numeric range|saved position/)
    const loaded = new SandboxWorld(true, snapshot)
    try {
      expect(loaded.world.next).toBe(snapshot.world.next)
      movePlayer(loaded, 0)
      const id = loaded.stream!.identityForSlot('0,0:0')!
      expect(loaded.world.entities[id].Name).toBe('Ground sample')
      expectRegistries(loaded)
    } finally { loaded.dispose() }
  } finally { game.dispose() }
})

it('reaches the expanded active-body limit without evicting supplied objects or charging for an overflow creation', () => {
  const game = new SandboxWorld()
  try {
    // Isolate residency capacity from the normal caster's energy budget.
    Object.assign(game.player.Energy!, { Current: 10000, Maximum: 10000, Output: 10000, Replenishment: 0 })
    const source = 'Create(Ground, Mass=0.001, Geometry=Cube(0.04), Position=(4,4,5))'
    for (let i = 0; i < MAX_ENTITIES - 1; i++) cast(game, source)
    expect(game.bindings.size).toBe(MAX_ENTITIES)
    expect(Object.values(game.world.entities).filter(e => e.provenance?.origin === 'temporary')).toHaveLength(MAX_ENTITIES - 1)
    const balance = game.player.Energy!.Current
    const vm = game.createMachine(source)
    while (vm.active) game.stepMachine(vm)
    expect(vm.state).toBe('failed')
    expect(vm.reason).toContain(`${MAX_ENTITIES} active bodies`)
    expect(vm.spent).toBe(0)
    expect(game.player.Energy!.Current).toBe(balance)
    expectRegistries(game)
  } finally { game.dispose() }
})

it('restores physical travel just beyond the conservative spell placement range', () => {
  const game = new SandboxWorld()
  try {
    movePlayer(game, 65_600)
    const restored = new SandboxWorld(true, JSON.parse(JSON.stringify(game.snapshot())))
    try {
      expect(restored.player.Position[0]).toBe(65_600)
      expectRegistries(restored)
      expect(restored.stream!.loadedChunks.size).toBe(9)
    } finally { restored.dispose() }
  } finally { game.dispose() }
})

it('compacts untouched procedural bodies and reloads exact state including legacy archives', () => {
  const game = new SandboxWorld()
  const id = game.stream!.identityForSlot('0,0:0')!
  const modifiedId = game.stream!.identityForSlot('0,0:1')!
  try {
    for (let tick = 0; tick < 30; tick++) game.step(1 / 60)
    const pristine = structuredClone(game.world.entities[id])
    game.world.entities[modifiedId].Name = 'Modified archive specimen'
    const modified = structuredClone(game.world.entities[modifiedId])
    movePlayer(game, 200)
    const snapshot = game.snapshot()
    expect(snapshot.archive.procedural!.some(([key]) => key === id)).toBe(true)
    expect(snapshot.archive.dormant).toEqual([modified])
    const restored = new SandboxWorld(true, JSON.parse(JSON.stringify(snapshot)))
    try {
      movePlayer(restored, 0)
      // JSON normalizes negative zero, preserving the numeric motion state.
      expect(JSON.stringify(restored.world.entities[id])).toBe(JSON.stringify(pristine))
      expect(JSON.stringify(restored.world.entities[modifiedId])).toBe(JSON.stringify(modified))
      expectRegistries(restored)
    } finally { restored.dispose() }

    // A version-1 snapshot with full original records still migrates losslessly.
    const legacy = structuredClone(snapshot)
    legacy.version = 1
    const record = legacy.archive.procedural!.findIndex(([key]) => key === id)
    legacy.archive.procedural!.splice(record, 1)
    legacy.archive.dormant.push(pristine)
    const migrated = new SandboxWorld(true, legacy)
    try {
      expect(migrated.snapshot().archive.procedural!.some(([key]) => key === id)).toBe(true)
      movePlayer(migrated, 0)
      expect(migrated.world.entities[id]).toEqual(pristine)
    } finally { migrated.dispose() }
  } finally { game.dispose() }
})

it('retains changed and destroyed identities through three extended archive save/load cycles', () => {
  let game = new SandboxWorld()
  try {
    const moved = game.stream!.identityForSlot('0,0:0')!, destroyed = game.stream!.identityForSlot('0,0:1')!
    cast(game, `R=Observe.Search(Identity="${moved}").First\nModify.Move(R,Right)\nModify(R.Name,"Archive specimen")\nD=Observe.Search(Identity="${destroyed}").First\nDestroy(D)`)
    const position = game.world.entities[moved].Position.slice()
    for (let cycle = 0; cycle < 3; cycle++) {
      for (let i = 1; i <= 20; i++) {
        movePlayer(game, (cycle * 20 + i) * 64, cycle % 2 ? 64 : -64)
        expectRegistries(game)
      }
      const snapshot = JSON.parse(JSON.stringify(game.snapshot()))
      expect(snapshot.archive.procedural.length).toBeGreaterThan(200)
      expect(snapshot.archive.dormant).toHaveLength(1)
      expect(new Set(snapshot.archive.slotIds.map((pair: [string, string]) => pair[1])).size).toBe(snapshot.archive.slotIds.length)
      const restored = new SandboxWorld(true, snapshot)
      game.dispose()
      game = restored
      movePlayer(game, 0)
      expect(game.world.entities[moved].Position).toEqual(position)
      expect(game.world.entities[moved].Name).toBe('Archive specimen')
      expect(game.world.entities[destroyed]).toBeUndefined()
      expect(game.stream!.identityForSlot('0,0:1')).toBe(destroyed)
    }
  } finally { game.dispose() }
}, 20_000)

it('renders one shared-geometry terrain mesh per collider and recycles tiles on travel', () => {
  const game = new SandboxWorld()
  vi.stubGlobal('window', { devicePixelRatio: 1 })
  vi.stubGlobal('document', { baseURI: 'http://localhost/' })
  const host = { clientWidth: 800, clientHeight: 600, append() {} }
  let scene: GameScene
  try { scene = new GameScene(host as unknown as HTMLElement, game) }
  finally { vi.unstubAllGlobals() }
  try {
    const origin = scene.terrainMeshes.get('0,0')!, geometry = origin.geometry
    expect(scene.terrainMeshes.size).toBe(game.stream!.loadedChunks.size)
    expect(scene.meshes.size).toBe(game.bindings.size - 1)
    const disposed = vi.fn()
    geometry.addEventListener('dispose', disposed)
    movePlayer(game, 200, 100)
    scene.sync()
    expect(origin.parent).toBeNull()
    expect(scene.terrainMeshes.size).toBe(9)
    expect(scene.meshes.size).toBe(game.bindings.size - 1)
    for (const [key, chunk] of game.stream!.loadedChunks) {
      const mesh = scene.terrainMeshes.get(key)!
      expect(mesh.geometry).toBe(geometry)
      expect(mesh.position.toArray()).toEqual([chunk.center[0], 0, -chunk.center[1]])
      expect(chunk.collider.translation()).toMatchObject({ x: mesh.position.x, y: -0.25, z: mesh.position.z })
    }
    expect(disposed).not.toHaveBeenCalled()
    scene.dispose()
    expect(disposed).toHaveBeenCalledTimes(1)
    expect(scene.terrainMeshes.size).toBe(0)
  } finally { game.dispose() }
})
